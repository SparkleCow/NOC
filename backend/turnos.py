"""Bitácora por turnos (shift handover) con herencia automática de pendientes."""
import re
from datetime import date, datetime, time

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from database import get_db
from models import Turno, TurnoItem
from schemas import ItemIn, ItemOut, ItemToggle, TipoTurno, TurnoDraft, TurnoIn, TurnoOut

router = APIRouter(prefix="/api/v1/turnos", tags=["Bitácora / Turnos"])

ORDEN_TURNO = {"Mañana": 0, "Tarde": 1, "Noche": 2}
HEREDABLES = ("pendiente", "seguimiento", "sesion", "visita", "observacion")
ORDEN_SECCION = ["novedad", *HEREDABLES]


# La Noche cruza la medianoche y pertenece a la fecha en que EMPIEZA: a la 01:00 del 25 el turno en
# curso sigue siendo "24 · Noche". Horario habitual 06–14 · 14–21 · 21–06, pero en fines de semana y
# festivos hay turnos de 12 h, así que solo se exige que el turno ya haya podido empezar: se puede
# registrar desde esta hora (local del servidor) de SU fecha. "25 · Noche" no se acepta antes de las 17:00 del 25.
# Mantener igual que ABRE_DESDE en frontend/src/components/turnoUtils.js.
ABRE_DESDE = {"Mañana": 5, "Tarde": 11, "Noche": 17}


def clave(t: Turno) -> tuple:
    return (t.fecha, ORDEN_TURNO[t.tipo])


def validar_no_futuro(fecha: date, tipo: str) -> None:
    """No se puede registrar un turno que todavía no ha empezado (p. ej. '25 · Noche' cuando aún es 24)."""
    abre = datetime.combine(fecha, time(ABRE_DESDE[tipo]))
    if datetime.now() < abre:
        extra = " La Noche se registra con la fecha del día en que empieza, no con la del día en que termina." if tipo == "Noche" else ""
        raise HTTPException(
            422,
            f"El turno {fecha:%d/%m/%Y} {tipo} aún no ha empezado (se puede registrar desde las {abre:%H:%M} de ese día).{extra}",
        )


def normalizar(texto: str) -> str:
    """Clave para detectar ítems repetidos: sin viñetas iniciales, espacios ni mayúsculas."""
    t = re.sub(r"^[\s\-–—•*·]+", "", texto or "")
    return re.sub(r"\s+", " ", t).strip().lower()


def sin_duplicados(items: list[ItemIn]) -> list[ItemIn]:
    """Une ítems repetidos de la misma sección (mismo texto). Se conserva el primero.
    Solo queda completado si TODAS las copias lo estaban: ante la duda un pendiente sigue abierto."""
    vistos: dict[tuple[str, str], ItemIn] = {}
    for it in items:
        k = (it.seccion, normalizar(f"{it.empresa} {it.texto}" if it.empresa else it.texto))
        if k in vistos:
            prim = vistos[k]
            vistos[k] = prim.model_copy(update={
                "completado": prim.completado and it.completado,
                "heredado": prim.heredado or it.heredado,
            })
        else:
            vistos[k] = it
    return list(vistos.values())


def turno_previo(db: Session, fecha: date, tipo: str) -> Turno | None:
    """Último turno registrado ANTES de (fecha, tipo)."""
    candidatos = (
        db.query(Turno).options(selectinload(Turno.items))
        .filter(Turno.fecha <= fecha).order_by(Turno.fecha.desc()).limit(12).all()
    )
    previos = [t for t in candidatos if clave(t) < (fecha, ORDEN_TURNO[tipo])]
    return max(previos, key=clave) if previos else None


def items_heredados(db: Session, fecha: date, tipo: str) -> tuple[Turno | None, list[ItemIn]]:
    """Pendientes, seguimientos, sesiones, visitas y observaciones activos del turno anterior.
    Las novedades NO se heredan y lo marcado como completado tampoco."""
    prev = turno_previo(db, fecha, tipo)
    if not prev:
        return None, []
    items = [
        ItemIn(seccion=i.seccion, texto=i.texto, empresa=i.empresa, completado=False, heredado=True)
        for i in prev.items
        if i.seccion in HEREDABLES and not i.completado
    ]
    return prev, sin_duplicados(items)


def _aplicar_items(turno: Turno, items: list[ItemIn]) -> None:
    turno.items.clear()
    ordenados = sorted(sin_duplicados(items), key=lambda i: ORDEN_SECCION.index(i.seccion))  # estable
    for n, it in enumerate(ordenados):
        turno.items.append(TurnoItem(orden=n, **it.model_dump()))


def _existe(db: Session, fecha: date, tipo: str, excluir_id: int | None = None) -> bool:
    q = db.query(Turno).filter(Turno.fecha == fecha, Turno.tipo == tipo)
    if excluir_id:
        q = q.filter(Turno.id != excluir_id)
    return q.first() is not None


@router.get("", response_model=list[TurnoOut])
def listar(q: str | None = None, desde: date | None = None, hasta: date | None = None, db: Session = Depends(get_db)):
    query = db.query(Turno).options(selectinload(Turno.items))
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(or_(
            Turno.operador.ilike(like),
            Turno.items.any(or_(TurnoItem.texto.ilike(like), TurnoItem.empresa.ilike(like))),
        ))
    if desde:
        query = query.filter(Turno.fecha >= desde)
    if hasta:
        query = query.filter(Turno.fecha <= hasta)
    rows = query.order_by(Turno.fecha.desc()).limit(200).all()
    rows.sort(key=clave, reverse=True)
    return rows


@router.get("/nuevo", response_model=TurnoDraft)
def nuevo_turno(fecha: date, tipo: TipoTurno, db: Session = Depends(get_db)):
    """Pantalla 'Iniciar nuevo turno': devuelve el borrador con lo heredado."""
    validar_no_futuro(fecha, tipo)
    prev, items = items_heredados(db, fecha, tipo)
    return TurnoDraft(
        fecha=fecha, tipo=tipo, items=items,
        origen={"id": prev.id, "fecha": prev.fecha.isoformat(), "tipo": prev.tipo} if prev else None,
    )


@router.post("", response_model=TurnoOut, status_code=201)
def crear(data: TurnoIn, db: Session = Depends(get_db)):
    validar_no_futuro(data.fecha, data.tipo)
    if _existe(db, data.fecha, data.tipo):
        raise HTTPException(409, f"Ya existe el turno {data.fecha:%d/%m/%Y} {data.tipo}")
    turno = Turno(fecha=data.fecha, tipo=data.tipo, operador=data.operador)
    _aplicar_items(turno, data.items)
    db.add(turno)
    try:
        db.commit()
    except IntegrityError:  # dos "Guardar turno" a la vez: el segundo choca con uq_turno_fecha_tipo
        db.rollback()
        raise HTTPException(409, f"Ya existe el turno {data.fecha:%d/%m/%Y} {data.tipo}")
    db.refresh(turno)
    return turno


@router.put("/{turno_id}", response_model=TurnoOut)
def reemplazar(turno_id: int, data: TurnoIn, db: Session = Depends(get_db)):
    # FOR UPDATE: dos guardados simultáneos del mismo turno (doble clic, dos PCs) se ejecutan uno tras
    # otro. Sin el bloqueo, ambos borraban la misma lista vieja y cada uno insertaba la suya:
    # el turno quedaba con todo el doble y el siguiente lo heredaba (5 → 10 → 20…).
    turno = (
        db.query(Turno).filter(Turno.id == turno_id)
        .populate_existing().with_for_update().one_or_none()
    )
    if not turno:
        raise HTTPException(404, "Turno no encontrado")
    if data.version is not None and data.version != turno.version:
        raise HTTPException(412, "Otro operador guardó este turno mientras lo editabas. "
                                 "Recárgalo para ver sus cambios o sobrescribe con los tuyos.")
    if (data.fecha, data.tipo) != (turno.fecha, turno.tipo):
        validar_no_futuro(data.fecha, data.tipo)  # editar un turno ya registrado no se bloquea
    if _existe(db, data.fecha, data.tipo, excluir_id=turno_id):
        raise HTTPException(409, f"Ya existe el turno {data.fecha:%d/%m/%Y} {data.tipo}")
    turno.fecha, turno.tipo, turno.operador = data.fecha, data.tipo, data.operador
    turno.version += 1
    # Borra en la BD TODOS los ítems actuales del turno (no solo los que esta petición tenía en memoria).
    db.query(TurnoItem).filter(TurnoItem.turno_id == turno_id).delete(synchronize_session=False)
    db.expire(turno, ["items"])
    _aplicar_items(turno, data.items)
    db.commit()
    db.refresh(turno)
    return turno


@router.patch("/{turno_id}/items/{item_id}", response_model=ItemOut)
def marcar_item(turno_id: int, item_id: int, data: ItemToggle, db: Session = Depends(get_db)):
    item = db.get(TurnoItem, item_id)
    if not item or item.turno_id != turno_id:
        raise HTTPException(404, "Ítem no encontrado")
    item.completado = data.completado
    item.turno.version += 1  # un editor abierto con la versión vieja ya no la pisa
    db.commit()
    db.refresh(item)
    return item


@router.delete("/{turno_id}", status_code=204)
def eliminar(turno_id: int, db: Session = Depends(get_db)):
    turno = db.get(Turno, turno_id)
    if not turno:
        raise HTTPException(404, "Turno no encontrado")
    db.delete(turno)
    db.commit()

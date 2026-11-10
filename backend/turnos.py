"""Bitácora por turnos (shift handover) con herencia automática de pendientes."""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session, selectinload

from database import get_db
from models import Turno, TurnoItem
from schemas import ItemIn, ItemOut, ItemToggle, TipoTurno, TurnoDraft, TurnoIn, TurnoOut

router = APIRouter(prefix="/api/v1/turnos", tags=["Bitácora / Turnos"])

ORDEN_TURNO = {"Mañana": 0, "Tarde": 1, "Noche": 2}
HEREDABLES = ("pendiente", "seguimiento", "visita", "observacion")
ORDEN_SECCION = ["novedad", *HEREDABLES]


def clave(t: Turno) -> tuple:
    return (t.fecha, ORDEN_TURNO[t.tipo])


def turno_previo(db: Session, fecha: date, tipo: str) -> Turno | None:
    """Último turno registrado ANTES de (fecha, tipo)."""
    candidatos = (
        db.query(Turno).options(selectinload(Turno.items))
        .filter(Turno.fecha <= fecha).order_by(Turno.fecha.desc()).limit(12).all()
    )
    previos = [t for t in candidatos if clave(t) < (fecha, ORDEN_TURNO[tipo])]
    return max(previos, key=clave) if previos else None


def items_heredados(db: Session, fecha: date, tipo: str) -> tuple[Turno | None, list[ItemIn]]:
    """Pendientes, seguimientos, visitas y observaciones activos del turno anterior.
    Las novedades NO se heredan y lo marcado como completado tampoco."""
    prev = turno_previo(db, fecha, tipo)
    if not prev:
        return None, []
    items = [
        ItemIn(seccion=i.seccion, texto=i.texto, empresa=i.empresa, completado=False, heredado=True)
        for i in prev.items
        if i.seccion in HEREDABLES and not i.completado
    ]
    return prev, items


def _aplicar_items(turno: Turno, items: list[ItemIn]) -> None:
    turno.items.clear()
    ordenados = sorted(items, key=lambda i: ORDEN_SECCION.index(i.seccion))  # estable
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
    prev, items = items_heredados(db, fecha, tipo)
    return TurnoDraft(
        fecha=fecha, tipo=tipo, items=items,
        origen={"id": prev.id, "fecha": prev.fecha.isoformat(), "tipo": prev.tipo} if prev else None,
    )


@router.post("", response_model=TurnoOut, status_code=201)
def crear(data: TurnoIn, db: Session = Depends(get_db)):
    if _existe(db, data.fecha, data.tipo):
        raise HTTPException(409, f"Ya existe el turno {data.fecha:%d/%m/%Y} {data.tipo}")
    turno = Turno(fecha=data.fecha, tipo=data.tipo, operador=data.operador)
    _aplicar_items(turno, data.items)
    db.add(turno)
    db.commit()
    db.refresh(turno)
    return turno


@router.put("/{turno_id}", response_model=TurnoOut)
def reemplazar(turno_id: int, data: TurnoIn, db: Session = Depends(get_db)):
    turno = db.get(Turno, turno_id)
    if not turno:
        raise HTTPException(404, "Turno no encontrado")
    if _existe(db, data.fecha, data.tipo, excluir_id=turno_id):
        raise HTTPException(409, f"Ya existe el turno {data.fecha:%d/%m/%Y} {data.tipo}")
    turno.fecha, turno.tipo, turno.operador = data.fecha, data.tipo, data.operador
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

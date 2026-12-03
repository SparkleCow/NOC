"""Seguimiento de casos de soporte y escalaciones con fabricantes / proveedores.

Cada caso tiene dos identificadores:
- `numero`: nº de caso interno, consecutivo 1, 2, 3… Se calcula al crear como el mayor + 1 bajo un
  candado, así que un guardado fallido no deja huecos (la secuencia del `id` de PostgreSQL sí los deja).
- `case_number`: ID del caso en el fabricante o proveedor (HPE, Starlink…). Opcional.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import cast, func, or_, String, text
from sqlalchemy.orm import Session

from database import get_db
from models import ProveedorCaso, SupportCase
from schemas import CaseCreate, CaseOut, CaseStatus, CaseUpdate, CaseVendor, ProveedorCreate, ProveedorOut

router = APIRouter(prefix="/api/v1/cases", tags=["Casos de soporte"])


# ---------- Proveedores (se crean y borran desde la UI) ----------

@router.get("/proveedores", response_model=list[ProveedorOut])
def listar_proveedores(db: Session = Depends(get_db)):
    usos = dict(db.query(SupportCase.vendor, func.count()).group_by(SupportCase.vendor).all())
    return [ProveedorOut(id=p.id, nombre=p.nombre, casos=usos.get(p.nombre, 0))
            for p in db.query(ProveedorCaso).order_by(ProveedorCaso.id)]


@router.post("/proveedores", response_model=ProveedorOut, status_code=201)
def crear_proveedor(data: ProveedorCreate, db: Session = Depends(get_db)):
    nombre = " ".join(data.nombre.split())
    if not nombre:
        raise HTTPException(422, "Escribe el nombre del proveedor")
    if db.query(ProveedorCaso).filter(func.lower(ProveedorCaso.nombre) == nombre.lower()).first():
        raise HTTPException(409, f"El proveedor {nombre} ya existe")
    p = ProveedorCaso(nombre=nombre)
    db.add(p)
    db.commit()
    db.refresh(p)
    return ProveedorOut(id=p.id, nombre=p.nombre)


@router.delete("/proveedores/{proveedor_id}", status_code=204)
def eliminar_proveedor(proveedor_id: int, db: Session = Depends(get_db)):
    p = db.get(ProveedorCaso, proveedor_id)
    if not p:
        raise HTTPException(404, "Proveedor no encontrado")
    n = db.query(SupportCase).filter(SupportCase.vendor == p.nombre).count()
    if n:
        raise HTTPException(409, f"No se puede borrar {p.nombre}: lo usan {n} caso(s)")
    db.delete(p)
    db.commit()


def _proveedor_valido(db: Session, vendor: str) -> str:
    """Devuelve el nombre tal como está registrado; 422 si no existe."""
    p = db.query(ProveedorCaso).filter(func.lower(ProveedorCaso.nombre) == vendor.strip().lower()).first()
    if not p:
        raise HTTPException(422, f"El proveedor {vendor} no existe: créalo primero")
    return p.nombre


# ---------- Casos ----------

_CANDADO_NUMERO = 7_240_001  # pg_advisory_xact_lock: un solo "siguiente número" a la vez


def siguiente_numero(db: Session) -> int:
    """Mayor nº + 1. El candado dura hasta el commit/rollback de la transacción."""
    db.execute(text("SELECT pg_advisory_xact_lock(:k)"), {"k": _CANDADO_NUMERO})
    return (db.query(func.max(SupportCase.numero)).scalar() or 0) + 1


def _ref_duplicada(db: Session, vendor: str, ref: str, excluir_id: int | None = None) -> None:
    """El mismo ID de caso del mismo fabricante no puede registrarse dos veces."""
    if not ref:
        return
    q = db.query(SupportCase).filter(SupportCase.vendor == vendor, func.lower(SupportCase.case_number) == ref.lower())
    if excluir_id:
        q = q.filter(SupportCase.id != excluir_id)
    otro = q.first()
    if otro:
        raise HTTPException(409, f"El caso {vendor} {ref} ya está registrado como caso #{otro.numero}")


@router.get("", response_model=list[CaseOut])
def listar(vendor: CaseVendor | None = None, status: CaseStatus | None = None, q: str | None = None,
           db: Session = Depends(get_db)):
    """`q` busca por nº de caso (12 o #12), ID del fabricante, cliente o título."""
    query = db.query(SupportCase)
    if vendor:
        query = query.filter(SupportCase.vendor == vendor)
    if status:
        query = query.filter(SupportCase.status == status)
    if q and q.strip():
        t = q.strip()
        if t.startswith("#") and t[1:].isdigit():
            query = query.filter(SupportCase.numero == int(t[1:]))
        else:
            like = f"%{t}%"
            query = query.filter(or_(
                cast(SupportCase.numero, String) == t,
                SupportCase.case_number.ilike(like),
                SupportCase.client.ilike(like),
                SupportCase.title.ilike(like),
            ))
    return query.order_by(SupportCase.updated_at.desc()).limit(500).all()


@router.post("", response_model=CaseOut, status_code=201)
def crear(data: CaseCreate, db: Session = Depends(get_db)):
    datos = data.model_dump()
    datos["case_number"] = datos["case_number"].strip()
    datos["vendor"] = _proveedor_valido(db, data.vendor)
    _ref_duplicada(db, datos["vendor"], datos["case_number"])
    case = SupportCase(**datos, numero=siguiente_numero(db))
    db.add(case)
    db.commit()
    db.refresh(case)
    return case


@router.put("/{case_id}", response_model=CaseOut)
def actualizar(case_id: int, data: CaseUpdate, db: Session = Depends(get_db)):
    case = db.get(SupportCase, case_id)
    if not case:
        raise HTTPException(404, "Caso no encontrado")
    cambios = data.model_dump(exclude_unset=True, exclude_none=True)
    if "case_number" in cambios:
        cambios["case_number"] = cambios["case_number"].strip()
    if "vendor" in cambios:
        cambios["vendor"] = _proveedor_valido(db, cambios["vendor"])
    _ref_duplicada(db, cambios.get("vendor", case.vendor), cambios.get("case_number", case.case_number), excluir_id=case_id)
    for k, v in cambios.items():  # `numero` no está en CaseUpdate: nunca cambia
        setattr(case, k, v)
    db.commit()
    db.refresh(case)
    return case


@router.delete("/{case_id}", status_code=204)
def eliminar(case_id: int, db: Session = Depends(get_db)):
    case = db.get(SupportCase, case_id)
    if not case:
        raise HTTPException(404, "Caso no encontrado")
    db.delete(case)
    db.commit()

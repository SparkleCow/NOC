"""Consumo de dragas (Starlink): tabla simple tipo Excel.

Cada draga: nombre, capacidad asignada (GB), capacidad consumida (GB) e IP. La pantalla edita las
celdas directamente (PUT parcial por celda); el % usado se calcula en el frontend.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from models import Draga
from schemas import DragaBase, DragaOut, DragaUpdate

router = APIRouter(prefix="/api/v1/dragas", tags=["Consumo de dragas"])


def _nombre_libre(db: Session, nombre: str, excluir_id: int | None = None) -> str:
    nombre = " ".join(nombre.split())
    if not nombre:
        raise HTTPException(422, "La draga necesita un nombre")
    q = db.query(Draga).filter(func.lower(Draga.nombre) == nombre.lower())
    if excluir_id:
        q = q.filter(Draga.id != excluir_id)
    if q.first():
        raise HTTPException(409, f"Ya existe una draga llamada {nombre}")
    return nombre


@router.get("", response_model=list[DragaOut])
def listar(db: Session = Depends(get_db)):
    return db.query(Draga).order_by(Draga.id).all()


@router.post("", response_model=DragaOut, status_code=201)
def crear(data: DragaBase, db: Session = Depends(get_db)):
    d = Draga(**{**data.model_dump(), "nombre": _nombre_libre(db, data.nombre), "ip": data.ip.strip()})
    db.add(d)
    db.commit()
    db.refresh(d)
    return d


@router.put("/{draga_id}", response_model=DragaOut)
def actualizar(draga_id: int, data: DragaUpdate, db: Session = Depends(get_db)):
    d = db.get(Draga, draga_id)
    if not d:
        raise HTTPException(404, "Draga no encontrada")
    cambios = data.model_dump(exclude_unset=True, exclude_none=True)
    if "nombre" in cambios:
        cambios["nombre"] = _nombre_libre(db, cambios["nombre"], excluir_id=draga_id)
    if "ip" in cambios:
        cambios["ip"] = cambios["ip"].strip()
    for k, v in cambios.items():
        setattr(d, k, v)
    db.commit()
    db.refresh(d)
    return d


@router.delete("/{draga_id}", status_code=204)
def eliminar(draga_id: int, db: Session = Depends(get_db)):
    d = db.get(Draga, draga_id)
    if not d:
        raise HTTPException(404, "Draga no encontrada")
    db.delete(d)
    db.commit()

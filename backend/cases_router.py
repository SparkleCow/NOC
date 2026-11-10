"""Seguimiento de casos de soporte y escalaciones con fabricantes / proveedores."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import SupportCase
from schemas import CaseCreate, CaseOut, CaseStatus, CaseUpdate, CaseVendor

router = APIRouter(prefix="/api/v1/cases", tags=["Casos de soporte"])


@router.get("", response_model=list[CaseOut])
def listar(vendor: CaseVendor | None = None, status: CaseStatus | None = None, db: Session = Depends(get_db)):
    query = db.query(SupportCase)
    if vendor:
        query = query.filter(SupportCase.vendor == vendor)
    if status:
        query = query.filter(SupportCase.status == status)
    return query.order_by(SupportCase.updated_at.desc()).limit(500).all()


@router.post("", response_model=CaseOut, status_code=201)
def crear(data: CaseCreate, db: Session = Depends(get_db)):
    case = SupportCase(**data.model_dump())
    db.add(case)
    db.commit()
    db.refresh(case)
    return case


@router.put("/{case_id}", response_model=CaseOut)
def actualizar(case_id: int, data: CaseUpdate, db: Session = Depends(get_db)):
    case = db.get(SupportCase, case_id)
    if not case:
        raise HTTPException(404, "Caso no encontrado")
    for k, v in data.model_dump(exclude_unset=True, exclude_none=True).items():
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

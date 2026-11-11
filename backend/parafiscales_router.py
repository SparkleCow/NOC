"""Parafiscales / ARL organizados en carpetas por técnico.

Cada técnico es una carpeta; dentro hay una planilla PDF por mes (periodo AAAA-MM).
Subir otra planilla para el mismo mes reemplaza la anterior (así se "actualiza").
"""
import re
import uuid
from datetime import date, datetime
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy.orm import Session

from database import get_db
from models import Parafiscal, Tecnico

router = APIRouter(prefix="/api/v1/parafiscales", tags=["Parafiscales"])

UPLOAD_DIR = Path(__file__).parent / "uploads" / "parafiscales"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MAX_BYTES = 15 * 1024 * 1024
PERIODO_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")
CEDULA_RE = re.compile(r"^[0-9.\-]{5,30}$")


# ---------- esquemas ----------
class PlanillaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tecnico_id: int
    periodo: str
    filename: str
    created_at: datetime


class TecnicoIn(BaseModel):
    nombre: str = Field(min_length=2, max_length=160)
    cedula: str = Field(default="", max_length=30)

    @field_validator("nombre")
    @classmethod
    def _nombre(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 2:
            raise ValueError("Nombre demasiado corto")
        return v

    @field_validator("cedula")
    @classmethod
    def _cedula(cls, v: str) -> str:
        v = v.strip()
        if v and not CEDULA_RE.fullmatch(v):
            raise ValueError("Cédula inválida (solo números, puntos o guiones, mín. 5)")
        return v


class TecnicoOut(BaseModel):
    id: int
    nombre: str
    cedula: str
    created_at: datetime
    total: int  # planillas en la carpeta
    ultimo_periodo: str | None
    vigente: bool  # tiene planilla del mes actual


def periodo_actual() -> str:
    return date.today().strftime("%Y-%m")


def _tecnico_out(t: Tecnico) -> TecnicoOut:
    periodos = sorted((p.periodo for p in t.planillas), reverse=True)
    return TecnicoOut(
        id=t.id, nombre=t.nombre, cedula=t.cedula, created_at=t.created_at, total=len(periodos),
        ultimo_periodo=periodos[0] if periodos else None, vigente=periodo_actual() in periodos,
    )


def ruta_segura(nombre: str) -> Path:
    """Resuelve el archivo dentro de UPLOAD_DIR; rechaza cualquier ruta que se salga de ella."""
    p = (UPLOAD_DIR / nombre).resolve()
    if p.parent != UPLOAD_DIR.resolve():
        raise HTTPException(400, "Ruta de archivo inválida")
    return p


def _get_tecnico(db: Session, tid: int) -> Tecnico:
    t = db.get(Tecnico, tid)
    if not t:
        raise HTTPException(404, "Carpeta no encontrada")
    return t


# ---------- carpetas (técnicos) ----------
@router.get("/tecnicos", response_model=list[TecnicoOut])
def listar_tecnicos(db: Session = Depends(get_db)):
    return [_tecnico_out(t) for t in db.query(Tecnico).order_by(Tecnico.nombre).all()]


@router.post("/tecnicos", response_model=TecnicoOut, status_code=201)
def crear_tecnico(data: TecnicoIn, db: Session = Depends(get_db)):
    if db.query(Tecnico).filter(Tecnico.nombre.ilike(data.nombre)).first():
        raise HTTPException(409, "Ya existe una carpeta con ese nombre")
    t = Tecnico(nombre=data.nombre, cedula=data.cedula)
    db.add(t)
    db.commit()
    db.refresh(t)
    return _tecnico_out(t)


@router.put("/tecnicos/{tid}", response_model=TecnicoOut)
def editar_tecnico(tid: int, data: TecnicoIn, db: Session = Depends(get_db)):
    t = _get_tecnico(db, tid)
    dup = db.query(Tecnico).filter(Tecnico.nombre.ilike(data.nombre), Tecnico.id != tid).first()
    if dup:
        raise HTTPException(409, "Ya existe una carpeta con ese nombre")
    t.nombre, t.cedula = data.nombre, data.cedula
    db.commit()
    db.refresh(t)
    return _tecnico_out(t)


@router.delete("/tecnicos/{tid}", status_code=204)
def eliminar_tecnico(tid: int, db: Session = Depends(get_db)):
    """Borra la carpeta, sus planillas y los PDF en disco."""
    t = _get_tecnico(db, tid)
    rutas = [ruta_segura(p.file_path) for p in t.planillas]
    db.delete(t)
    db.commit()
    for r in rutas:
        r.unlink(missing_ok=True)


# ---------- planillas ----------
@router.get("/tecnicos/{tid}/planillas", response_model=list[PlanillaOut])
def listar_planillas(tid: int, db: Session = Depends(get_db)):
    _get_tecnico(db, tid)
    return db.query(Parafiscal).filter_by(tecnico_id=tid).order_by(Parafiscal.periodo.desc()).all()


@router.post("/tecnicos/{tid}/planillas", response_model=PlanillaOut, status_code=201)
async def subir_planilla(tid: int, periodo: str = Form(...), file: UploadFile = File(...), db: Session = Depends(get_db)):
    _get_tecnico(db, tid)
    periodo = periodo.strip()
    if not PERIODO_RE.match(periodo):
        raise HTTPException(422, "Periodo inválido: use el formato AAAA-MM (ej. 2026-11)")
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "El PDF supera 15 MB")
    if not data.startswith(b"%PDF-"):  # firma real, no se confía en nombre ni content-type
        raise HTTPException(415, "El archivo debe ser un PDF")

    interno = f"{uuid.uuid4().hex}.pdf"
    ruta_segura(interno).write_bytes(data)
    original = Path(file.filename or "parafiscal.pdf").name[:200]

    reg = db.query(Parafiscal).filter_by(tecnico_id=tid, periodo=periodo).first()
    anterior = None
    if reg:  # mismo mes: se reemplaza el PDF
        anterior = reg.file_path
        reg.filename, reg.file_path, reg.created_at = original, interno, datetime.now().astimezone()
    else:
        reg = Parafiscal(tecnico_id=tid, periodo=periodo, filename=original, file_path=interno)
        db.add(reg)
    try:
        db.commit()
    except Exception:
        db.rollback()
        ruta_segura(interno).unlink(missing_ok=True)
        raise
    if anterior:
        ruta_segura(anterior).unlink(missing_ok=True)
    db.refresh(reg)
    return reg


@router.get("/{pid}/download")
def descargar(pid: int, inline: bool = False, db: Session = Depends(get_db)):
    reg = db.get(Parafiscal, pid)
    if not reg:
        raise HTTPException(404, "Registro no encontrado")
    ruta = ruta_segura(reg.file_path)
    if not ruta.is_file():
        raise HTTPException(404, "El archivo ya no existe en el servidor")
    return FileResponse(ruta, media_type="application/pdf", filename=reg.filename,
                        content_disposition_type="inline" if inline else "attachment")


@router.delete("/{pid}", status_code=204)
def eliminar(pid: int, db: Session = Depends(get_db)):
    reg = db.get(Parafiscal, pid)
    if not reg:
        raise HTTPException(404, "Registro no encontrado")
    ruta = ruta_segura(reg.file_path)
    db.delete(reg)
    db.commit()
    ruta.unlink(missing_ok=True)

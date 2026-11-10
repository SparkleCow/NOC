"""Planillas de parafiscales / ARL de técnicos: subir, listar, ver/descargar y eliminar PDFs."""
import re
import uuid
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict
from sqlalchemy import or_
from sqlalchemy.orm import Session

from database import get_db
from models import Parafiscal

router = APIRouter(prefix="/api/v1/parafiscales", tags=["Parafiscales"])

UPLOAD_DIR = Path(__file__).parent / "uploads" / "parafiscales"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MAX_BYTES = 15 * 1024 * 1024
PERIODO_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


class ParafiscalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tecnico_name: str
    cedula: str
    periodo: str
    filename: str
    created_at: datetime


def ruta_segura(nombre: str) -> Path:
    """Resuelve el archivo dentro de UPLOAD_DIR; rechaza cualquier ruta que se salga de ella."""
    p = (UPLOAD_DIR / nombre).resolve()
    if p.parent != UPLOAD_DIR.resolve():
        raise HTTPException(400, "Ruta de archivo inválida")
    return p


@router.get("", response_model=list[ParafiscalOut])
def listar(tecnico: str | None = None, periodo: str | None = None, db: Session = Depends(get_db)):
    query = db.query(Parafiscal)
    if tecnico and tecnico.strip():
        like = f"%{tecnico.strip()}%"
        query = query.filter(or_(Parafiscal.tecnico_name.ilike(like), Parafiscal.cedula.ilike(like)))
    if periodo and periodo.strip():
        query = query.filter(Parafiscal.periodo == periodo.strip())
    return query.order_by(Parafiscal.periodo.desc(), Parafiscal.tecnico_name).limit(1000).all()


@router.post("/upload", response_model=ParafiscalOut, status_code=201)
async def subir(
    tecnico_name: str = Form(...),
    cedula: str = Form(...),
    periodo: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    tecnico_name, cedula, periodo = tecnico_name.strip(), cedula.strip(), periodo.strip()
    if not (2 <= len(tecnico_name) <= 160):
        raise HTTPException(422, "Nombre del técnico inválido")
    if not re.fullmatch(r"[0-9.\-]{5,30}", cedula):
        raise HTTPException(422, "Cédula inválida (solo números, puntos o guiones)")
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
    reg = Parafiscal(tecnico_name=tecnico_name, cedula=cedula, periodo=periodo, filename=original, file_path=interno)
    try:
        db.add(reg)
        db.commit()
    except Exception:
        db.rollback()
        ruta_segura(interno).unlink(missing_ok=True)
        raise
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

"""Subida y descarga de imágenes de evidencia (se guardan en PostgreSQL)."""
from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from sqlalchemy.orm import Session

from database import get_db
from models import Imagen

router = APIRouter(prefix="/api/v1/imagenes", tags=["Imágenes"])

MAX_BYTES = 15 * 1024 * 1024


def detectar_mime(data: bytes) -> str | None:
    """Detecta el tipo real por firma (no se confía en el nombre ni en el content-type)."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data[:4] == b"GIF8":
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


@router.post("", status_code=201)
async def subir(file: UploadFile = File(...), db: Session = Depends(get_db)):
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "La imagen supera 15 MB")
    mime = detectar_mime(data)
    if not mime:
        raise HTTPException(415, "Formato no soportado (usa JPG, PNG, GIF o WEBP)")
    img = Imagen(nombre=(file.filename or "imagen")[:200], mime=mime, tamano=len(data), datos=data)
    db.add(img)
    db.commit()
    db.refresh(img)
    return {"id": img.id, "url": f"/api/v1/imagenes/{img.id}", "nombre": img.nombre, "tamano": img.tamano}


@router.get("/{imagen_id}")
def ver(imagen_id: int, db: Session = Depends(get_db)):
    img = db.get(Imagen, imagen_id)
    if not img:
        raise HTTPException(404, "Imagen no encontrada")
    return Response(content=img.datos, media_type=img.mime,
                    headers={"Cache-Control": "public, max-age=31536000, immutable"})

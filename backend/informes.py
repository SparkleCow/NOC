from fastapi import APIRouter, Depends, HTTPException
from pydantic import ValidationError
from sqlalchemy.orm import Session

from database import get_db
from informes_service import PLANTILLAS, construir_contenido
from models import Informe
from schemas import DocumentoIn, InformeOut, InformeRequest
from schemas_coomeva import CoomevaDatos

router = APIRouter(prefix="/api/v1/informes", tags=["Informes"])


@router.get("/plantillas")
def plantillas():
    return PLANTILLAS


@router.post("/generar", response_model=InformeOut, status_code=201)
def generar(req: InformeRequest, db: Session = Depends(get_db)):
    if req.fecha_hasta < req.fecha_desde:
        raise HTTPException(422, "La fecha final debe ser igual o posterior a la inicial")
    contenido = construir_contenido(db, req.empresa, req.tipo, req.fecha_desde, req.fecha_hasta, req.resumen, req.parametros)
    inf = Informe(
        empresa=req.empresa, tipo=req.tipo, fecha_desde=req.fecha_desde, fecha_hasta=req.fecha_hasta,
        resumen=req.resumen, parametros=req.parametros, contenido=contenido,
    )
    db.add(inf)
    db.commit()
    db.refresh(inf)
    return inf


# Formatos con modelo de datos validado. Belcorp guarda el formulario tal cual; Coomeva se valida con Pydantic.
VALIDADORES = {"coomeva_instalacion": CoomevaDatos}


def _aplicar_documento(inf: Informe, req: DocumentoIn) -> None:
    inf.empresa, inf.tipo = req.empresa.strip(), req.formato
    inf.fecha_desde = inf.fecha_hasta = req.fecha
    inf.resumen = req.titulo
    validador = VALIDADORES.get(req.formato)
    if validador:
        try:
            inf.parametros = validador.model_validate(req.datos).model_dump(mode="json")
        except ValidationError as e:
            raise HTTPException(422, f"Datos del informe inválidos: {e.errors(include_url=False)[:3]}")
    else:
        inf.parametros = req.datos
    inf.contenido = {"titulo": req.titulo or req.formato, "documento": True}


@router.post("/documentos", response_model=InformeOut, status_code=201)
def crear_documento(req: DocumentoIn, db: Session = Depends(get_db)):
    inf = Informe()
    _aplicar_documento(inf, req)
    db.add(inf)
    db.commit()
    db.refresh(inf)
    return inf


@router.get("/documentos/{informe_id}", response_model=InformeOut)
def obtener_documento(informe_id: int, db: Session = Depends(get_db)):
    inf = db.get(Informe, informe_id)
    if not inf or not inf.contenido.get("documento"):
        raise HTTPException(404, "Informe no encontrado")
    return inf


@router.put("/documentos/{informe_id}", response_model=InformeOut)
def actualizar_documento(informe_id: int, req: DocumentoIn, db: Session = Depends(get_db)):
    inf = db.get(Informe, informe_id)
    if not inf or not inf.contenido.get("documento"):
        raise HTTPException(404, "Informe no encontrado")
    _aplicar_documento(inf, req)
    db.commit()
    db.refresh(inf)
    return inf


@router.get("", response_model=list[InformeOut])
def historial(db: Session = Depends(get_db)):
    return db.query(Informe).order_by(Informe.created_at.desc()).limit(100).all()


@router.delete("/{informe_id}", status_code=204)
def eliminar(informe_id: int, db: Session = Depends(get_db)):
    inf = db.get(Informe, informe_id)
    if not inf:
        raise HTTPException(404, "Informe no encontrado")
    db.delete(inf)
    db.commit()

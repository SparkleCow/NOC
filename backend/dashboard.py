from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, selectinload

from database import get_db
from models import Credential, Informe, Turno, TurnoItem
from turnos import clave

router = APIRouter(prefix="/api/v1", tags=["Dashboard"])


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db)):
    recientes_turnos = db.query(Turno).options(selectinload(Turno.items)).order_by(Turno.fecha.desc()).limit(6).all()
    ultimo = max(recientes_turnos, key=clave) if recientes_turnos else None

    def activos(seccion: str) -> int:
        # Los ítems se heredan, así que se cuentan solo en el turno más reciente.
        return sum(1 for i in ultimo.items if i.seccion == seccion and not i.completado) if ultimo else 0

    novedades = (
        db.query(TurnoItem, Turno).join(Turno, Turno.id == TurnoItem.turno_id)
        .filter(TurnoItem.seccion == "novedad")
        .order_by(Turno.fecha.desc(), TurnoItem.id.desc()).limit(6).all()
    )
    return {
        "turnos_hoy": db.query(Turno).filter(Turno.fecha == date.today()).count(),
        "pendientes_activos": activos("pendiente"),
        "seguimientos_activos": activos("seguimiento"),
        "visitas_activas": activos("visita"),
        "credenciales": db.query(Credential).count(),
        "informes": db.query(Informe).count(),
        "ultimo_turno": {
            "id": ultimo.id, "fecha": ultimo.fecha.isoformat(), "tipo": ultimo.tipo, "operador": ultimo.operador,
            "novedades": sum(1 for i in ultimo.items if i.seccion == "novedad"),
        } if ultimo else None,
        "novedades_recientes": [
            {"texto": i.texto, "empresa": i.empresa, "fecha": t.fecha.isoformat(), "tipo": t.tipo} for i, t in novedades
        ],
    }


@router.get("/empresas", response_model=list[str])
def empresas(db: Session = Depends(get_db)):
    """Empresas conocidas (vault, informes y bitácora) para selectores."""
    nombres: set[str] = set()
    for model in (Credential, Informe, TurnoItem):
        nombres.update(e for (e,) in db.query(model.empresa).distinct().all() if e)
    return sorted(nombres)

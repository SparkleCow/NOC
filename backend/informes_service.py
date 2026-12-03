"""Plantillas dinámicas y construcción del contenido estructurado de un informe a partir de los turnos."""
from datetime import date, datetime

from sqlalchemy.orm import Session, selectinload

from models import Turno

# El frontend arma el formulario a partir de esta definición.
PLANTILLAS = {
    "visita_tecnica": {
        "nombre": "Visita Técnica de Soporte / Mantenimiento",
        "campos": [
            {"name": "sitio", "label": "Sitio / Ubicación", "type": "text"},
            {"name": "tecnico", "label": "Técnico responsable", "type": "text"},
            {"name": "motivo", "label": "Motivo de la visita", "type": "textarea"},
            {"name": "trabajos", "label": "Trabajos realizados", "type": "textarea"},
            {"name": "recomendaciones", "label": "Recomendaciones", "type": "textarea"},
            {"name": "conclusiones", "label": "Conclusiones", "type": "textarea"},
        ],
    },
    "mensual": {
        "nombre": "Informe Mensual de Disponibilidad",
        "campos": [
            {"name": "disponibilidad", "label": "Disponibilidad lograda (%)", "type": "number"},
            {"name": "sla_objetivo", "label": "SLA objetivo (%)", "type": "number"},
            {"name": "observaciones", "label": "Observaciones generales", "type": "textarea"},
            {"name": "recomendaciones", "label": "Recomendaciones", "type": "textarea"},
            {"name": "conclusiones", "label": "Conclusiones", "type": "textarea"},
        ],
    },
    "rca": {
        "nombre": "Reporte de Incidente Crítico (RCA)",
        "campos": [
            {"name": "incidente", "label": "Incidente", "type": "text"},
            {"name": "impacto", "label": "Impacto al negocio", "type": "textarea"},
            {"name": "linea_tiempo", "label": "Línea de tiempo", "type": "textarea"},
            {"name": "causa_raiz", "label": "Causa raíz", "type": "textarea"},
            {"name": "resolucion", "label": "Resolución", "type": "textarea"},
            {"name": "acciones_preventivas", "label": "Acciones preventivas", "type": "textarea"},
            {"name": "conclusiones", "label": "Conclusiones", "type": "textarea"},
        ],
    },
}

SECCIONES_SEGUIMIENTO = [("pendiente", "Pendientes"), ("seguimiento", "Seguimientos"), ("sesion", "Sesiones"), ("visita", "Visitas pendientes")]


def construir_contenido(db: Session, empresa: str, tipo: str, desde: date, hasta: date, resumen: str, params: dict) -> dict:
    """Toma de los turnos del periodo lo que menciona a la empresa (campo empresa o texto)."""
    turnos = (
        db.query(Turno).options(selectinload(Turno.items))
        .filter(Turno.fecha >= desde, Turno.fecha <= hasta)
        .order_by(Turno.fecha).all()
    )
    turnos.sort(key=lambda t: (t.fecha, ("Mañana", "Tarde", "Noche").index(t.tipo)))
    nombre = empresa.strip().lower()

    def menciona(i) -> bool:
        return i.empresa.strip().lower() == nombre or nombre in i.texto.lower()

    novedades = []
    seguimiento: dict[tuple[str, str], dict] = {}  # (sección, texto) -> estado más reciente (los ítems se heredan)
    for t in turnos:
        for i in t.items:
            if not menciona(i):
                continue
            if i.seccion == "novedad":
                novedades.append({"fecha": t.fecha.strftime("%d/%m/%Y"), "turno": t.tipo, "texto": i.texto})
            elif i.seccion in dict(SECCIONES_SEGUIMIENTO):
                k = (i.seccion, i.texto.strip().lower())
                prev = seguimiento.get(k)
                seguimiento[k] = {
                    "seccion": i.seccion,
                    "texto": i.texto,
                    "desde": prev["desde"] if prev else t.fecha.strftime("%d/%m/%Y"),
                    "estado": "Completado" if i.completado else "Activo",
                }

    seg = list(seguimiento.values())
    resumen_secciones = [{"seccion": "Novedades", "total": len(novedades), "completados": None, "activos": None}]
    for clave, titulo in SECCIONES_SEGUIMIENTO:
        grupo = [s for s in seg if s["seccion"] == clave]
        comp = sum(1 for s in grupo if s["estado"] == "Completado")
        resumen_secciones.append({"seccion": titulo, "total": len(grupo), "completados": comp, "activos": len(grupo) - comp})

    kpis = {
        "turnos": len(turnos),
        "novedades": len(novedades),
        "resueltos": sum(1 for s in seg if s["estado"] == "Completado"),
        "activos": sum(1 for s in seg if s["estado"] == "Activo"),
    }
    for k in ("disponibilidad", "sla_objetivo"):
        if str(params.get(k, "")).strip():
            kpis[k] = params[k]

    secciones = [
        {"titulo": c["label"], "texto": str(params.get(c["name"], "")).strip()}
        for c in PLANTILLAS[tipo]["campos"]
        if c["name"] != "conclusiones" and c["type"] != "number" and str(params.get(c["name"], "")).strip()
    ]

    auto = (
        f"En el periodo se revisaron {kpis['turnos']} turno(s) con {kpis['novedades']} novedad(es) de {empresa}; "
        f"{kpis['resueltos']} pendiente(s)/seguimiento(s) completado(s) y {kpis['activos']} aún activo(s)."
        if novedades or seg
        else f"No se encontraron novedades ni seguimientos de {empresa} en los turnos del periodo."
    )

    return {
        "titulo": PLANTILLAS[tipo]["nombre"],
        "empresa": empresa,
        "periodo": {"desde": desde.isoformat(), "hasta": hasta.isoformat()},
        "generado": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "resumen": resumen.strip(),
        "kpis": kpis,
        "resumen_secciones": resumen_secciones,
        "novedades": novedades,
        "seguimiento": seg,
        "secciones": secciones,
        "conclusiones": f"{auto} {str(params.get('conclusiones', '')).strip()}".strip(),
    }

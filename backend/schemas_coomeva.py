"""Modelo de datos del informe técnico de instalación / configuración de APs de Coomeva.

Estructura (tomada del PPTX de ejemplo):
  portada → Proceso Realizado → Inventario de Equipos (tabla) → secciones de registro fotográfico
  (banda azul + fotos) → Acta de entrega (imagen) → Conclusiones.
Estáticos: plantilla Cirion, títulos de "Proceso Realizado", "Inventario De Equipos", "Acta de entrega" y "Conclusiones".
Dinámicos: todo lo demás (sede, fecha, equipos, actividades, secciones con sus imágenes, conclusiones).
"""
from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class _Base(BaseModel):
    model_config = ConfigDict(extra="ignore")


class ImagenRef(_Base):
    id: int  # id en la tabla `imagenes`
    caption: str = ""


class General(_Base):
    cliente: str = "Coomeva"
    ciudad: str = Field(default="Bogotá", max_length=80)  # "COOMEVA – BOGOTÁ"
    ubicacion: str = ""  # "Calle 102"
    fecha: date  # fecha de ejecución
    subtitulo: str = ""  # vacío = se genera según las actividades
    tecnicos: list[str] = []


class Equipo(_Base):
    equipo: str = "AP"  # AP | Switch | Controladora | …
    marca: str = ""
    referencia: str = ""
    serial: str = ""  # "SERIAL / MATERIAL"
    mac: str = ""
    ip: str = ""  # IP de gestión
    ubicacion: str = ""  # puerto / ubicación (opcional)


class Instalacion(_Base):
    """Datos de la instalación; alimentan las conclusiones sugeridas."""

    switchNombre: str = ""
    puertoSwitch: str = ""
    ubicacionExacta: str = ""  # "segundo piso, sala de espera de Cita Exprés"
    plataforma: str = "plataforma de gestión"
    ssids: list[str] = []


class SeccionFoto(_Base):
    clave: str = ""  # identifica la plantilla (punto_red, verificacion_ap, …)
    titulo: str = Field(min_length=1)  # título de la diapositiva
    banner: str = ""  # texto de la banda azul
    tipo: Literal["evidencia", "acta"] = "evidencia"
    imagenes: list[ImagenRef] = []


class CoomevaDatos(_Base):
    general: General
    actividades: dict[str, bool] = {}
    actividadesExtra: list[str] = []
    equipos: list[Equipo] = []
    instalacion: Instalacion = Instalacion()
    secciones: list[SeccionFoto] = []
    conclusiones: list[str] = []
    opciones: dict = {}

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

# ---------- Vault ----------


class CredentialBase(BaseModel):
    empresa: str = Field(min_length=1, max_length=120)
    servicio: str = Field(min_length=1, max_length=120)
    usuario: str = Field(min_length=1, max_length=255)
    notas: str = ""


class CredentialCreate(CredentialBase):
    password: str = Field(min_length=1)


class CredentialUpdate(BaseModel):
    empresa: str | None = None
    servicio: str | None = None
    usuario: str | None = None
    notas: str | None = None
    password: str | None = None  # solo se re-encripta si viene


class CredentialOut(CredentialBase):
    """Nunca expone la contraseña."""

    model_config = ConfigDict(from_attributes=True)
    id: int
    password_masked: str = "••••••••"


class RevealRequest(BaseModel):
    credential_id: int
    master_password: str


class RevealResponse(BaseModel):
    credential_id: int
    password: str


# ---------- Bitácora por turnos ----------
TipoTurno = Literal["Mañana", "Tarde", "Noche"]
Seccion = Literal["novedad", "pendiente", "seguimiento", "visita", "observacion"]


class ItemIn(BaseModel):
    seccion: Seccion
    texto: str = Field(min_length=1)
    empresa: str = ""
    completado: bool = False
    heredado: bool = False


class ItemOut(ItemIn):
    model_config = ConfigDict(from_attributes=True)
    id: int


class ItemToggle(BaseModel):
    completado: bool


class TurnoIn(BaseModel):
    fecha: date
    tipo: TipoTurno
    operador: str = ""
    items: list[ItemIn] = []


class TurnoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    fecha: date
    tipo: TipoTurno
    operador: str
    items: list[ItemOut]


class TurnoDraft(BaseModel):
    """Borrador de un turno nuevo con lo heredado del turno anterior (no se guarda)."""

    fecha: date
    tipo: TipoTurno
    operador: str = ""
    items: list[ItemIn]
    origen: dict | None = None  # {"id","fecha","tipo"} del turno del que se heredó


# ---------- Informes ----------
TipoInforme = Literal["visita_tecnica", "mensual", "rca"]


class InformeRequest(BaseModel):
    empresa: str = Field(min_length=1)
    tipo: TipoInforme
    fecha_desde: date
    fecha_hasta: date
    resumen: str = ""
    parametros: dict[str, Any] = {}


class DocumentoIn(BaseModel):
    """Informe con formato específico por empresa (los datos del formulario se guardan tal cual)."""

    empresa: str = Field(min_length=1)
    formato: str = Field(min_length=1, max_length=40)  # p. ej. belcorp_mantenimiento
    titulo: str = ""
    fecha: date
    datos: dict[str, Any]


class InformeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    empresa: str
    tipo: str
    fecha_desde: date
    fecha_hasta: date
    resumen: str
    parametros: dict[str, Any]
    contenido: dict[str, Any]
    created_at: datetime


# ---------- Casos de soporte ----------

CaseVendor = Literal["HPE", "Starlink", "Meraki", "Otro"]
CaseStatus = Literal["Abierto", "Pendiente Información", "En Diagnóstico", "Resuelto", "Cerrado"]
CasePriority = Literal["Alta", "Media", "Baja"]


class CaseBase(BaseModel):
    vendor: CaseVendor
    case_number: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1, max_length=300)
    client: str = Field(min_length=1, max_length=120)
    status: CaseStatus = "Abierto"
    priority: CasePriority = "Media"
    notes: str = ""
    assigned_to: str = Field(default="", max_length=120)


class CaseCreate(CaseBase):
    pass


class CaseUpdate(BaseModel):
    vendor: CaseVendor | None = None
    case_number: str | None = Field(default=None, min_length=1, max_length=80)
    title: str | None = Field(default=None, min_length=1, max_length=300)
    client: str | None = Field(default=None, min_length=1, max_length=120)
    status: CaseStatus | None = None
    priority: CasePriority | None = None
    notes: str | None = None
    assigned_to: str | None = Field(default=None, max_length=120)


class CaseOut(CaseBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime

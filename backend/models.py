from datetime import date, datetime

from sqlalchemy import JSON, Boolean, Date, DateTime, ForeignKey, Integer, LargeBinary, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class Credential(Base):
    __tablename__ = "credentials"

    id: Mapped[int] = mapped_column(primary_key=True)
    empresa: Mapped[str] = mapped_column(String(120), index=True)
    servicio: Mapped[str] = mapped_column(String(120), index=True)
    usuario: Mapped[str] = mapped_column(String(255))
    password_enc: Mapped[str] = mapped_column(Text)  # token Fernet, nunca texto plano
    notas: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Usuario(Base):
    """Operador del NOC con acceso a la consola (login)."""

    __tablename__ = "usuarios"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    nombre: Mapped[str] = mapped_column(String(120), default="")
    password_hash: Mapped[str] = mapped_column(String(255))  # scrypt, nunca texto plano
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
    token_version: Mapped[int] = mapped_column(Integer, default=0, server_default="0")  # +1 = revoca sesiones
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class RevealLog(Base):
    """Auditoría de intentos de revelado."""

    __tablename__ = "reveal_log"

    id: Mapped[int] = mapped_column(primary_key=True)
    credential_id: Mapped[int] = mapped_column(Integer, index=True)
    ip: Mapped[str] = mapped_column(String(64))
    success: Mapped[bool] = mapped_column(Boolean)
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Turno(Base):
    """Reporte de cambio de turno (shift handover). Un registro por fecha + tipo."""

    __tablename__ = "turnos"
    __table_args__ = (UniqueConstraint("fecha", "tipo", name="uq_turno_fecha_tipo"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    fecha: Mapped[date] = mapped_column(Date, index=True)
    tipo: Mapped[str] = mapped_column(String(10))  # Mañana | Tarde | Noche
    operador: Mapped[str] = mapped_column(String(120), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    items: Mapped[list["TurnoItem"]] = relationship(
        back_populates="turno", cascade="all, delete-orphan", order_by="TurnoItem.orden"
    )


class TurnoItem(Base):
    """Línea de un turno. seccion: novedad | pendiente | seguimiento | visita | observacion."""

    __tablename__ = "turno_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    turno_id: Mapped[int] = mapped_column(ForeignKey("turnos.id", ondelete="CASCADE"), index=True)
    seccion: Mapped[str] = mapped_column(String(20), index=True)
    texto: Mapped[str] = mapped_column(Text)
    empresa: Mapped[str] = mapped_column(String(120), default="")
    completado: Mapped[bool] = mapped_column(Boolean, default=False)
    heredado: Mapped[bool] = mapped_column(Boolean, default=False)  # importado del turno anterior
    orden: Mapped[int] = mapped_column(Integer, default=0)

    turno: Mapped[Turno] = relationship(back_populates="items")


class Imagen(Base):
    """Evidencias (fotos / capturas) de los informes, guardadas en PostgreSQL."""

    __tablename__ = "imagenes"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(200), default="")
    mime: Mapped[str] = mapped_column(String(40))
    tamano: Mapped[int] = mapped_column(Integer)
    datos: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Informe(Base):
    __tablename__ = "informes"

    id: Mapped[int] = mapped_column(primary_key=True)
    empresa: Mapped[str] = mapped_column(String(120), index=True)
    tipo: Mapped[str] = mapped_column(String(40))
    fecha_desde: Mapped[date] = mapped_column(Date)
    fecha_hasta: Mapped[date] = mapped_column(Date)
    resumen: Mapped[str] = mapped_column(Text, default="")
    parametros: Mapped[dict] = mapped_column(JSON, default=dict)
    contenido: Mapped[dict] = mapped_column(JSON, default=dict)  # informe estructurado listo para renderizar
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class WikiArticle(Base):
    """Entrada de la Wiki / Knowledge Base del NOC."""

    __tablename__ = "wiki_articles"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200), index=True)
    slug: Mapped[str] = mapped_column(String(220), unique=True, index=True)
    category: Mapped[str] = mapped_column(String(80), index=True)
    author: Mapped[str] = mapped_column(String(120), default="NOC Team")
    excerpt: Mapped[str] = mapped_column(Text, default="")
    content: Mapped[str] = mapped_column(Text, default="")
    cli_commands: Mapped[str] = mapped_column(Text, default="")
    image_url: Mapped[str] = mapped_column(String(500), default="")
    tags: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class Tecnico(Base):
    """Carpeta de parafiscales de un técnico (Juan, Oscar…)."""

    __tablename__ = "tecnicos"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(160), index=True)
    cedula: Mapped[str] = mapped_column(String(30), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    planillas: Mapped[list["Parafiscal"]] = relationship(back_populates="tecnico", cascade="all, delete-orphan")


class Parafiscal(Base):
    """Planilla de parafiscales / ARL de un técnico para un mes (PDF en backend/uploads/parafiscales/).

    Una por técnico y periodo: subir otra para el mismo mes la reemplaza.
    """

    __tablename__ = "parafiscales"
    __table_args__ = (UniqueConstraint("tecnico_id", "periodo", name="uq_parafiscal_tecnico_periodo"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    tecnico_id: Mapped[int] = mapped_column(ForeignKey("tecnicos.id", ondelete="CASCADE"), index=True)
    periodo: Mapped[str] = mapped_column(String(7), index=True)  # YYYY-MM
    filename: Mapped[str] = mapped_column(String(255))  # nombre original, solo para mostrar/descargar
    file_path: Mapped[str] = mapped_column(String(300))  # nombre interno en disco (uuid.pdf)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    tecnico: Mapped[Tecnico] = relationship(back_populates="planillas")


class SupportCase(Base):
    """Caso / ticket abierto con soporte de un fabricante o proveedor (HPE, Starlink, Meraki…)."""

    __tablename__ = "support_cases"

    id: Mapped[int] = mapped_column(primary_key=True)
    vendor: Mapped[str] = mapped_column(String(20), index=True)  # HPE | Starlink | Meraki | Otro
    case_number: Mapped[str] = mapped_column(String(80), index=True)
    title: Mapped[str] = mapped_column(String(300))
    client: Mapped[str] = mapped_column(String(120), index=True)
    status: Mapped[str] = mapped_column(String(30), index=True, default="Abierto")
    priority: Mapped[str] = mapped_column(String(10), default="Media")
    notes: Mapped[str] = mapped_column(Text, default="")
    assigned_to: Mapped[str] = mapped_column(String(120), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

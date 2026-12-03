"""Ajustes de esquema idempotentes (el proyecto no usa Alembic).

`Base.metadata.create_all` crea tablas nuevas pero no agrega columnas a tablas existentes.
Cada paso usa IF NOT EXISTS / comprobaciones, así que es seguro ejecutarlo en cada arranque
y en cualquier PC. Nunca borra datos.
"""
from sqlalchemy import text
from sqlalchemy.engine import Engine


def aplicar(engine: Engine) -> None:
    with engine.begin() as conn:
        # 2026-11-24 · Casos: nº consecutivo visible (1, 2, 3…), independiente del id interno.
        conn.execute(text("ALTER TABLE support_cases ADD COLUMN IF NOT EXISTS numero INTEGER"))
        # Numera los casos que existieran antes, en orden de creación, a continuación del mayor.
        conn.execute(text("""
            UPDATE support_cases s SET numero = n.base + n.fila
            FROM (
                SELECT id,
                       ROW_NUMBER() OVER (ORDER BY created_at, id) AS fila,
                       (SELECT COALESCE(MAX(numero), 0) FROM support_cases) AS base
                FROM support_cases WHERE numero IS NULL
            ) n
            WHERE s.id = n.id
        """))
        conn.execute(text("ALTER TABLE support_cases ALTER COLUMN numero SET NOT NULL"))
        conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_support_cases_numero ON support_cases (numero)"))

        # 2026-11-24 · Casos: proveedores gestionables desde la UI (tabla case_vendors, la crea create_all).
        conn.execute(text("ALTER TABLE support_cases ALTER COLUMN vendor TYPE VARCHAR(60)"))  # antes 20
        # Lista inicial solo si la tabla está vacía: lo que se borre desde la UI no reaparece al reiniciar.
        if not conn.execute(text("SELECT EXISTS (SELECT 1 FROM case_vendors)")).scalar():
            for nombre in PROVEEDORES_INICIALES:
                conn.execute(text("INSERT INTO case_vendors (nombre) VALUES (:n) ON CONFLICT DO NOTHING"), {"n": nombre})
        # Todo proveedor usado por un caso existe en la tabla (casos viejos con "Otro", etc.).
        conn.execute(text("""
            INSERT INTO case_vendors (nombre)
            SELECT DISTINCT vendor FROM support_cases ON CONFLICT DO NOTHING
        """))
        # Estados nuevos: Abierto -> En progreso -> Revisado -> Cerrado.
        conn.execute(text("""
            UPDATE support_cases SET status = CASE status
                WHEN 'Pendiente Información' THEN 'En progreso'
                WHEN 'En Diagnóstico' THEN 'En progreso'
                WHEN 'Resuelto' THEN 'Revisado'
                ELSE status END
            WHERE status IN ('Pendiente Información', 'En Diagnóstico', 'Resuelto')
        """))

        # 2026-11-24 · Bitácora: versión del turno para el autoguardado (detecta guardados de otro PC).
        conn.execute(text("ALTER TABLE turnos ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 0"))

        # 2026-11-24 · Dragas: tabla simple (nombre, capacidad asignada, consumida, IP).
        conn.execute(text("ALTER TABLE dragas ADD COLUMN IF NOT EXISTS consumo_gb DOUBLE PRECISION NOT NULL DEFAULT 0"))
        conn.execute(text("ALTER TABLE dragas ADD COLUMN IF NOT EXISTS ip VARCHAR(64) NOT NULL DEFAULT ''"))
        conn.execute(text("ALTER TABLE dragas ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now()"))
        # Columnas de la primera versión (por turnos) que ya no se usan: se dejan, pero sin exigir valor.
        viejas = conn.execute(text("""SELECT column_name FROM information_schema.columns
            WHERE table_name = 'dragas' AND column_name IN ('dia_corte', 'activa', 'notas')""")).scalars().all()
        for col in viejas:
            conn.execute(text(f"ALTER TABLE dragas ALTER COLUMN {col} DROP NOT NULL"))


PROVEEDORES_INICIALES = (
    "HPE", "Meraki", "Cámaras Coovisocial", "Cámaras DANN", "Starlink", "Belcorp", "Colpatria", "Panamproject",
)

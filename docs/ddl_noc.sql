-- =====================================================================
--  Consola NOC · Panamproject
--  DDL de la base de datos (PostgreSQL 16) · base: noc_vault
--  Generado a partir del esquema real en uso (2026-12-02).
--
--  La aplicación crea estas tablas sola al arrancar (SQLAlchemy
--  create_all + backend/migraciones.py); este script sirve para
--  documentar el modelo o recrearlo a mano en una base vacía.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Seguridad y acceso
-- ---------------------------------------------------------------------

-- Operadores del NOC que inician sesión en la consola
CREATE TABLE usuarios (
    id             SERIAL        PRIMARY KEY,
    email          VARCHAR(255)  NOT NULL,
    nombre         VARCHAR(120)  NOT NULL DEFAULT '',
    password_hash  VARCHAR(255)  NOT NULL,              -- hash scrypt, nunca texto plano
    activo         BOOLEAN       NOT NULL DEFAULT TRUE,
    token_version  INTEGER       NOT NULL DEFAULT 0,    -- +1 = revoca todas las sesiones (JWT)
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ix_usuarios_email ON usuarios (email);

-- Vault: credenciales de clientes cifradas con Fernet
CREATE TABLE credentials (
    id            SERIAL        PRIMARY KEY,
    empresa       VARCHAR(120)  NOT NULL,               -- cliente / tenant
    servicio      VARCHAR(120)  NOT NULL,               -- ClearPass, Aruba Central…
    usuario       VARCHAR(255)  NOT NULL,
    password_enc  TEXT          NOT NULL,               -- token Fernet (cifrado)
    notas         TEXT          NOT NULL DEFAULT '',
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX ix_credentials_empresa  ON credentials (empresa);
CREATE INDEX ix_credentials_servicio ON credentials (servicio);

-- Auditoría de cada intento de revelar una contraseña del Vault
-- (credential_id sin FK a propósito: el registro se conserva aunque se borre la credencial)
CREATE TABLE reveal_log (
    id             SERIAL       PRIMARY KEY,
    credential_id  INTEGER      NOT NULL,
    ip             VARCHAR(64)  NOT NULL,
    success        BOOLEAN      NOT NULL,
    ts             TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_reveal_log_credential_id ON reveal_log (credential_id);

-- ---------------------------------------------------------------------
-- 2. Bitácora de turnos
-- ---------------------------------------------------------------------

-- Entrega de turno: uno por fecha y tipo (Mañana | Tarde | Noche)
CREATE TABLE turnos (
    id          SERIAL        PRIMARY KEY,
    fecha       DATE          NOT NULL,                 -- la Noche usa la fecha en que empieza
    tipo        VARCHAR(10)   NOT NULL,                 -- Mañana | Tarde | Noche
    operador    VARCHAR(120)  NOT NULL DEFAULT '',
    version     INTEGER       NOT NULL DEFAULT 0,       -- control de concurrencia optimista (412)
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT uq_turno_fecha_tipo UNIQUE (fecha, tipo)
);
CREATE INDEX ix_turnos_fecha ON turnos (fecha);

-- Líneas de un turno
CREATE TABLE turno_items (
    id          SERIAL        PRIMARY KEY,
    turno_id    INTEGER       NOT NULL REFERENCES turnos (id) ON DELETE CASCADE,
    seccion     VARCHAR(20)   NOT NULL,                 -- novedad | pendiente | seguimiento | sesion | visita | observacion
    texto       TEXT          NOT NULL,
    empresa     VARCHAR(120)  NOT NULL DEFAULT '',      -- en desuso en la UI, se conserva por compatibilidad
    completado  BOOLEAN       NOT NULL DEFAULT FALSE,
    heredado    BOOLEAN       NOT NULL DEFAULT FALSE,   -- copiado del turno anterior
    orden       INTEGER       NOT NULL DEFAULT 0
);
CREATE INDEX ix_turno_items_turno_id ON turno_items (turno_id);
CREATE INDEX ix_turno_items_seccion  ON turno_items (seccion);

-- ---------------------------------------------------------------------
-- 3. Informes de mantenimiento
-- ---------------------------------------------------------------------

CREATE TABLE informes (
    id           SERIAL        PRIMARY KEY,
    empresa      VARCHAR(120)  NOT NULL,
    tipo         VARCHAR(40)   NOT NULL,
    fecha_desde  DATE          NOT NULL,
    fecha_hasta  DATE          NOT NULL,
    resumen      TEXT          NOT NULL DEFAULT '',
    parametros   JSON          NOT NULL DEFAULT '{}',
    contenido    JSON          NOT NULL DEFAULT '{}',   -- informe estructurado listo para renderizar
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX ix_informes_empresa ON informes (empresa);

-- Evidencias (fotos / capturas) de los informes, guardadas en la base
CREATE TABLE imagenes (
    id          SERIAL        PRIMARY KEY,
    nombre      VARCHAR(200)  NOT NULL DEFAULT '',
    mime        VARCHAR(40)   NOT NULL,
    tamano      INTEGER       NOT NULL,                 -- bytes
    datos       BYTEA         NOT NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- 4. Wiki técnica
-- ---------------------------------------------------------------------

CREATE TABLE wiki_articles (
    id            SERIAL        PRIMARY KEY,
    title         VARCHAR(200)  NOT NULL,
    slug          VARCHAR(220)  NOT NULL,
    category      VARCHAR(80)   NOT NULL,
    author        VARCHAR(120)  NOT NULL DEFAULT 'NOC Team',
    excerpt       TEXT          NOT NULL DEFAULT '',
    content       TEXT          NOT NULL DEFAULT '',
    cli_commands  TEXT          NOT NULL DEFAULT '',
    image_url     VARCHAR(500)  NOT NULL DEFAULT '',
    tags          JSON          NOT NULL DEFAULT '[]',
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ix_wiki_articles_slug     ON wiki_articles (slug);
CREATE INDEX        ix_wiki_articles_title    ON wiki_articles (title);
CREATE INDEX        ix_wiki_articles_category ON wiki_articles (category);

-- ---------------------------------------------------------------------
-- 5. Parafiscales / ARL de técnicos
-- ---------------------------------------------------------------------

-- Carpeta por técnico
CREATE TABLE tecnicos (
    id          SERIAL        PRIMARY KEY,
    nombre      VARCHAR(160)  NOT NULL,
    cedula      VARCHAR(30)   NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX ix_tecnicos_nombre ON tecnicos (nombre);

-- Una planilla (PDF en disco) por técnico y mes
CREATE TABLE parafiscales (
    id          SERIAL        PRIMARY KEY,
    tecnico_id  INTEGER       NOT NULL REFERENCES tecnicos (id) ON DELETE CASCADE,
    periodo     VARCHAR(7)    NOT NULL,                 -- YYYY-MM
    filename    VARCHAR(255)  NOT NULL,                 -- nombre original del archivo
    file_path   VARCHAR(300)  NOT NULL,                 -- nombre interno en uploads/parafiscales/
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT uq_parafiscal_tecnico_periodo UNIQUE (tecnico_id, periodo)
);
CREATE INDEX ix_parafiscales_tecnico_id ON parafiscales (tecnico_id);
CREATE INDEX ix_parafiscales_periodo    ON parafiscales (periodo);

-- ---------------------------------------------------------------------
-- 6. Casos con fabricantes / proveedores
-- ---------------------------------------------------------------------

-- Fabricantes y proveedores gestionables desde la UI (HPE, Meraki, Starlink…)
CREATE TABLE case_vendors (
    id          SERIAL       PRIMARY KEY,
    nombre      VARCHAR(60)  NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Casos de soporte. vendor guarda el nombre de un case_vendors
-- (relación validada por la API: no se puede borrar un proveedor con casos → 409)
CREATE TABLE support_cases (
    id           SERIAL        PRIMARY KEY,             -- clave interna, no se muestra
    numero       INTEGER       NOT NULL,                -- nº visible (#1, #2…), consecutivo
    vendor       VARCHAR(60)   NOT NULL,                -- → case_vendors.nombre
    case_number  VARCHAR(80)   NOT NULL DEFAULT '',     -- ID del caso en el fabricante (opcional)
    title        VARCHAR(300)  NOT NULL,
    client       VARCHAR(120)  NOT NULL,
    status       VARCHAR(30)   NOT NULL DEFAULT 'Abierto', -- Abierto | En progreso | Revisado | Cerrado
    priority     VARCHAR(10)   NOT NULL DEFAULT 'Media',   -- en desuso en la UI
    notes        TEXT          NOT NULL DEFAULT '',
    assigned_to  VARCHAR(120)  NOT NULL DEFAULT '',
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_support_cases_numero      ON support_cases (numero);
CREATE INDEX        ix_support_cases_vendor      ON support_cases (vendor);
CREATE INDEX        ix_support_cases_case_number ON support_cases (case_number);
CREATE INDEX        ix_support_cases_client      ON support_cases (client);
CREATE INDEX        ix_support_cases_status      ON support_cases (status);

-- ---------------------------------------------------------------------
-- 7. Consumo de dragas (enlace Starlink)
-- ---------------------------------------------------------------------

CREATE TABLE dragas (
    id            SERIAL            PRIMARY KEY,
    nombre        VARCHAR(80)       NOT NULL UNIQUE,
    capacidad_gb  DOUBLE PRECISION  NOT NULL DEFAULT 0,  -- GB asignados en el plan
    consumo_gb    DOUBLE PRECISION  NOT NULL DEFAULT 0,  -- GB consumidos
    ip            VARCHAR(64)       NOT NULL DEFAULT '',
    dia_corte     INTEGER,                               -- columnas heredadas de una versión anterior, sin uso
    activa        BOOLEAN,
    notas         TEXT,
    created_at    TIMESTAMPTZ       NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ       NOT NULL DEFAULT now()
);

COMMIT;

# Consola NOC · Modelo de datos y arquitectura

Documentación técnica de la Consola NOC de Panamproject: diagrama de componentes, diagrama de clases UML del dominio y modelo entidad-relación de la base de datos. El DDL completo está en [ddl_noc.sql](ddl_noc.sql).

- **Backend:** FastAPI (Python) + SQLAlchemy 2
- **Base de datos:** PostgreSQL 16 (`noc_vault`)
- **Frontend:** React 18 + Vite + Tailwind
- **Despliegue:** Docker en Ubuntu Server

Los diagramas están escritos en Mermaid: GitHub y VS Code los dibujan solos. Para imprimirlos o pasarlos a PDF, abre [diagramas.html](diagramas.html) en el navegador y usa Ctrl+P.

## 1. Arquitectura (componentes)

```mermaid
flowchart LR
  subgraph Cliente["Navegador del operador"]
    UI["SPA React<br/>Dashboard · Bitácora · Informes · Vault<br/>Wiki · Parafiscales · Casos · Dragas"]
  end
  subgraph Servidor["Servidor Ubuntu · Docker"]
    subgraph App["Contenedor noc-app · FastAPI :8000"]
      AUTH["auth.py<br/>JWT en cookie httpOnly · CSRF"]
      R["Routers /api/v1<br/>turnos · informes · imagenes · vault<br/>wiki · tecnicos · cases · dragas · dashboard"]
      CRY["crypto_utils.py<br/>Fernet"]
      ST["Archivos estáticos (SPA)"]
    end
    DB[("PostgreSQL 16<br/>noc_vault")]
    FS[["Disco<br/>data/ (claves) · uploads/ (PDF)"]]
  end
  UI -- "HTTPS / JSON (axios)" --> AUTH --> R
  UI -- "GET /" --> ST
  R -- "SQLAlchemy" --> DB
  R --> CRY
  CRY -. "fernet.key" .-> FS
  R -- "PDF parafiscales" --> FS
```

## 2. Diagrama de clases (dominio)

```mermaid
classDiagram
  direction TB

  class Usuario {
    +int id
    +str email «único»
    +str nombre
    -str password_hash
    +bool activo
    +int token_version
    +datetime created_at
  }

  class Credential {
    +int id
    +str empresa
    +str servicio
    +str usuario
    -str password_enc «Fernet»
    +str notas
    +datetime created_at
    +datetime updated_at
  }
  class RevealLog {
    +int id
    +int credential_id
    +str ip
    +bool success
    +datetime ts
  }

  class Turno {
    +int id
    +date fecha
    +str tipo «Mañana|Tarde|Noche»
    +str operador
    +int version
    +datetime created_at
    +datetime updated_at
  }
  class TurnoItem {
    +int id
    +int turno_id
    +str seccion
    +str texto
    +bool completado
    +bool heredado
    +int orden
  }

  class Informe {
    +int id
    +str empresa
    +str tipo
    +date fecha_desde
    +date fecha_hasta
    +str resumen
    +json parametros
    +json contenido
    +datetime created_at
  }
  class Imagen {
    +int id
    +str nombre
    +str mime
    +int tamano
    +bytes datos
    +datetime created_at
  }

  class WikiArticle {
    +int id
    +str title
    +str slug «único»
    +str category
    +str author
    +str excerpt
    +str content
    +str cli_commands
    +str image_url
    +json tags
    +datetime created_at
    +datetime updated_at
  }

  class Tecnico {
    +int id
    +str nombre
    +str cedula
    +datetime created_at
  }
  class Parafiscal {
    +int id
    +int tecnico_id
    +str periodo «YYYY-MM»
    +str filename
    +str file_path
    +datetime created_at
  }

  class ProveedorCaso {
    +int id
    +str nombre «único»
    +datetime created_at
  }
  class SupportCase {
    +int id
    +int numero «único»
    +str vendor
    +str case_number
    +str title
    +str client
    +str status «Abierto|En progreso|Revisado|Cerrado»
    +str notes
    +str assigned_to
    +datetime created_at
    +datetime updated_at
  }

  class Draga {
    +int id
    +str nombre «único»
    +float capacidad_gb
    +float consumo_gb
    +str ip
    +datetime created_at
    +datetime updated_at
  }

  Turno "1" *-- "0..*" TurnoItem : items
  Tecnico "1" *-- "0..*" Parafiscal : planillas (1 por mes)
  ProveedorCaso "1" <-- "0..*" SupportCase : vendor
  Credential "1" <.. "0..*" RevealLog : audita
  Informe ..> Imagen : referencia por id en contenido
  WikiArticle ..> Imagen : image_url
```

**Cómo leer el diagrama:**
- **Rombo relleno (composición):** al borrar un turno o un técnico se borran sus ítems o planillas (`ON DELETE CASCADE`).
- **Flecha continua (asociación):** `SupportCase.vendor` guarda el nombre de un `ProveedorCaso`. La API lo valida y no deja borrar un proveedor que tenga casos.
- **Flecha punteada (dependencia):** relaciones lógicas sin llave foránea.
  - `RevealLog` conserva la auditoría aunque se borre la credencial.
  - Las imágenes se referencian por su `id` dentro del JSON del informe o por URL en la wiki.
- `Usuario` (operadores con login) no se relaciona con las demás tablas. Los campos `operador` y `assigned_to` son texto libre.

## 3. Modelo entidad-relación (base de datos)

```mermaid
erDiagram
  usuarios {
    serial id PK
    varchar email UK
    varchar nombre
    varchar password_hash
    boolean activo
    integer token_version
    timestamptz created_at
  }
  credentials {
    serial id PK
    varchar empresa
    varchar servicio
    varchar usuario
    text password_enc
    text notas
    timestamptz created_at
    timestamptz updated_at
  }
  reveal_log {
    serial id PK
    integer credential_id "lógica, sin FK"
    varchar ip
    boolean success
    timestamptz ts
  }
  turnos {
    serial id PK
    date fecha UK "UK (fecha, tipo)"
    varchar tipo UK
    varchar operador
    integer version
    timestamptz created_at
    timestamptz updated_at
  }
  turno_items {
    serial id PK
    integer turno_id FK
    varchar seccion
    text texto
    varchar empresa
    boolean completado
    boolean heredado
    integer orden
  }
  informes {
    serial id PK
    varchar empresa
    varchar tipo
    date fecha_desde
    date fecha_hasta
    text resumen
    json parametros
    json contenido
    timestamptz created_at
  }
  imagenes {
    serial id PK
    varchar nombre
    varchar mime
    integer tamano
    bytea datos
    timestamptz created_at
  }
  wiki_articles {
    serial id PK
    varchar title
    varchar slug UK
    varchar category
    varchar author
    text excerpt
    text content
    text cli_commands
    varchar image_url
    json tags
    timestamptz created_at
    timestamptz updated_at
  }
  tecnicos {
    serial id PK
    varchar nombre
    varchar cedula
    timestamptz created_at
  }
  parafiscales {
    serial id PK
    integer tecnico_id FK "UK (tecnico_id, periodo)"
    varchar periodo UK
    varchar filename
    varchar file_path
    timestamptz created_at
  }
  case_vendors {
    serial id PK
    varchar nombre UK
    timestamptz created_at
  }
  support_cases {
    serial id PK
    integer numero UK
    varchar vendor "→ case_vendors.nombre"
    varchar case_number
    varchar title
    varchar client
    varchar status
    varchar priority
    text notes
    varchar assigned_to
    timestamptz created_at
    timestamptz updated_at
  }
  dragas {
    serial id PK
    varchar nombre UK
    double capacidad_gb
    double consumo_gb
    varchar ip
    timestamptz created_at
    timestamptz updated_at
  }

  turnos ||--o{ turno_items : "contiene"
  tecnicos ||--o{ parafiscales : "tiene"
  case_vendors ||--o{ support_cases : "agrupa"
  credentials ||..o{ reveal_log : "auditada en"
  informes }o..o{ imagenes : "usa"
```

## 4. Diccionario resumido

| Tabla | Módulo | Propósito | Reglas clave |
|---|---|---|---|
| `usuarios` | Login | Operadores con acceso a la consola | Email único. Contraseña con scrypt. `token_version` revoca sesiones. |
| `credentials` | Vault | Credenciales de clientes | Contraseña cifrada con Fernet. Revelarla exige la contraseña maestra. |
| `reveal_log` | Vault | Auditoría de revelados | Máximo 5 fallos cada 5 minutos. Guarda la IP y si tuvo éxito. |
| `turnos` | Bitácora | Entrega de turno | Uno por (fecha, tipo). `version` evita que dos PC se pisen (HTTP 412). |
| `turno_items` | Bitácora | Novedades, pendientes, seguimientos, sesiones, visitas, observaciones | Los pendientes se heredan al turno siguiente. Se borran en cascada con el turno. |
| `informes` | Informes | Informes por cliente | Contenido estructurado en JSON. Se exporta a PDF, Word o PowerPoint. |
| `imagenes` | Informes / Wiki | Fotos y capturas | Se guardan como binario (`bytea`) en la base. |
| `wiki_articles` | Wiki | Base de conocimiento técnica | `slug` único. Etiquetas en JSON. |
| `tecnicos` | Parafiscales | Carpeta por técnico | — |
| `parafiscales` | Parafiscales | Planilla mensual (PDF en disco) | Una por técnico y mes: subir otra la reemplaza. |
| `case_vendors` | Casos | Fabricantes y proveedores | Nombre único. No se borra si tiene casos (HTTP 409). |
| `support_cases` | Casos | Casos abiertos con fabricantes | `numero` consecutivo y único. El mismo ID del fabricante no se registra dos veces. |
| `dragas` | Dragas | Consumo de datos Starlink por draga | Nombre único. El restante y el % se calculan en la pantalla. |

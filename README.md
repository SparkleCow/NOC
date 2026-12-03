<div align="center">

# Consola NOC · Panamproject

**Plataforma web para la operación diaria de un Centro de Operaciones de Red (NOC)**

Bitácora de turnos · Informes de mantenimiento · Vault de credenciales · Wiki técnica · Parafiscales · Casos con fabricantes · Consumo de dragas

![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Ubuntu_Server-2496ED?logo=docker&logoColor=white)

*Aplicación web interna · en producción*

</div>

---

## Tabla de contenido

1. [Descripción del proyecto](#1-descripción-del-proyecto)
2. [Objetivos](#2-objetivos)
3. [Módulos y funcionalidades](#3-módulos-y-funcionalidades)
4. [Arquitectura](#4-arquitectura)
5. [Tecnologías](#5-tecnologías)
6. [Modelo de datos](#6-modelo-de-datos)
7. [Seguridad](#7-seguridad)
8. [Estructura del repositorio](#8-estructura-del-repositorio)
9. [Instalación en desarrollo](#9-instalación-en-desarrollo)
10. [Despliegue en producción](#10-despliegue-en-producción)
11. [API REST](#11-api-rest)
12. [Avance del proyecto](#12-avance-del-proyecto)
13. [Próximos pasos](#13-próximos-pasos)
14. [Autor](#14-autor)

---

## 1. Descripción del proyecto

El equipo NOC de Panamproject monitorea y da soporte a la infraestructura de red de varios clientes empresariales. Antes de este proyecto, la información del día a día estaba dispersa:
- las entregas de turno iban por mensajes de WhatsApp;
- las credenciales de los equipos vivían en hojas de cálculo;
- los informes de mantenimiento se armaban a mano en Word y PowerPoint;
- los casos abiertos con fabricantes (HPE, Starlink, Meraki…) no tenían un registro común.

La **Consola NOC** reúne todo eso en una sola aplicación web interna, con acceso por usuario y contraseña. Cada operador registra su turno, consulta lo que quedó pendiente del turno anterior, genera informes con el formato de cada cliente y lleva el seguimiento de los casos abiertos. Hoy está **desplegada en un servidor Ubuntu de la empresa** y la usa el equipo en su operación diaria.

### Problema que resuelve

| Antes | Con la Consola NOC |
|---|---|
| Los pendientes se perdían entre turnos | Los pendientes, seguimientos y sesiones **se heredan solos** al turno siguiente hasta que se cierran |
| Las contraseñas estaban en archivos planos | **Vault cifrado** (Fernet/AES) con contraseña maestra y auditoría de cada consulta |
| Cada informe tomaba horas de maquetación | Formularios que generan el informe con el **formato propio de cada cliente** y lo exportan a PDF, Word o PowerPoint |
| No había historial de los casos con fabricantes | Tablero de casos con número consecutivo, estado y días abierto |
| El conocimiento técnico dependía de cada persona | **Wiki** con procedimientos y comandos CLI listos para copiar |

---

## 2. Objetivos

### Objetivo general

Desarrollar una aplicación web que centralice la información operativa del NOC de Panamproject para reducir la pérdida de información entre turnos, proteger las credenciales de los clientes y agilizar la elaboración de informes técnicos.

### Objetivos específicos

- Digitalizar la **bitácora de entrega de turno** con herencia automática de pendientes y un resumen listo para compartir.
- Almacenar las **credenciales** de clientes cifradas, con control de acceso y registro de auditoría.
- Generar **informes de mantenimiento** con el formato de cada cliente y exportarlos a documentos editables.
- Llevar el **seguimiento de casos** abiertos con fabricantes y proveedores.
- Mantener una **base de conocimiento** técnica compartida.
- Controlar la documentación de **seguridad social (parafiscales/ARL)** de los técnicos de campo.
- **Desplegar** la solución en un servidor propio con contenedores, de forma repetible y con respaldo de datos.

---

## 3. Módulos y funcionalidades

### Dashboard
- Reloj en vivo y turno en curso, con acceso directo para iniciarlo.
- Métricas con acceso directo al módulo: pendientes, seguimientos, visitas por realizar, turnos del día, credenciales e informes.

### Bitácora de turnos
- Un registro por fecha y turno (Mañana · Tarde · Noche) con seis secciones: **novedades, pendientes, seguimientos, sesiones, visitas y observaciones**.
- **Herencia automática:** lo que no se completó pasa solo al turno siguiente.
- **Autoguardado** pocos segundos después de cada cambio, con copia local para recuperar lo escrito si se cae la red o se apaga el equipo.
- **Control de concurrencia:** si dos equipos editan el mismo turno, el sistema lo detecta (HTTP 412) y deja elegir entre recargar o sobrescribir.
- Búsqueda en todo el historial y botón **"Copiar resumen para WhatsApp"**.

### Informes de mantenimiento
- Formatos propios por cliente:
  - **Cliente A:** documento A4 con portada, tablas de contenido e ilustraciones; se exporta a **PDF** y **Word (.docx)**.
  - **Cliente B:** presentación 10×7,5 in; se exporta a **PDF** y **PowerPoint (.pptx)**.
- Los informes generales (mensual, incidentes) se construyen a partir de la bitácora.
- Evidencias fotográficas que se arrastran, se eligen o se pegan con Ctrl+V. Se comprimen en el navegador y se guardan en la base de datos.
- Paginación real para imprimir con **paged.js**. Word y PowerPoint se generan en el navegador (`docx`, `pptxgenjs`).

### Vault de credenciales
- Contraseñas **cifradas con Fernet** (AES-128-CBC + HMAC-SHA256). Nunca se guardan en texto plano.
- Para revelar una contraseña se pide la **contraseña maestra** del NOC. Tras 5 fallos en 5 minutos se bloquea (HTTP 429).
- Cada intento queda **auditado** con su IP y resultado.
- Búsqueda por empresa, servicio, usuario o notas.

### Wiki NOC
- Artículos con categoría, etiquetas, imagen de portada y bloque de **comandos CLI** con botón para copiarlos.
- Búsqueda en tiempo real y filtros por categoría o etiqueta.

### Parafiscales y ARL
- Una carpeta por técnico y **una planilla PDF por mes**; subir otra del mismo mes la reemplaza.
- Visor PDF integrado; la planilla del mes en curso se marca como vigente.
- Antes de guardar se valida el archivo: firma `%PDF-` y máximo 15 MB.

### Casos con fabricantes
- Tarjetas compactas con **número consecutivo** (#1, #2…), el ID del caso en el fabricante, el cliente y los días abierto.
- Flujo de estados: **Abierto → En progreso → Revisado → Cerrado**.
- Proveedores gestionables desde la interfaz. No se puede borrar uno que tenga casos (HTTP 409).

### Consumo de dragas (Starlink)
- Tabla editable tipo Excel: capacidad asignada, consumo, **restante** y porcentaje usado.
- Cada celda se guarda al salir de ella, y se pueden **pegar filas copiadas de Excel**.

---

## 4. Arquitectura

Es una aplicación cliente-servidor con una **SPA en React** y una **API REST en FastAPI**. En producción viajan juntas en una sola imagen Docker que sirve la interfaz y la API por el mismo puerto.

```mermaid
flowchart LR
  subgraph Cliente["Navegador del operador"]
    UI["SPA React + Tailwind"]
  end
  subgraph Servidor["Servidor Ubuntu · Docker Compose"]
    subgraph App["Contenedor noc-app · FastAPI :8000"]
      AUTH["Autenticación<br/>JWT · CSRF · rate limit"]
      R["Routers /api/v1<br/>turnos · informes · vault · wiki<br/>parafiscales · cases · dragas"]
      CRY["Cifrado Fernet"]
      ST["Archivos estáticos (SPA)"]
    end
    DB[("PostgreSQL 16")]
    FS[["Volúmenes<br/>claves · PDF"]]
  end
  UI -- "JSON / HTTPS" --> AUTH --> R
  UI -- "GET /" --> ST
  R -- "SQLAlchemy" --> DB
  R --> CRY -.-> FS
  R -- "PDF" --> FS
```

**Decisiones de diseño:**
- **Un router por módulo** en el backend, con validación de entrada y salida mediante esquemas **Pydantic v2**.
- **Migraciones idempotentes** propias (`migraciones.py`): se ejecutan en cada arranque, agregan columnas nuevas sin borrar datos y permiten actualizar el servidor sin intervención manual.
- **Generación de documentos en el cliente**: PDF, Word y PowerPoint se producen en el navegador, así el servidor no necesita LibreOffice ni Office.
- **Concurrencia controlada:**
  - bloqueo de fila (`SELECT … FOR UPDATE`) al guardar un turno;
  - versión optimista para que dos equipos no se pisen el mismo turno;
  - `pg_advisory_xact_lock` para numerar los casos sin huecos.

---

## 5. Tecnologías

| Capa | Tecnología | Uso |
|---|---|---|
| Frontend | **React 18** + **Vite 5** | SPA y empaquetado |
| | **Tailwind CSS 3** | Sistema visual propio (paleta grafito, IBM Plex Sans + JetBrains Mono) |
| | React Router 6 · Axios · Lucide | Rutas, cliente HTTP e iconos |
| | paged.js · docx · pptxgenjs | Exportación a PDF, Word y PowerPoint |
| Backend | **Python 3.13** + **FastAPI** | API REST con documentación OpenAPI |
| | **SQLAlchemy 2** + psycopg 3 | ORM y acceso a PostgreSQL |
| | Pydantic v2 · pydantic-settings | Validación y configuración por variables de entorno |
| | cryptography (Fernet) · PyJWT · scrypt | Cifrado, sesiones y hash de contraseñas |
| Base de datos | **PostgreSQL 16** | 13 tablas relacionales |
| Infraestructura | **Docker** + Docker Compose | Imagen multi-etapa (Node → Python) |
| | Ubuntu Server | Servidor de producción en la red de la empresa |
| Herramientas | Git + GitHub · VS Code | Control de versiones y desarrollo |

---

## 6. Modelo de datos

La base tiene **13 tablas**, agrupadas por módulo. El modelo completo está en la carpeta [`docs/`](docs/):

| Documento | Contenido |
|---|---|
| [`docs/Consola-NOC-modelo-de-datos.pdf`](docs/Consola-NOC-modelo-de-datos.pdf) | Arquitectura, diagrama de clases UML, modelo entidad-relación y diccionario de datos |
| [`docs/modelo-datos.md`](docs/modelo-datos.md) | Los mismos diagramas en Mermaid |
| [`docs/ddl_noc.sql`](docs/ddl_noc.sql) | DDL de PostgreSQL, comentado y probado |

```mermaid
erDiagram
  turnos ||--o{ turno_items : contiene
  tecnicos ||--o{ parafiscales : tiene
  case_vendors ||--o{ support_cases : agrupa
  credentials ||..o{ reveal_log : "auditada en"
  informes }o..o{ imagenes : usa
  usuarios
  wiki_articles
  dragas
```

---

## 7. Seguridad

La consola guarda credenciales de clientes y datos personales de los técnicos, así que la seguridad se trató como un requisito y no como un extra.

| Riesgo | Control implementado |
|---|---|
| Acceso no autorizado | Login obligatorio en toda la API. Sesión **JWT HS256** en cookie `httpOnly` + `SameSite=Strict`, con emisor, audiencia y expiración |
| Robo de sesión | Al cerrar sesión o cambiar la contraseña se **revocan todas las sesiones** (`token_version`) |
| Fuerza bruta | Máximo 5 intentos fallidos cada 15 minutos por IP y por correo. Contraseñas con **scrypt** |
| CSRF | Toda escritura exige la cabecera `X-Requested-With`; sin ella responde 403 |
| Fuga de credenciales | Vault con **cifrado Fernet**, contraseña maestra aparte y **auditoría** de cada revelado |
| Archivos maliciosos | Se valida la firma y el tamaño de los PDF, que se guardan con nombre aleatorio |
| Cabeceras y caché | Cabeceras de seguridad y `Cache-Control: no-store` en la API. Documentación `/docs` apagada en producción |
| Secretos en el código | `.env`, claves y archivos subidos quedan fuera de git (`.gitignore`) y de la imagen Docker (`.dockerignore`) |

---

## 8. Estructura del repositorio

```
NOC/
├── backend/                  API FastAPI
│   ├── main.py               Arranque, Vault, registro de routers y SPA
│   ├── auth.py               Login, JWT, CSRF, límite de intentos
│   ├── models.py             Modelos SQLAlchemy (13 tablas)
│   ├── schemas*.py           Esquemas Pydantic
│   ├── migraciones.py        Migraciones idempotentes
│   ├── turnos.py             Bitácora
│   ├── informes.py           Informes (+ informes_service.py, imagenes.py)
│   ├── wiki.py               Wiki
│   ├── parafiscales_router.py
│   ├── cases_router.py       Casos y proveedores
│   ├── dragas.py             Consumo de dragas
│   └── crypto_utils.py       Cifrado Fernet
├── frontend/                 SPA React + Vite + Tailwind
│   └── src/
│       ├── App.jsx · api.js
│       └── components/       Una pantalla por módulo + informes/ por cliente
├── despliegue/               docker-compose de producción y scripts de exportar/instalar
├── docs/                     UML, modelo entidad-relación, DDL y PDF
├── Dockerfile                Imagen multi-etapa (compila el front y lo sirve FastAPI)
└── docker-compose.yml        PostgreSQL para desarrollo
```

---

## 9. Instalación en desarrollo

**Requisitos:** Docker Desktop, Python 3.12+, Node.js 20+ y Git.

```bash
# 1. Clonar
git clone https://github.com/SparkleCow/NOC.git
cd NOC

# 2. Base de datos (PostgreSQL 16 en Docker)
docker compose up -d --wait

# 3. Backend
cd backend
python -m venv .venv
.venv\Scripts\activate          # Git Bash: source .venv/Scripts/activate · Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # completar las variables NOC_*
python -m uvicorn main:app --reload --port 8000

# 4. Frontend (otra terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

Variables principales (prefijo `NOC_`, plantilla en `backend/.env.example`):

| Variable | Descripción |
|---|---|
| `NOC_DATABASE_URL` | Conexión a PostgreSQL |
| `NOC_MASTER_PASSWORD` | Contraseña maestra para revelar credenciales del Vault |
| `NOC_ADMIN_EMAIL` / `NOC_ADMIN_PASSWORD` | Operador inicial, que se crea si no existe |
| `NOC_COOKIE_SECURE` | `true` cuando se sirve por HTTPS |

`python seed.py` carga datos de ejemplo y es opcional.

---

## 10. Despliegue en producción

La aplicación se empaqueta en una **imagen Docker multi-etapa**: Node compila el frontend y Python lo sirve junto a la API. Se instala en **Ubuntu Server** con Docker Compose, sin necesidad de clonar el código en el servidor.

```powershell
# En el equipo de desarrollo: imagen + respaldo de la base + claves → despliegue\paquete\
powershell -ExecutionPolicy Bypass -File despliegue\exportar.ps1
```

```bash
# En el servidor Ubuntu: instala Docker si falta, carga las imágenes,
# restaura la base solo si está vacía y enciende todo
sudo bash instalar.sh
```

- **Actualizaciones:** `exportar.ps1 -SoloApp` genera solo la imagen nueva. Los datos no se tocan y las migraciones se aplican al arrancar.
- **Persistencia:** PostgreSQL vive en un volumen de Docker; las claves y los PDF, en carpetas montadas.
- **Respaldo:** con `pg_dump`. Los pasos están en [`despliegue/LEEME.md`](despliegue/LEEME.md).

---

## 11. API REST

Todas las rutas usan el prefijo `/api/v1` y exigen sesión, salvo `/auth/*` y `/api/health`. En desarrollo, la documentación interactiva (Swagger) está en `http://localhost:8000/docs`.

| Recurso | Ruta | Operaciones |
|---|---|---|
| Autenticación | `/auth` | login, logout, sesión actual, cambio de contraseña |
| Bitácora | `/turnos` | CRUD, borrador heredado (`/nuevo`), marcar ítems |
| Informes | `/informes`, `/imagenes` | CRUD de informes y subida de evidencias |
| Vault | `/vault` | CRUD de credenciales, `/reveal` con contraseña maestra |
| Wiki | `/wiki` | CRUD con filtros por texto, categoría y etiqueta |
| Parafiscales | `/parafiscales/tecnicos` | Carpetas de técnicos, subida, vista y descarga de planillas PDF |
| Casos | `/cases`, `/cases/proveedores` | CRUD de casos y proveedores |
| Dragas | `/dragas` | CRUD con actualización parcial por celda |
| Dashboard | `/dashboard` | Métricas generales |

---

## 12. Avance del proyecto

### Estado por módulo

| Módulo | Estado |
|---|---|
| Autenticación y seguridad | ✅ Terminado y en uso |
| Dashboard | ✅ Terminado y en uso |
| Bitácora de turnos | ✅ Terminado y en uso (endurecida tras pruebas con el equipo) |
| Informes con formato por cliente | ✅ Terminados, con exportación a PDF, Word y PowerPoint |
| Vault de credenciales | ✅ Terminado y en uso |
| Wiki NOC | ✅ Terminado y en uso |
| Parafiscales | ✅ Terminado y en uso |
| Casos con fabricantes | 🔄 En uso; mejoras planeadas (más tipos de casos) |
| Consumo de dragas | ✅ Terminado y en uso |
| Despliegue con Docker | ✅ En producción en servidor Ubuntu |
| Pruebas automatizadas | ⏳ Pendiente |

### Cronología

| Fecha | Hito |
|---|---|
| Nov 2026 | Estructura inicial: FastAPI + PostgreSQL + React. Módulos Bitácora, Informes, Vault, Wiki y Parafiscales |
| Nov 2026 | **Login de operadores** con JWT y endurecimiento de seguridad (CSRF, límite de intentos, revocación de sesiones) |
| Nov 2026 | **Rediseño visual** completo con sistema de diseño propio. Informes con formato por cliente exportables a Word y PowerPoint |
| Nov 2026 | Bitácora: corrección de pendientes duplicados por guardados simultáneos (bloqueo de fila), reglas de fechas por turno, **autoguardado** y control de versiones |
| Nov 2026 | Casos con numeración consecutiva, estados y proveedores gestionables. Nuevo módulo **Consumo de dragas** |
| Nov 2026 | **Dockerización** y despliegue en el servidor Ubuntu de la empresa |
| Dic 2026 | Ajustes de usabilidad tras el uso real (tarjetas de casos, búsqueda en bitácora, Vault). **Documentación UML** y DDL |

### Metodología

El desarrollo fue **iterativo e incremental**: cada módulo se entregó funcional, el equipo NOC lo probó en su trabajo real y sus observaciones se convirtieron en la siguiente iteración. Así salieron, por ejemplo:
- la corrección de duplicados en la bitácora;
- el autoguardado;
- la simplificación del módulo de dragas, que pasó de formularios a una tabla tipo Excel.

---

## 13. Próximos pasos

- [ ] Pruebas automatizadas (pytest para la API, Vitest para el frontend) e integración continua.
- [ ] Migraciones versionadas con **Alembic**.
- [ ] Servir por **HTTPS** con un proxy inverso (Nginx o Caddy).
- [ ] Roles de usuario (administrador / operador) y gestión de usuarios desde la interfaz.
- [ ] Más tipos de casos y reportes de tiempos de atención.
- [ ] Respaldo automático programado de la base de datos.

---

## 14. Autor

| | |
|---|---|
| **Desarrollador** | [@SparkleCow](https://github.com/SparkleCow) |
| **Empresa** | Panamproject · Centro de Operaciones de Red (NOC) |

<div align="center">

*Aplicación de uso interno. Las credenciales, claves de cifrado y datos personales nunca se incluyen en el repositorio.*

</div>

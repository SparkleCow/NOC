# NOC · Consola Panamproject

App interna para un centro de operaciones de red (NOC): bitácora de turnos, informes de mantenimiento por cliente, vault de credenciales, wiki técnica, parafiscales/ARL de técnicos y seguimiento de casos con fabricantes. Repo: https://github.com/SparkleCow/NOC (rama `main`). Idioma de la app, UI y commits de contexto: **español**.

Más detalle funcional por módulo en [README.md](README.md) (parte de él está desactualizada, ver "Deuda conocida").

## Stack
- **Backend** `backend/`: FastAPI + SQLAlchemy 2 + PostgreSQL 16 (psycopg 3), pydantic v2 / pydantic-settings, cryptography (Fernet).
- **Frontend** `frontend/`: React 18 + Vite 5 + Tailwind 3 + react-router 6 + axios + lucide-react + pagedjs (PDF).
- **DB** `docker-compose.yml`: contenedor `noc_postgres` (usuario `noc`, base `noc_vault`, puerto 5432).
- Sin tests ni linter configurados todavía.

## Comandos (PowerShell o Git Bash)
```bash
docker compose up -d --wait                        # PostgreSQL
cd backend
py -3 -m venv .venv                                # solo la primera vez
.venv\Scripts\activate                             # Git Bash: source .venv/Scripts/activate
pip install -r requirements.txt
python seed.py                                     # datos de ejemplo, idempotente
python -m uvicorn main:app --reload --port 8000    # http://localhost:8000/docs
cd ../frontend
npm install
npm run dev                                        # http://localhost:5173
npm run build                                      # única verificación automática disponible
```
Config en `backend/.env` (plantilla: `backend/.env.example`, variables con prefijo `NOC_`). Sin `.env` se usan los defaults de `backend/config.py`.

## Arquitectura
- `backend/main.py` crea las tablas (`Base.metadata.create_all`, **sin migraciones/Alembic**), define el router del Vault y monta el resto de routers.
- Un router por módulo, prefijo `/api/v1/...`:

| Módulo (ruta UI) | Backend | Frontend |
|---|---|---|
| Dashboard `/` | `dashboard.py` | `Dashboard.jsx` |
| Bitácora `/bitacora` | `turnos.py` (`/turnos`) | `Bitacora.jsx`, `TurnoEditor.jsx`, `turnoUtils.js` |
| Informes `/informes` | `informes.py`, `informes_service.py`, `imagenes.py`, `schemas_coomeva.py` | `Informes.jsx`, `InformePreview.jsx`, `components/informes/*` |
| Vault `/vault` | `main.py`, `crypto_utils.py` | `Vault.jsx`, `RevealModal.jsx` |
| Wiki `/wiki` | `wiki.py`, `schemas_wiki.py` | `WikiNOC.jsx` |
| Parafiscales `/parafiscales` | `parafiscales_router.py` (carpetas `/tecnicos`, planillas por mes) | `Parafiscales.jsx` |
| Casos `/casos` | `cases_router.py` (`/cases`) | `CasosSeguimiento.jsx`, `CaseCard.jsx`, `CaseModal.jsx`, `caseUtils.js` |

- Modelos en `backend/models.py`, esquemas pydantic en `schemas.py` (+ `schemas_wiki.py`, `schemas_coomeva.py`). Cliente HTTP del frontend: `frontend/src/api.js`. Rutas: `frontend/src/App.jsx`; menú: `Sidebar.jsx`.
- Informes por cliente: cada cliente con formato propio tiene `XBuilder.jsx` + documento en `frontend/src/components/informes/` registrado en `formatos.js`. Hoy: **Belcorp** (A4 vertical) y **Coomeva** (presentación 10×7.5 in). Colpatria usa informes generales. PDF vía `@media print` del navegador + paged.js.
- Imágenes de informes en PostgreSQL (tabla `imagenes`); PDFs de parafiscales en disco `backend/uploads/parafiscales/`.

## Sistema visual (rediseño 2026-11-11)
- Tokens en `frontend/tailwind.config.js` y clases base en `frontend/src/index.css`. Fuentes: **IBM Plex Sans** (UI) + **JetBrains Mono** (solo datos: horas, fechas, conteos, IDs, IPs, cédulas → clase `.data` / `.kpi` / `font-mono`).
- Paleta grafito neutra: `noc-950` lienzo #141517 · `noc-900` panel · `noc-800` elevado · `noc-700/600` bordes. `slate` está remapeado a `zinc` (sin tinte azul). `brand` = acero apagado del logo, **solo** para foco, ítem activo y enlaces. Botón principal `.btn` claro sobre oscuro (no azul). Verde/ámbar/rojo solo para estados.
- Logo: siempre dentro de `.plate` (placa clara; el PNG no tiene transparencia y se funde con `mix-blend-mode: multiply`). Tamaño compacto (placa 40×40 + texto PANAMPROJECT / Consola NOC) en sidebar y login: el usuario rechazó la versión grande.
- Sin etiquetas en MAYÚSCULAS espaciadas ni flechas "→": etiquetas en minúscula inicial (`.label`, `.eyebrow`).
- Dashboard: cabecera con reloj en vivo + turno en curso (botón lleva a `/bitacora` con `state.nuevo` y abre el editor) y franja de métricas con divisores `gap-px`.

## Convenciones
- Código y nombres de dominio en español (turno, bitácora, informe, parafiscales); nombres técnicos de API/infra mezclan inglés (`cases`, `vault`, `wiki`).
- Backend: un `APIRouter` por archivo, `Depends(get_db)`, `response_model` pydantic, errores con `HTTPException` y mensajes en español.
- Frontend: componentes función en `.jsx`, Tailwind para estilos, sin TypeScript.
- Al añadir un módulo: modelo en `models.py` → esquemas → router (registrar en `main.py`) → componente + ruta en `App.jsx` + entrada en `Sidebar.jsx` → sección en `seed.py` si aplica → documentar en README.

## Seguridad (importante)
- **Nunca** leer ni commitear `backend/.env`, `backend/data/` (contiene `fernet.key`, la clave que descifra el Vault) ni `backend/uploads/` (PDFs con datos personales). Están en `.gitignore` y denegados en `.claude/settings.json`.
- El Vault cifra con Fernet; revelar contraseñas exige la contraseña maestra del NOC (`NOC_MASTER_PASSWORD`) con límite de 5 fallos / 5 min y auditoría en `reveal_log`.
- **Login de operadores** (`backend/auth.py`, `Login.jsx`, `PasswordModal.jsx`): JWT HS256 en cookie `noc_session` httpOnly + SameSite=Strict (Secure con `NOC_COOKIE_SECURE=true` tras HTTPS). Todos los routers salvo `/api/v1/auth/*` y `/api/health` exigen `Depends(auth.require_user)` (se aplica en `main.py` al registrar el router: **todo router nuevo debe registrarse con `_protegido`**).
  - Contraseñas con scrypt; JWT con iss/aud/exp/jti y `ver` = `Usuario.token_version` (logout o cambio de contraseña lo incrementan → revoca todas las sesiones).
  - CSRF: escrituras a `/api/` sin cabecera `X-Requested-With` → 403 (axios la envía en `api.js`; cualquier `fetch` manual debe enviarla).
  - Fuerza bruta: 5 fallos / 15 min por IP y por correo (en memoria → usar 1 worker). Cabeceras de seguridad y `Cache-Control: no-store` en la API.
  - Usuario único inicial creado desde `NOC_ADMIN_EMAIL`/`NOC_ADMIN_PASSWORD` si no existe; secreto de firma en `backend/data/session.key` (o `NOC_SESSION_SECRET`).
- No pegar credenciales reales ni datos personales en código, seeds, README ni este archivo.

## Deuda conocida
- README desactualizado: cita `bitacora.py` (el archivo real es `turnos.py`), componentes `Bitacora/Informes/Vault/ui` y rutas `C:\Users\Administrador\...`.
- `.claude/launch.json` tiene la ruta absoluta del venv (`C:\Users\Panamproject\...`); en otros PCs hay que ajustarla.
- Antes de producción: `NOC_COOKIE_SECURE=true`, `NOC_DOCS_ENABLED=false`, servir por HTTPS y cambiar la contraseña del operador por una de 12+ caracteres (y una contraseña maestra distinta a la de login).
- Sin migraciones: cambios de columnas requieren migrar a mano o recrear la tabla.
- Sin tests, sin linter, sin CI.

## Entorno de desarrollo (PC actual, usuario `Panamproject`)
Instalados vía winget: Docker Desktop, Git, VS Code, Node 26 LTS, JDK 25, IntelliJ, Python 3.14. Docker necesita WSL2 y virtualización activada en BIOS. En terminales abiertas antes de instalar, `git`/`node` pueden no estar en PATH: abrir una terminal nueva. Git configurado como SparkleCow.

## Cómo mantener este contexto entre dispositivos y sesiones
- `CLAUDE.md` y `.claude/settings.json` van en git: haz `git pull` al empezar y commit/push al terminar para que otro PC o sesión herede el contexto.
- Preferencias personales/locales van en `.claude/settings.local.json` (ignorado por git).
- Al terminar un bloque de trabajo relevante, actualizar la sección "Estado actual" de abajo (qué se hizo, qué sigue, decisiones y por qué).

## Estado actual
- 2026-11-11: contexto del proyecto documentado por primera vez en este PC. Árbol limpio, único commit `feat: creating project`; entorno local sin `.venv`, `node_modules` ni `backend/.env` todavía (hay que ejecutar los pasos de "Comandos").
- 2026-11-11: login con JWT terminado y probado (CSRF, revocación por `token_version`, bloqueo por IP/correo, cambio de contraseña, cabeceras). `NOC_MASTER_PASSWORD` ya no tiene default en código: va en `backend/.env`. Usuario único: `noc@panamproject.com`.
- 2026-11-11: base de datos dejada vacía a propósito (solo el usuario y 1 credencial mock en el Vault); el usuario carga los datos reales. No ejecutar `seed.py` sin pedirlo.
- 2026-11-11: Bitácora sin campo "empresa" en la UI (texto en una línea libre; la columna sigue en BD por compatibilidad) y textos que crecen con el contenido, secciones a ancho completo. Casos: quitado el punto de color del fabricante. Parafiscales: carpetas por técnico (`Tecnico` 1–N `Parafiscal`, una planilla por mes; subir el mismo mes reemplaza el PDF). La tabla `parafiscales` se recreó (estaba vacía).
- 2026-11-11: rediseño visual (ver "Sistema visual"): tokens, Sidebar, Login y Dashboard rehechos; el resto de pantallas hereda la paleta por tokens.
- 2026-11-11: Casos sin prioridad en la UI (eso vive en los portales de HPE/Starlink; aquí es solo registro visual). La columna `priority` sigue en BD con default "Media". Tarjetas muestran días abierto; filtro por defecto "Abiertos".
- 2026-11-11: Informes Belcorp pulidos. Belcorp solo usa su formato propio (visita técnica / mantenimiento): sin plantillas generales (mensual, incidentes). Portada con título, sede, sitio y fecha. Modo "Reemplazo de equipos" (switch TOR, acceso, AP, router…), más actividades (`SIMPLES` en `belcorpData.js`: texto + fotos) y "actividades propias" de un solo informe. Estilo: el usuario NO quiere APA estricto; títulos Times New Roman azul corporativo alineados a la izquierda como el original, cuerpo Calibri 11 justificado con sangría y más aire. Exporta PDF (impresión de la vista paginada) y Word (`belcorpDocx.js`, librería `docx` 9.14.0, generado en el navegador; contenido y listas son campos que Word actualiza al abrir).
- 2026-11-11: ajustes Belcorp: apartados con fotos o tablas, más "Pruebas de conectividad" y "Observaciones", empiezan en hoja nueva (`s.nueva` en `buildDoc`), aire sobre los títulos (padding, no margin, para que sobreviva al salto de hoja), fotos máx. 380×230 pt (≥2 por hoja; mismo límite en Word). Portada: cliente en negrita + filete azul + título con "Sede X – sitio" en el mismo bloque + fecha. Nota de pruebas: paged.js no pagina si el panel del navegador de Claude está oculto (requestAnimationFrame bloqueado).
- 2026-11-11: Coomeva también abre directo su formato propio (`SOLO_PROPIO` en `Informes.jsx`; solo Colpatria usa informes generales). Informe Coomeva pasa de Arial gris a Calibri con texto más oscuro y algo más grande (el usuario lo encontraba ilegible).
- 2026-11-11: Coomeva se descarga como PowerPoint editable (`coomevaPptx.js`, `pptxgenjs` 4.0.1, generado en el navegador) además del PDF. Geometría compartida entre vista previa y .pptx en `coomevaLayout.js`; títulos con margen lateral uniforme de 54 pt (antes 20–46 pt, el usuario los veía pegados al borde).
- 2026-11-24: Bitácora endurecida tras pruebas del equipo. (1) Causa de los pendientes que se duplicaban (5 → 10 → 20): dos guardados (PUT) simultáneos del mismo turno —doble clic en "Guardar cambios" o dos PCs— borraban la misma lista vieja y cada uno insertaba la suya; reproducido en una BD de prueba aparte. Arreglo: `reemplazar` bloquea el turno (`SELECT … FOR UPDATE`) y borra sus ítems con DELETE explícito; el botón Guardar se bloquea mientras guarda; POST simultáneo → 409. Además el backend une ítems repetidos (misma sección + texto normalizado, `sin_duplicados`) al heredar y al guardar (si una copia sigue abierta, queda abierto) y el editor no deja agregar uno que ya está. Los dobles existentes en la BD no se tocaron: se unen solos al volver a guardar ese turno. (2) Fechas: la Noche se registra con la fecha en que EMPIEZA. Horario habitual 06–14 · 14–21 · 21–06 (`INICIO_TURNO`, solo para el turno por defecto), pero hay turnos de 12 h en fines de semana/festivos, así que la regla es flexible: un turno se puede registrar desde `ABRE_DESDE` = Mañana 05 · Tarde 11 · Noche 17 de su fecha (en `turnos.py` y `turnoUtils.js`, mantener iguales), validado en frontend y backend (422). El editor avisa si el turno inmediatamente anterior no está registrado. (3) Quitado "_Reporta: operador_" del resumen de WhatsApp.
- Siguiente: _(el usuario indicará en qué parte de la app se trabaja)_.

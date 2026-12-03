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
- `backend/main.py` crea las tablas (`Base.metadata.create_all`, sin Alembic) y luego ejecuta `migraciones.aplicar(engine)`: SQL idempotente (`ADD COLUMN IF NOT EXISTS`…) para columnas nuevas en tablas existentes; corre en cada arranque y nunca borra datos. **Toda columna nueva en una tabla existente va ahí.** Después define el router del Vault y monta el resto de routers.
- Un router por módulo, prefijo `/api/v1/...`:

| Módulo (ruta UI) | Backend | Frontend |
|---|---|---|
| Dashboard `/` | `dashboard.py` | `Dashboard.jsx` |
| Bitácora `/bitacora` | `turnos.py` (`/turnos`) | `Bitacora.jsx`, `TurnoEditor.jsx`, `turnoUtils.js` |
| Informes `/informes` | `informes.py`, `informes_service.py`, `imagenes.py`, `schemas_coomeva.py` | `Informes.jsx`, `InformePreview.jsx`, `components/informes/*` |
| Vault `/vault` | `main.py`, `crypto_utils.py` | `Vault.jsx`, `RevealModal.jsx` |
| Wiki `/wiki` | `wiki.py`, `schemas_wiki.py` | `WikiNOC.jsx` |
| Parafiscales `/parafiscales` | `parafiscales_router.py` (carpetas `/tecnicos`, planillas por mes) | `Parafiscales.jsx` |
| Casos `/casos` | `cases_router.py` (`/cases`, `?q=` busca por nº o ID; `/cases/proveedores`) | `CasosSeguimiento.jsx`, `CaseCard.jsx`, `CaseModal.jsx`, `caseUtils.js`, `ProveedoresModal.jsx` |
| Consumo de dragas `/dragas` | `dragas.py` (`/dragas`) | `Dragas.jsx`, `dragaUtils.js` |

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
- Sin Alembic: agregar columnas se hace en `backend/migraciones.py`; renombrar/borrar columnas o cambiar tipos sigue siendo a mano.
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
- 2026-11-24: Bitácora con 6 secciones: nueva **Sesiones** (`sesion`: reuniones por Teams, Google Meet, Zoom…), con casilla de hecha, heredable hasta completarse (está en `HEREDABLES`), bloque `*SESIONES*` en WhatsApp y en informes generales. Sin cambio de esquema en BD (`seccion` es texto libre de 20 caracteres). Trabajo en la rama `fix/bitacora-duplicados-y-fechas` (sin pasar a `main` ni subir todavía).
- 2026-11-24: creado `.claude/settings.json` (no existía aunque este archivo lo daba por hecho): deniega Read/Edit de `backend/.env`, `backend/data/**` y `backend/uploads/**`.
- 2026-11-24: Casos con dos identificadores. `numero` = nº de caso visible (#1, #2, #3…), consecutivo, asignado al crear como mayor + 1 bajo `pg_advisory_xact_lock` (`siguiente_numero` en `cases_router.py`) y único; no se edita. El `id` de PostgreSQL sigue como clave interna pero NO se muestra (su secuencia salta con borrados o inserts fallidos: por eso el usuario veía saltos de 1 a 20). `case_number` = ID del caso en el fabricante (HPE, Starlink…), ahora opcional; el mismo ID del mismo fabricante no se puede registrar dos veces (409). Tarjeta muestra `#n` + fabricante + ID del fabricante; el buscador encuentra por `12`/`#12`, ID del fabricante, cliente o título, ignorando el filtro de estado. Pendiente (el usuario lo pidió para después): resto de mejoras del módulo y "varios tipos de casos" más allá de la lista de fabricantes.
- 2026-11-24: Casos con proveedores gestionables desde la UI (para no depender de código): tabla `case_vendors` (`ProveedorCaso`), endpoints `/api/v1/cases/proveedores` (GET con nº de casos, POST, DELETE solo si ningún caso lo usa → 409), botón "Proveedores" en la pantalla y opción "+ Nuevo proveedor…" en el formulario. Lista inicial (solo si la tabla está vacía, para que lo borrado no reaparezca): HPE, Meraki, Cámaras Coovisocial, Cámaras DANN, Starlink, Belcorp, Colpatria, Panamproject. `support_cases.vendor` pasa a varchar(60) y se valida contra la tabla (422 si no existe). Estados: Abierto → En progreso → Revisado (solución aplicada, falta confirmar) → Cerrado; solo Cerrado cuenta como cerrado. La migración convierte los viejos (Pendiente Información/En Diagnóstico → En progreso, Resuelto → Revisado).
- 2026-11-24: módulo **Consumo de dragas** (GB del enlace Starlink). Se probó primero una versión con lecturas por turno, ciclos y formularios, y el usuario la rechazó: quiere algo simple. Quedó una sola tabla editable tipo Excel con `Draga` (nombre único, `capacidad_gb` asignada, `consumo_gb` consumida, `ip`). Cada celda se guarda al salir de ella o con Enter (PUT parcial), la fila final sirve para agregar y se pueden pegar filas del Excel (crea o actualiza por nombre). % y totales se calculan en el frontend. NO volver a agregar formularios, historial ni campos extra sin que se pida. La tabla `lecturas_dragas` (vacía) se borró. Las columnas viejas `dia_corte`, `activa` y `notas` quedan en `dragas` sin uso (nullable).
- 2026-11-24: Bitácora con **autoguardado** (`TurnoEditor.jsx`). Guarda solo 4 s después del último cambio (0,6 s si se agregó o quitó un ítem) y solo si hubo cambios: se eligió esto en vez de un sondeo cada 5 min (pierde menos y no genera tráfico sin edición). Cada cambio se copia además en `localStorage` (`noc:borrador-turno:<fecha>:<tipo>`) y al reabrir ese turno se ofrece "Recuperar mis cambios" (apagón, red caída, pestaña cerrada). Sin red, reintenta cada 30 s. Avisa al cerrar la pestaña con cambios pendientes y guarda antes de cambiar de turno o volver al historial. El autoguardado no recoloca los ítems, para no quitar el foco. Para que dos PCs no se pisen en silencio: columna `turnos.version` (+1 en cada PUT y al marcar un ítem desde la lista); el editor envía la versión que cargó y si no coincide → 412. La UI ofrece entonces "Recargar el turno" o "Sobrescribir con lo mío" (`version: null`).
- 2026-11-25: **Docker para producción**. El servidor destino pasó de Windows 10 a **Ubuntu Server 24.04 LTS** (`instalar.sh`: instala docker.io + docker-compose-v2 por apt, probado en Ubuntu 24.04 con Docker dentro de Docker; `instalar.ps1` queda para Windows). `.env` del paquete se escribe con LF y `.gitattributes` fuerza LF en `*.sh`. `Dockerfile` en la raíz: compila el frontend (node 22) y lo sirve FastAPI con `NOC_STATIC_DIR=/app/static` (fallback SPA al final de `main.py`; en desarrollo la variable no existe y nada cambia), un solo puerto 8000, 1 worker, `/docs` apagado. `despliegue/`: `docker-compose.yml` (proyecto `noc-consola`, distinto al `noc` de desarrollo; PostgreSQL sin puerto expuesto; `data/` y `uploads/` como carpetas montadas; BD en volumen), `exportar.ps1` (imagen + `pg_dump` + data + uploads + `.env` con clave de PostgreSQL nueva → `despliegue/paquete/`, ignorado por git; `-SoloApp` solo la imagen para actualizar), `instalar.ps1` (carga imágenes, restaura el dump solo si la BD está vacía, abre firewall si es admin) y `LEEME.md`. Probado con una BD de prueba (instalar, login, datos restaurados, reinstalar sin tocar datos); `exportar.ps1` completo no se ejecutó (lee `backend/.env`): lo corre el usuario.
- Siguiente: _(el usuario indicará en qué parte de la app se trabaja)_.

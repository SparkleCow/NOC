# Panamproject · Consola NOC

Dashboard · Bitácora · Informes · Vault de credenciales (FastAPI + PostgreSQL + React/Tailwind).

```
NOC/
├── docker-compose.yml          # PostgreSQL 16
├── backend/   main.py (vault) · bitacora.py · informes.py · dashboard.py
│              models.py schemas.py informes_service.py crypto_utils.py database.py config.py seed.py
└── frontend/src/components/   Sidebar · Dashboard · Bitacora · Informes · Vault · ui
```

## Arranque en Git Bash

```bash
cd /c/Users/Administrador/Documents/NOC
docker compose up -d --wait

cd backend
py -3 -m venv .venv                 # solo la primera vez
source .venv/Scripts/activate
pip install -r requirements.txt
python seed.py                      # credenciales, bitácora e informe de ejemplo (idempotente)
python -m uvicorn main:app --reload --port 8000     # http://localhost:8000/docs

# otra terminal
cd /c/Users/Administrador/Documents/NOC/frontend
npm install && npm run dev          # http://localhost:5173
```

La contraseña del NOC para revelar credenciales se define en `NOC_MASTER_PASSWORD` (`backend/.env`, obligatoria). El operador del login se crea al arrancar desde `NOC_ADMIN_EMAIL` / `NOC_ADMIN_PASSWORD`.

## Bitácora por turnos
- Un turno = fecha + Mañana/Tarde/Noche, con 5 secciones: novedades, pendientes, seguimientos, visitas y observaciones.
- `GET /api/v1/turnos/nuevo?fecha=&tipo=` devuelve el borrador heredando del turno anterior lo que sigue activo (pendientes, seguimientos, visitas y observaciones no completados). Las novedades no se heredan.
- "Copiar resumen para WhatsApp": el formato está en `frontend/src/components/turnoUtils.js` (`formatWhatsApp`).
- El historial es un acordeón con búsqueda en todos los turnos (empresa, texto, ticket, operador).

## Informes con formato propio por empresa
- Al elegir la empresa en **Informes**, si tiene un formato propio aparece primero (hoy: **Belcorp · mantenimiento / visita técnica**). Si no, se ofrecen los informes generales.
- Belcorp: formulario completo (tipo de mantenimiento, actividades a incluir, rack, voltajes, firmware de switches y APs, instalación de APs, cambio de switches, pruebas de conectividad, rendimiento inalámbrico, acompañamiento, observaciones, anexos). Los equipos se agregan con "Agregar otro…" y cada bloque admite imágenes (arrastrar, elegir o pegar con Ctrl+V).
- El documento sale en **A4 vertical** con portada, tabla de contenido, de ilustraciones y de tablas con números de página reales (paged.js). "Imprimir / Exportar PDF" → en Chrome elige *Guardar como PDF* y desactiva "Encabezados y pies de página".
- El diseño replica la plantilla del informe original (portada, encabezado y pie con las imágenes extraídas del PDF en `frontend/public/informes/belcorp/`; medidas, fuentes y colores tomados del PDF). El aviso legal del pie se edita en "Textos y opciones del documento".
- Las imágenes se guardan en PostgreSQL (tabla `imagenes`, se comprimen en el navegador) y el informe guarda el formulario (`informes.parametros`).
- Para otro cliente (Coomeva…): crear su `XBuilder.jsx` + documento en `frontend/src/components/informes/` y registrarlo en `formatos.js`.

## Informe Coomeva (instalación / configuración de APs)
- Selección de cliente cerrada a **Belcorp, Colpatria y Coomeva** (Colpatria usa por ahora los informes generales).
- Formato Coomeva = presentación horizontal 10 × 7.5 in (réplica del PPTX): portada, Proceso Realizado, Inventario De Equipos, secciones de registro fotográfico (banda azul + fotos), Acta de entrega y Conclusiones.
- Modelo validado en `backend/schemas_coomeva.py`; se guarda con `POST/PUT /api/v1/informes/documentos` y se consulta con `GET /api/v1/informes/documentos/{id}`.
- Exportar: "Exportar a PDF / Imprimir" → *Guardar como PDF*, márgenes **Ninguno**, **Gráficos de fondo** activado. La orientación horizontal viene fijada por `@page`.
- `python seed.py` crea un informe de ejemplo de Coomeva con las fotos de `backend/seed_assets/coomeva/` (sin el acta de entrega, que trae datos personales).

## Notas
- Vault: contraseñas cifradas con Fernet en Python; `POST /api/v1/vault/reveal` → 401 si la clave es incorrecta, 429 tras 5 fallos/5 min, auditoría en `reveal_log`.
- Informes: se guardan estructurados (JSON) en PostgreSQL; "Imprimir / Exportar PDF" usa `@media print` del navegador (elige "Guardar como PDF").
- Sin login de operadores todavía: añadir autenticación antes de producción.

## Wiki NOC (base de conocimiento)
- Menú **Wiki**: tarjetas con portada, categoría, autor y fecha; búsqueda en tiempo real (título, contenido y comandos) y filtros por categoría/etiqueta (`#Aruba`, `#VPN`…).
- Al abrir una tarjeta: artículo con títulos, listas y notas, y un bloque de comandos CLI con botón **Copiar Comandos**. "Nueva entrada" permite subir la imagen de portada o usar una URL.
- Contenido en texto estructurado: `## Título`, `1.` / `-` para listas, `**negrita**`, `` `código` ``, `> nota` (se renderiza sin HTML crudo).
- API `/api/v1/wiki`: `GET` (filtros `q`, `category`, `tag`), `GET /{id}`, `POST`, `DELETE /{id}`. Modelo `WikiArticle` en `models.py`; esquemas en `schemas_wiki.py`; router en `wiki.py`.
- `python seed.py` crea 2 guías de ejemplo (Aruba CX 6100 y VPN IPsec en FortiGate).

## Parafiscales y ARL
- Menú **Parafiscales**: tabla con búsqueda por técnico/cédula, filtro por periodo (AAAA-MM), estado 🟢 Vigente (mes actual) / 🔴 Vencido, y acciones ver (modal con visor PDF), descargar y eliminar (con confirmación).
- Los PDFs se guardan en `backend/uploads/parafiscales/` con nombre interno aleatorio (el nombre original solo se muestra); la API valida la firma `%PDF-`, máx. 15 MB, periodo `AAAA-MM` y cédula.
- API `/api/v1/parafiscales`: `GET` (`tecnico`, `periodo`), `POST /upload` (multipart), `GET /{id}/download` (`?inline=true` para verlo en el navegador), `DELETE /{id}` (borra registro y archivo).
- `python seed.py` crea 3 planillas de ejemplo del mes actual (Julian, Miguel, Condori).
- Los PDFs contienen datos personales: sin login de operadores, cualquiera con acceso a la app puede verlos. Añadir autenticación antes de producción.

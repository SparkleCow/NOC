# Imagen única de la Consola NOC: compila el frontend y lo sirve junto a la API por el puerto 8000.
# Construir (desde la raíz del repo):  docker build -t noc-app:latest .

# ---- 1) Frontend: npm run build -> /src/dist ----
FROM node:22-alpine AS frontend
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ---- 2) Backend: FastAPI + frontend compilado ----
FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    TZ=America/Bogota \
    NOC_STATIC_DIR=/app/static \
    NOC_DOCS_ENABLED=false
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install -r requirements.txt
COPY backend/ ./
COPY --from=frontend /src/dist ./static
# data/ (fernet.key, session.key) y uploads/ (PDFs de parafiscales) se montan como volúmenes: no van en la imagen
VOLUME ["/app/data", "/app/uploads"]
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4)"
# 1 worker: los límites de intentos de login y del Vault viven en memoria
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]

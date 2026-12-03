import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

import auth
import cases_router
import dashboard
import dragas
import imagenes
import informes
import migraciones
import parafiscales_router
import turnos
import wiki
from config import settings
from crypto_utils import decrypt_password, encrypt_password, verify_master_password
from database import Base, engine, get_db
from models import Credential, RevealLog
from schemas import (
    CredentialCreate,
    CredentialOut,
    CredentialUpdate,
    RevealRequest,
    RevealResponse,
)

Base.metadata.create_all(bind=engine)
migraciones.aplicar(engine)  # columnas nuevas en tablas que ya existían (idempotente)

_docs = settings.docs_enabled
app = FastAPI(title="Panamproject NOC · Vault", version="1.0.0",
              docs_url="/docs" if _docs else None, redoc_url=None, openapi_url="/openapi.json" if _docs else None)
# Orden: el último añadido se ejecuta primero → CORS responde preflights antes del chequeo CSRF
app.middleware("http")(auth.security_headers_middleware)
app.middleware("http")(auth.csrf_middleware)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=True,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
                   allow_headers=["Content-Type", "X-Requested-With"])

auth.ensure_admin()

router = APIRouter(prefix="/api/v1/vault", tags=["Vault"], dependencies=[Depends(auth.require_user)])

# Anti fuerza bruta: 5 fallos / 5 min por IP (en memoria, 1 worker)
MAX_FAILS, WINDOW = 5, 300
_fails: dict[str, deque] = defaultdict(deque)


@router.get("", response_model=list[CredentialOut])
def list_credentials(q: str | None = None, empresa: str | None = None, db: Session = Depends(get_db)):
    query = db.query(Credential)
    if empresa:
        query = query.filter(func.lower(Credential.empresa) == empresa.strip().lower())
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(or_(
            Credential.empresa.ilike(like), Credential.servicio.ilike(like),
            Credential.usuario.ilike(like), Credential.notas.ilike(like),
        ))
    return query.order_by(Credential.empresa, Credential.servicio).limit(500).all()


@router.get("/empresas", response_model=list[str])
def list_empresas(db: Session = Depends(get_db)):
    return [e for (e,) in db.query(Credential.empresa).distinct().order_by(Credential.empresa).all()]


@router.post("", response_model=CredentialOut, status_code=201)
def create_credential(data: CredentialCreate, db: Session = Depends(get_db)):
    cred = Credential(**data.model_dump(exclude={"password"}), password_enc=encrypt_password(data.password))
    db.add(cred)
    db.commit()
    db.refresh(cred)
    return cred


@router.patch("/{cred_id}", response_model=CredentialOut)
def update_credential(cred_id: int, data: CredentialUpdate, db: Session = Depends(get_db)):
    cred = db.get(Credential, cred_id)
    if not cred:
        raise HTTPException(404, "Credencial no encontrada")
    changes = data.model_dump(exclude_unset=True)
    pwd = changes.pop("password", None)
    for k, v in changes.items():
        setattr(cred, k, v)
    if pwd:
        cred.password_enc = encrypt_password(pwd)
    db.commit()
    db.refresh(cred)
    return cred


@router.delete("/{cred_id}", status_code=204)
def delete_credential(cred_id: int, db: Session = Depends(get_db)):
    cred = db.get(Credential, cred_id)
    if not cred:
        raise HTTPException(404, "Credencial no encontrada")
    db.delete(cred)
    db.commit()


@router.post("/reveal", response_model=RevealResponse)
def reveal(req: RevealRequest, request: Request, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else "unknown"
    q, now = _fails[ip], time.time()
    while q and now - q[0] > WINDOW:
        q.popleft()
    if len(q) >= MAX_FAILS:
        raise HTTPException(429, "Demasiados intentos fallidos. Espere unos minutos.")

    cred = db.get(Credential, req.credential_id)
    if not cred:
        raise HTTPException(404, "Credencial no encontrada")

    ok = verify_master_password(req.master_password)
    db.add(RevealLog(credential_id=cred.id, ip=ip, success=ok))
    db.commit()
    if not ok:
        q.append(now)
        raise HTTPException(401, "Contraseña del NOC incorrecta")

    q.clear()
    try:
        return RevealResponse(credential_id=cred.id, password=decrypt_password(cred.password_enc))
    except ValueError as e:
        raise HTTPException(500, str(e))


app.include_router(auth.router)  # login/logout/me: único router público (además de /api/health)
app.include_router(router)  # Vault (ya trae require_user)
_protegido = [Depends(auth.require_user)]
for _r in (turnos.router, informes.router, imagenes.router, dashboard.router, wiki.router,
           parafiscales_router.router, cases_router.router, dragas.router):
    app.include_router(_r, dependencies=_protegido)


@app.get("/api/health")
def health():
    return {"status": "ok"}


# Frontend compilado (solo en Docker, con NOC_STATIC_DIR). Va al final: las rutas de la API tienen prioridad.
if settings.static_dir and (settings.static_dir / "index.html").is_file():
    from fastapi.responses import FileResponse
    from fastapi.staticfiles import StaticFiles

    _static = settings.static_dir.resolve()
    app.mount("/assets", StaticFiles(directory=_static / "assets"), name="assets")  # JS/CSS con hash en el nombre

    @app.get("/{ruta:path}", include_in_schema=False)
    def frontend(ruta: str):
        if ruta.startswith("api/"):
            raise HTTPException(404, "Ruta no encontrada")
        archivo = (_static / ruta).resolve()
        if ruta and archivo.is_file() and _static in archivo.parents:  # logo.png, informes/…
            return FileResponse(archivo)
        # Cualquier otra ruta (/bitacora, /dragas…) es de React Router: se entrega index.html
        return FileResponse(_static / "index.html", headers={"Cache-Control": "no-cache"})

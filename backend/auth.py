"""Login de operadores del NOC: sesión JWT (HS256) en cookie httpOnly.

Por qué cookie y no `Authorization: Bearer`: el frontend carga imágenes y PDFs con
<img src> / <iframe src>, que no pueden enviar cabeceras; además una cookie httpOnly no es
legible desde JavaScript, así que un XSS no puede robar el token.

Medidas de seguridad:
- Contraseñas con scrypt (sal aleatoria de 16 bytes) y comparación en tiempo constante.
- JWT con `iss`, `aud`, `iat`, `nbf`, `exp`, `jti` y versión de sesión (`ver`); el algoritmo
  se fija en la verificación (no se acepta `none` ni otro alg).
- Revocación: `Usuario.token_version` se incrementa al cerrar sesión o cambiar contraseña,
  invalidando todos los tokens emitidos antes.
- Cookie httpOnly + SameSite=Strict (+ Secure detrás de HTTPS).
- CSRF: toda petición que modifica datos debe traer la cabecera `X-Requested-With`
  (ver `csrf_middleware`); un sitio externo no puede ponerla sin pasar el preflight CORS.
- Anti fuerza bruta: 5 fallos / 15 min por IP y por correo; mismo mensaje y mismo coste de
  cálculo exista o no el correo (no se puede enumerar usuarios).
"""
import base64
import hashlib
import hmac
import logging
import secrets
import time
from collections import defaultdict, deque

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from config import settings
from database import SessionLocal, get_db
from models import Usuario

log = logging.getLogger("noc.auth")

COOKIE = "noc_session"
CSRF_HEADER = "x-requested-with"
ISSUER, AUDIENCE = "noc-panamproject", "noc-console"
SESSION_SECONDS = settings.session_hours * 3600
MAX_FAILS, WINDOW = 5, 15 * 60  # en memoria: válido con 1 worker de uvicorn
_fails: dict[str, deque] = defaultdict(deque)

# ---------- contraseñas (scrypt, librería estándar) ----------
_N, _R, _P = 2**15, 8, 1
_MAXMEM = 64 * 1024 * 1024


def hash_password(plain: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(plain.encode(), salt=salt, n=_N, r=_R, p=_P, maxmem=_MAXMEM, dklen=32)
    return f"scrypt${_N}${_R}${_P}$" + base64.b64encode(salt).decode() + "$" + base64.b64encode(dk).decode()


def verify_password(plain: str, stored: str) -> bool:
    try:
        parts = stored.split("$")
        if len(parts) == 6:  # scrypt$n$r$p$salt$dk
            n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
            salt_b64, dk_b64 = parts[4], parts[5]
        else:  # formato antiguo: scrypt$salt$dk con n=2**14
            n, r, p = 2**14, 8, 1
            _, salt_b64, dk_b64 = parts
        salt, dk = base64.b64decode(salt_b64), base64.b64decode(dk_b64)
        test = hashlib.scrypt(plain.encode(), salt=salt, n=n, r=r, p=p, maxmem=_MAXMEM, dklen=len(dk))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(test, dk)


# Hash señuelo: se verifica cuando el correo no existe para igualar el tiempo de respuesta
_DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


# ---------- secreto de firma ----------
def _load_secret() -> str:
    if settings.session_secret.strip():
        secret = settings.session_secret.strip()
        if len(secret) < 32:
            raise RuntimeError("NOC_SESSION_SECRET debe tener al menos 32 caracteres")
        return secret
    key_file = settings.data_dir / "session.key"
    if not key_file.exists():
        key_file.write_text(secrets.token_urlsafe(64))
    return key_file.read_text().strip()


_SECRET = _load_secret()


def _crear_token(user: Usuario) -> str:
    now = int(time.time())
    payload = {
        "sub": str(user.id), "ver": user.token_version, "iss": ISSUER, "aud": AUDIENCE,
        "iat": now, "nbf": now, "exp": now + SESSION_SECONDS, "jti": secrets.token_urlsafe(16),
    }
    return jwt.encode(payload, _SECRET, algorithm="HS256")


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        COOKIE, token, max_age=SESSION_SECONDS, httponly=True,
        samesite="strict", secure=settings.cookie_secure, path="/",
    )


# ---------- usuario inicial ----------
def ensure_admin() -> None:
    """Crea el operador inicial desde NOC_ADMIN_EMAIL / NOC_ADMIN_PASSWORD si no existe (no pisa contraseñas)."""
    email, pwd = settings.admin_email.strip().lower(), settings.admin_password
    if not email or not pwd:
        log.warning("NOC_ADMIN_EMAIL / NOC_ADMIN_PASSWORD no definidos: no se crea operador inicial")
        return
    db = SessionLocal()
    try:
        if not db.query(Usuario).filter_by(email=email).first():
            db.add(Usuario(email=email, nombre="NOC", password_hash=hash_password(pwd)))
            db.commit()
            log.info("Operador inicial creado: %s", email)
    finally:
        db.close()


# ---------- protección CSRF ----------
async def csrf_middleware(request: Request, call_next):
    """Las peticiones que modifican datos deben traer X-Requested-With (lo pone axios en api.js).

    Un formulario o <img> de otro sitio no puede añadir cabeceras, y un fetch() cross-origin con
    esa cabecera exige preflight CORS, que solo aprueban los orígenes de NOC_CORS_ORIGINS.
    """
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.url.path.startswith("/api/"):
        if not request.headers.get(CSRF_HEADER):
            return JSONResponse({"detail": "Petición rechazada (falta cabecera anti-CSRF)"}, status_code=403)
    return await call_next(request)


async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    h = response.headers
    h.setdefault("X-Content-Type-Options", "nosniff")
    h.setdefault("X-Frame-Options", "SAMEORIGIN")  # los PDFs se muestran en iframe del mismo origen
    h.setdefault("Referrer-Policy", "same-origin")
    h.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    if settings.cookie_secure:
        h.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    if request.url.path.startswith("/api/") and "cache-control" not in h:
        h["Cache-Control"] = "no-store"
    return response


# ---------- dependencia para proteger routers ----------
def require_user(request: Request, db: Session = Depends(get_db)) -> Usuario:
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "Sesión requerida")
    try:
        data = jwt.decode(
            token, _SECRET, algorithms=["HS256"], audience=AUDIENCE, issuer=ISSUER,
            options={"require": ["sub", "ver", "exp", "iat", "jti"]},
        )
        user = db.get(Usuario, int(data["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(401, "Sesión inválida o vencida")
    if not user or not user.activo or data["ver"] != user.token_version:
        raise HTTPException(401, "Sesión inválida o vencida")
    return user


# ---------- endpoints ----------
router = APIRouter(prefix="/api/v1/auth", tags=["Autenticación"])


class LoginRequest(BaseModel):
    # Límites de longitud: evitan gastar CPU de scrypt con entradas gigantes
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=256)


class CambioPasswordRequest(BaseModel):
    actual: str = Field(min_length=1, max_length=256)
    nueva: str = Field(min_length=12, max_length=256)


class UsuarioOut(BaseModel):
    id: int
    email: str
    nombre: str

    model_config = {"from_attributes": True}


def _bloqueado(*claves: str) -> bool:
    now = time.time()
    for k in claves:
        q = _fails[k]
        while q and now - q[0] > WINDOW:
            q.popleft()
        if len(q) >= MAX_FAILS:
            return True
    return False


@router.post("/login", response_model=UsuarioOut)
def login(req: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    ip = request.client.host if request.client else "unknown"
    email = req.email.strip().lower()
    k_ip, k_mail = f"ip:{ip}", f"mail:{email}"
    if _bloqueado(k_ip, k_mail):
        log.warning("Login bloqueado por intentos fallidos ip=%s email=%s", ip, email)
        raise HTTPException(429, "Demasiados intentos fallidos. Espere 15 minutos.")

    user = db.query(Usuario).filter_by(email=email).first()
    ok = verify_password(req.password, user.password_hash if user else _DUMMY_HASH)
    if not (user and user.activo and ok):
        now = time.time()
        _fails[k_ip].append(now)
        _fails[k_mail].append(now)
        log.warning("Login fallido ip=%s email=%s", ip, email)
        raise HTTPException(401, "Correo o contraseña incorrectos")

    _fails.pop(k_ip, None)
    _fails.pop(k_mail, None)
    _set_cookie(response, _crear_token(user))
    log.info("Login correcto ip=%s email=%s", ip, email)
    return user


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    # Revoca todas las sesiones del operador si el token es válido; siempre borra la cookie
    try:
        user = require_user(request, db)
        user.token_version += 1
        db.commit()
    except HTTPException:
        pass
    response.delete_cookie(COOKIE, path="/", samesite="strict", secure=settings.cookie_secure, httponly=True)


@router.get("/me", response_model=UsuarioOut)
def me(user: Usuario = Depends(require_user)):
    return user


@router.post("/password", status_code=204)
def cambiar_password(req: CambioPasswordRequest, response: Response,
                     user: Usuario = Depends(require_user), db: Session = Depends(get_db)):
    """Cambia la contraseña y cierra todas las demás sesiones (emite cookie nueva para esta)."""
    if not verify_password(req.actual, user.password_hash):
        raise HTTPException(400, "La contraseña actual no es correcta")
    user.password_hash = hash_password(req.nueva)
    user.token_version += 1
    db.commit()
    _set_cookie(response, _crear_token(user))

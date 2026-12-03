from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", env_prefix="NOC_", extra="ignore")

    database_url: str = "postgresql+psycopg://noc:noc_dev_pass@localhost:5432/noc_vault"
    master_password: str = ""  # obligatorio en backend/.env (sin valor, el revelado del Vault queda deshabilitado)
    fernet_key: str = ""
    cors_origins: list[str] = ["http://localhost:5173"]
    # Login de operadores: el usuario inicial se crea al arrancar si ambos valores están definidos (en backend/.env)
    admin_email: str = ""
    admin_password: str = ""
    session_secret: str = ""  # vacío = se genera en backend/data/session.key
    cookie_secure: bool = False  # poner true detrás de HTTPS
    session_hours: int = 12  # duración de la sesión de login
    docs_enabled: bool = True  # /docs y /openapi.json; poner false en producción
    data_dir: Path = BASE_DIR / "data"
    # Carpeta con el frontend compilado (npm run build). En Docker vale /app/static y la app entera
    # sale por un solo puerto; en desarrollo queda vacía y el frontend lo sirve Vite.
    static_dir: Path | None = None


settings = Settings()
settings.data_dir.mkdir(parents=True, exist_ok=True)

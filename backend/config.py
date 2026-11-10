from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", env_prefix="NOC_", extra="ignore")

    database_url: str = "postgresql+psycopg://noc:noc_dev_pass@localhost:5432/noc_vault"
    master_password: str = "simon9375"
    fernet_key: str = ""
    cors_origins: list[str] = ["http://localhost:5173"]
    data_dir: Path = BASE_DIR / "data"


settings = Settings()
settings.data_dir.mkdir(parents=True, exist_ok=True)

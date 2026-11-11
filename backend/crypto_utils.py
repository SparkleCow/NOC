"""Cifrado simétrico (Fernet) de contraseñas y verificación de la contraseña del NOC."""
import hmac

from cryptography.fernet import Fernet, InvalidToken

from config import settings


def _load_fernet() -> Fernet:
    key = settings.fernet_key.strip()
    if not key:
        key_file = settings.data_dir / "fernet.key"
        if key_file.exists():
            key = key_file.read_text().strip()
        else:
            key = Fernet.generate_key().decode()
            key_file.write_text(key)
    return Fernet(key.encode())


_fernet = _load_fernet()


def encrypt_password(plain: str) -> str:
    return _fernet.encrypt(plain.encode()).decode()


def decrypt_password(token: str) -> str:
    try:
        return _fernet.decrypt(token.encode()).decode()
    except InvalidToken as exc:
        raise ValueError("No se pudo desencriptar (¿cambió la clave Fernet?)") from exc


def verify_master_password(candidate: str) -> bool:
    # Comparación en tiempo constante
    if not settings.master_password:
        return False
    return hmac.compare_digest(candidate.encode(), settings.master_password.encode())

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class WikiCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    category: str = Field(min_length=1, max_length=80)
    author: str = Field(default="NOC Team", max_length=120)
    excerpt: str = Field(default="", max_length=600)
    content: str = Field(default="", max_length=50_000)
    cli_commands: str = Field(default="", max_length=20_000)
    image_url: str = Field(default="", max_length=500)
    tags: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("title", "category", "author")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("No puede estar vacío")
        return v

    @field_validator("image_url")
    @classmethod
    def _img(cls, v: str) -> str:
        v = v.strip()
        # solo rutas locales de /api/v1/imagenes o URLs http(s): evita javascript:, data:, etc.
        if v and not (v.startswith("/api/v1/imagenes/") or v.startswith(("http://", "https://"))):
            raise ValueError("La imagen debe ser una URL http(s) o una imagen subida")
        return v

    @field_validator("tags")
    @classmethod
    def _tags(cls, v: list[str]) -> list[str]:
        out: list[str] = []
        for t in v:
            t = t.strip().lstrip("#")[:40]
            if t and t.lower() not in [x.lower() for x in out]:
                out.append(t)
        return out


class WikiResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    slug: str
    category: str
    author: str
    excerpt: str
    content: str
    cli_commands: str
    image_url: str
    tags: list[str]
    created_at: datetime
    updated_at: datetime

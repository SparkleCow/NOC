"""Wiki / Knowledge Base del NOC: guías, procedimientos y comandos CLI."""
import re
import unicodedata

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import String, cast, or_
from sqlalchemy.orm import Session

from database import get_db
from models import WikiArticle
from schemas_wiki import WikiCreate, WikiResponse

router = APIRouter(prefix="/api/v1/wiki", tags=["Wiki"])


def slugify(texto: str) -> str:
    s = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:200] or "entrada"


def slug_unico(db: Session, titulo: str) -> str:
    base = slugify(titulo)
    slug, n = base, 2
    while db.query(WikiArticle.id).filter(WikiArticle.slug == slug).first():
        slug, n = f"{base}-{n}", n + 1
    return slug


def extracto_auto(contenido: str) -> str:
    plano = re.sub(r"[#*`>_-]+", " ", contenido)
    plano = re.sub(r"\s+", " ", plano).strip()
    return plano[:200] + ("…" if len(plano) > 200 else "")


@router.get("", response_model=list[WikiResponse])
def listar(q: str | None = None, category: str | None = None, tag: str | None = None, db: Session = Depends(get_db)):
    query = db.query(WikiArticle)
    if category:
        query = query.filter(WikiArticle.category.ilike(f"%{category.strip()}%"))
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(or_(
            WikiArticle.title.ilike(like), WikiArticle.excerpt.ilike(like), WikiArticle.content.ilike(like),
            WikiArticle.cli_commands.ilike(like), WikiArticle.category.ilike(like),
            cast(WikiArticle.tags, String).ilike(like),
        ))
    if tag:
        query = query.filter(cast(WikiArticle.tags, String).ilike(f'%"{tag.strip().lstrip("#")}"%'))
    return query.order_by(WikiArticle.updated_at.desc(), WikiArticle.id.desc()).limit(500).all()


@router.get("/{articulo_id}", response_model=WikiResponse)
def detalle(articulo_id: int, db: Session = Depends(get_db)):
    art = db.get(WikiArticle, articulo_id)
    if not art:
        raise HTTPException(404, "Entrada no encontrada")
    return art


@router.post("", response_model=WikiResponse, status_code=201)
def crear(data: WikiCreate, db: Session = Depends(get_db)):
    campos = data.model_dump()
    if not campos["excerpt"].strip():
        campos["excerpt"] = extracto_auto(campos["content"])
    art = WikiArticle(**campos, slug=slug_unico(db, data.title))
    db.add(art)
    db.commit()
    db.refresh(art)
    return art


@router.delete("/{articulo_id}", status_code=204)
def eliminar(articulo_id: int, db: Session = Depends(get_db)):
    art = db.get(WikiArticle, articulo_id)
    if not art:
        raise HTTPException(404, "Entrada no encontrada")
    db.delete(art)
    db.commit()

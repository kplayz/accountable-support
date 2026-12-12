"""Knowledge base API: articles, and links between articles and tickets."""

from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, insert, or_, select, update

from . import db


def _now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class ArticleInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=80)
    body: str = Field(min_length=1)


class LinkInput(BaseModel):
    article_id: int


def register(app: FastAPI, get_conn) -> None:
    a = db.articles
    links = db.ticket_articles

    def summary(r) -> dict:
        return {
            "id": r.id,
            "title": r.title,
            "category": r.category,
            "excerpt": " ".join(r.body.split())[:160],
            "updated_at": r.updated_at,
        }

    def require_article(conn, article_id: int):
        row = conn.execute(select(a).where(a.c.id == article_id)).first()
        if row is None:
            raise HTTPException(404, "Article not found")
        return row

    def require_ticket(conn, number: int) -> None:
        if conn.execute(select(db.tickets.c.id).where(db.tickets.c.id == number)).first() is None:
            raise HTTPException(404, "Ticket not found")

    def clean(body: ArticleInput) -> dict:
        values = {"title": body.title.strip(), "category": body.category.strip(), "body": body.body.strip()}
        if not all(values.values()):
            raise HTTPException(422, "Title, category and body are all required")
        return values

    @app.get("/api/articles")
    def list_articles(q: str = "", category: str = "", limit: int = Query(100, ge=1, le=200), conn=Depends(get_conn)):
        query = select(a)
        term = q.strip().lower()
        if term:
            like = f"%{term}%"
            query = query.where(
                or_(func.lower(a.c.title).like(like), func.lower(a.c.body).like(like), func.lower(a.c.category).like(like))
            )
        if category:
            query = query.where(a.c.category == category)
        # Title matches come first, then the most recently updated.
        title_hit = func.lower(a.c.title).like(f"%{term}%") if term else func.lower(a.c.title).like("%")
        query = query.order_by(title_hit.desc(), a.c.updated_at.desc(), a.c.id.desc()).limit(limit)
        categories = [r[0] for r in conn.execute(select(a.c.category).distinct().order_by(a.c.category))]
        return {"articles": [summary(r) for r in conn.execute(query)], "categories": categories}

    @app.post("/api/articles", status_code=201)
    def add_article(body: ArticleInput, conn=Depends(get_conn)):
        now = _now()
        res = conn.execute(insert(a).values(**clean(body), created_at=now, updated_at=now))
        return article_detail(conn, res.inserted_primary_key[0])

    def article_detail(conn, article_id: int) -> dict:
        r = require_article(conn, article_id)
        t = db.tickets
        rows = conn.execute(
            select(t.c.id, t.c.subject, t.c.status, t.c.priority, db.organizations.c.name.label("organization"))
            .select_from(
                links.join(t, links.c.ticket_id == t.c.id)
                .join(db.contacts, t.c.contact_id == db.contacts.c.id)
                .join(db.organizations, db.contacts.c.organization_id == db.organizations.c.id)
            )
            .where(links.c.article_id == article_id)
            .order_by(t.c.id.desc())
        )
        return {
            "id": r.id, "title": r.title, "category": r.category, "body": r.body,
            "created_at": r.created_at, "updated_at": r.updated_at,
            "tickets": [
                {"number": x.id, "subject": x.subject, "status": x.status, "priority": x.priority,
                 "organization": x.organization}
                for x in rows
            ],
        }

    @app.get("/api/articles/{article_id}")
    def get_article(article_id: int, conn=Depends(get_conn)):
        return article_detail(conn, article_id)

    @app.put("/api/articles/{article_id}")
    def edit_article(article_id: int, body: ArticleInput, conn=Depends(get_conn)):
        require_article(conn, article_id)
        conn.execute(update(a).where(a.c.id == article_id).values(**clean(body), updated_at=_now()))
        return article_detail(conn, article_id)

    @app.get("/api/tickets/{number}/articles")
    def ticket_articles(number: int, conn=Depends(get_conn)):
        require_ticket(conn, number)
        rows = conn.execute(
            select(a).select_from(links.join(a, links.c.article_id == a.c.id))
            .where(links.c.ticket_id == number)
            .order_by(links.c.linked_at, a.c.id)
        )
        return {"articles": [summary(r) for r in rows]}

    @app.post("/api/tickets/{number}/articles", status_code=201)
    def link_article(number: int, body: LinkInput, conn=Depends(get_conn)):
        require_ticket(conn, number)
        require_article(conn, body.article_id)
        exists = conn.execute(
            select(links.c.ticket_id).where(links.c.ticket_id == number, links.c.article_id == body.article_id)
        ).first()
        if exists is None:
            conn.execute(insert(links).values(ticket_id=number, article_id=body.article_id, linked_at=_now()))
        return ticket_articles(number, conn)

    @app.delete("/api/tickets/{number}/articles/{article_id}")
    def unlink_article(number: int, article_id: int, conn=Depends(get_conn)):
        require_ticket(conn, number)
        conn.execute(delete(links).where(links.c.ticket_id == number, links.c.article_id == article_id))
        return ticket_articles(number, conn)

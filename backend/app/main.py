"""JSON API for Accountable Support."""

from datetime import datetime, timezone
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import and_, case, func, insert, or_, select
from sqlalchemy.engine import Engine

from . import articles, dashboard, db, seed, sla

PRIORITY_RANK = case(
    *[(db.tickets.c.priority == p, i) for i, p in enumerate(db.PRIORITIES)], else_=0
)
STATUS_RANK = case(*[(db.tickets.c.status == s, i) for i, s in enumerate(db.STATUSES)], else_=0)

SORTS = {
    "number": db.tickets.c.id,
    "subject": func.lower(db.tickets.c.subject),
    "organization": func.lower(db.organizations.c.name),
    "contact": func.lower(db.contacts.c.name),
    "priority": PRIORITY_RANK,
    "status": STATUS_RANK,
    "assignee": func.lower(func.coalesce(db.team_members.c.name, "~")),
    "created": db.tickets.c.created_at,
    "rating": func.coalesce(db.ratings.c.rating, 0),
}


def create_app(engine: Engine | None = None) -> FastAPI:
    engine = engine or db.make_engine()
    db.create_schema(engine)
    if db.is_empty(engine):
        seed.reset_data(engine)

    app = FastAPI(title="Accountable Support")
    app.state.engine = engine

    def get_conn(request: Request):
        with request.app.state.engine.begin() as conn:
            yield conn

    base = (
        select(
            db.tickets.c.id,
            db.tickets.c.subject,
            db.tickets.c.priority,
            db.tickets.c.status,
            db.tickets.c.assignee_id,
            db.tickets.c.created_at,
            db.tickets.c.first_answered_at,
            db.tickets.c.solved_at,
            db.contacts.c.id.label("contact_id"),
            db.contacts.c.name.label("contact_name"),
            db.organizations.c.id.label("organization_id"),
            db.organizations.c.name.label("organization_name"),
            db.team_members.c.name.label("assignee_name"),
            db.ratings.c.rating.label("rating"),
            db.ratings.c.comment.label("rating_comment"),
            db.ratings.c.created_at.label("rated_at"),
        )
        .select_from(
            db.tickets.join(db.contacts, db.tickets.c.contact_id == db.contacts.c.id)
            .join(db.organizations, db.contacts.c.organization_id == db.organizations.c.id)
            .outerjoin(db.team_members, db.tickets.c.assignee_id == db.team_members.c.id)
            .outerjoin(db.ratings, db.ratings.c.ticket_id == db.tickets.c.id)
        )
    )

    def row_to_ticket(r) -> dict:
        return {
            "number": r.id,
            "subject": r.subject,
            "priority": r.priority,
            "status": r.status,
            "created_at": r.created_at,
            "first_answered_at": r.first_answered_at,
            "solved_at": r.solved_at,
            "contact": {"id": r.contact_id, "name": r.contact_name},
            "organization": {"id": r.organization_id, "name": r.organization_name},
            "assignee": {"id": r.assignee_id, "name": r.assignee_name} if r.assignee_id else None,
            "satisfaction": {"rating": r.rating, "comment": r.rating_comment, "rated_at": r.rated_at}
            if r.rating is not None
            else None,
            "sla": sla.sla_for(r.priority, r.created_at, r.first_answered_at, r.solved_at),
        }

    @app.get("/api/health")
    def health():
        return {"ok": True}

    @app.get("/api/meta")
    def meta(conn=Depends(get_conn)):
        return {
            "statuses": db.STATUSES,
            "priorities": db.PRIORITIES,
            "sla_targets": {
                p: {"first_reply_hours": h[0], "solve_hours": h[1]} for p, h in sla.TARGET_HOURS.items()
            },
            "team": [
                {"id": r.id, "name": r.name}
                for r in conn.execute(select(db.team_members).order_by(db.team_members.c.id))
            ],
            "organizations": [
                {"id": r.id, "name": r.name, "industry": r.industry}
                for r in conn.execute(select(db.organizations).order_by(db.organizations.c.name))
            ],
            "contacts": [
                {"id": r.id, "name": r.name, "organization_id": r.organization_id, "job_title": r.job_title}
                for r in conn.execute(
                    select(db.contacts).order_by(db.contacts.c.is_main.desc(), db.contacts.c.name)
                )
            ],
        }

    @app.get("/api/dashboard")
    def get_dashboard(conn=Depends(get_conn)):
        return dashboard.build(conn)

    @app.get("/api/tickets")
    def list_tickets(
        q: str = "",
        status: list[str] = Query(default=[]),
        priority: list[str] = Query(default=[]),
        organization_id: int | None = None,
        assignee: str | None = None,  # a team member id, or "none"
        breached: bool = False,
        sort: str = "created",
        direction: Literal["asc", "desc"] = "desc",
        limit: int = Query(50, ge=1, le=200),
        offset: int = Query(0, ge=0),
        conn=Depends(get_conn),
    ):
        if sort not in SORTS:
            raise HTTPException(422, f"Cannot sort by {sort}")
        conds = []
        term = q.strip()
        if term:
            like = f"%{term.lower()}%"
            parts = [
                func.lower(db.tickets.c.subject).like(like),
                func.lower(db.contacts.c.name).like(like),
                func.lower(db.organizations.c.name).like(like),
            ]
            if term.lstrip("#").isdigit():
                parts.append(db.tickets.c.id == int(term.lstrip("#")))
            conds.append(or_(*parts))
        if status:
            conds.append(db.tickets.c.status.in_(status))
        if priority:
            conds.append(db.tickets.c.priority.in_(priority))
        if organization_id is not None:
            conds.append(db.organizations.c.id == organization_id)
        if assignee == "none":
            conds.append(db.tickets.c.assignee_id.is_(None))
        elif assignee:
            if not assignee.isdigit():
                raise HTTPException(422, "assignee must be a team member id or 'none'")
            conds.append(db.tickets.c.assignee_id == int(assignee))
        if breached:
            conds.append(sla.breached_condition(datetime.now(timezone.utc)))
        where = and_(*conds) if conds else None

        count_q = select(func.count()).select_from(base.subquery())
        query = base
        if where is not None:
            query = query.where(where)
            count_q = select(func.count()).select_from(query.subquery())
        order = SORTS[sort].asc() if direction == "asc" else SORTS[sort].desc()
        query = query.order_by(order, db.tickets.c.id.desc()).limit(limit).offset(offset)
        total = conn.execute(count_q).scalar_one()
        return {"total": total, "tickets": [row_to_ticket(r) for r in conn.execute(query)]}

    class NewTicket(BaseModel):
        subject: str = Field(min_length=1, max_length=200)
        contact_id: int
        priority: Literal["Low", "Normal", "High", "Urgent"] = "Normal"
        assignee_id: int | None = None
        message: str = ""

    @app.post("/api/tickets", status_code=201)
    def add_ticket(body: NewTicket, conn=Depends(get_conn)):
        subject = body.subject.strip()
        if not subject:
            raise HTTPException(422, "Subject is required")
        if conn.execute(select(db.contacts.c.id).where(db.contacts.c.id == body.contact_id)).first() is None:
            raise HTTPException(422, "Unknown customer")
        if body.assignee_id is not None and conn.execute(
            select(db.team_members.c.id).where(db.team_members.c.id == body.assignee_id)
        ).first() is None:
            raise HTTPException(422, "Unknown assignee")
        now = seed.iso(datetime.now(timezone.utc))
        res = conn.execute(
            insert(db.tickets).values(
                subject=subject, contact_id=body.contact_id, priority=body.priority, status="New",
                assignee_id=body.assignee_id, created_at=now,
            )
        )
        number = res.inserted_primary_key[0]
        text = body.message.strip() or subject
        conn.execute(
            insert(db.ticket_messages).values(
                ticket_id=number, kind="customer", author_id=None, body=text, created_at=now
            )
        )
        row = conn.execute(base.where(db.tickets.c.id == number)).one()
        return row_to_ticket(row)

    articles.register(app, get_conn)

    def satisfaction_view(conn, number: int) -> dict:
        row = conn.execute(base.where(db.tickets.c.id == number)).first()
        if row is None:
            raise HTTPException(404, "Ticket not found")
        t = row_to_ticket(row)
        return {
            "number": t["number"],
            "subject": t["subject"],
            "status": t["status"],
            "organization": t["organization"],
            "contact": t["contact"],
            "solved_at": t["solved_at"],
            "satisfaction": t["satisfaction"],
        }

    @app.get("/api/satisfaction/{number}")
    def get_satisfaction(number: int, conn=Depends(get_conn)):
        return satisfaction_view(conn, number)

    class NewRating(BaseModel):
        rating: int = Field(ge=1, le=5)
        comment: str = Field(default="", max_length=2000)

    @app.post("/api/satisfaction/{number}", status_code=201)
    def rate_ticket(number: int, body: NewRating, conn=Depends(get_conn)):
        view = satisfaction_view(conn, number)
        if view["status"] != "Solved":
            raise HTTPException(409, "This ticket has not been solved yet")
        if view["satisfaction"] is not None:
            raise HTTPException(409, "This ticket has already been rated")
        conn.execute(
            insert(db.ratings).values(
                ticket_id=number,
                rating=body.rating,
                comment=body.comment.strip(),
                created_at=seed.iso(datetime.now(timezone.utc)),
            )
        )
        return satisfaction_view(conn, number)

    return app


def app_factory() -> FastAPI:
    return create_app()

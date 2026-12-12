"""Database schema and connection for Accountable Support (SQLAlchemy Core + SQLite)."""

import os
from pathlib import Path

from sqlalchemy import (
    Column,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    select,
)
from sqlalchemy.engine import Engine

ROOT = Path(__file__).resolve().parents[2]
PRIORITIES = ["Low", "Normal", "High", "Urgent"]
STATUSES = ["New", "Open", "Waiting on customer", "Solved"]

metadata = MetaData()

team_members = Table(
    "team_members",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String, nullable=False),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False, unique=True),
    Column("industry", String, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False),
    Column("name", String, nullable=False),
    Column("job_title", String, nullable=False),
    Column("email", String, nullable=False),
    Column("is_main", Integer, nullable=False, default=0),
)

# The ticket's id is its number. Dates are ISO 8601 UTC strings.
tickets = Table(
    "tickets",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("subject", String, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id"), nullable=False),
    Column("priority", String, nullable=False),
    Column("status", String, nullable=False),
    Column("assignee_id", Integer, ForeignKey("team_members.id"), nullable=True),
    Column("created_at", String, nullable=False),
    Column("first_answered_at", String, nullable=True),
    Column("solved_at", String, nullable=True),
)

# The conversation. kind is one of: customer, reply, note, change.
# author_id is the team member for replies, notes and changes, empty for the customer.
ticket_messages = Table(
    "ticket_messages",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("ticket_id", Integer, ForeignKey("tickets.id"), nullable=False, index=True),
    Column("kind", String, nullable=False),
    Column("author_id", Integer, ForeignKey("team_members.id"), nullable=True),
    Column("body", Text, nullable=False),
    Column("created_at", String, nullable=False),
)

# The customer's rating of a solved ticket, from 1 to 5, with an optional comment.
ratings = Table(
    "ratings",
    metadata,
    Column("ticket_id", Integer, ForeignKey("tickets.id"), primary_key=True),
    Column("rating", Integer, nullable=False),
    Column("comment", Text, nullable=False, default=""),
    Column("created_at", String, nullable=False),
)


def database_path() -> str:
    return os.environ.get("SUPPORT_DB") or str(ROOT / "data" / "support.db")


def make_engine(path: str | None = None) -> Engine:
    path = path or database_path()
    if path != ":memory:":
        Path(path).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

    @event.listens_for(engine, "connect")
    def _pragmas(dbapi_conn, _):  # pragma: no cover - trivial
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    return engine


def create_schema(engine: Engine) -> None:
    metadata.create_all(engine)


def is_empty(engine: Engine) -> bool:
    with engine.connect() as conn:
        return conn.execute(select(tickets.c.id).limit(1)).first() is None


# Help articles for the knowledge base. Dates are ISO 8601 UTC strings.
articles = Table(
    "articles",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("title", String, nullable=False),
    Column("category", String, nullable=False),
    Column("body", Text, nullable=False),
    Column("created_at", String, nullable=False),
    Column("updated_at", String, nullable=False),
)

# Which articles are linked to which tickets.
ticket_articles = Table(
    "ticket_articles",
    metadata,
    Column("ticket_id", Integer, ForeignKey("tickets.id"), primary_key=True),
    Column("article_id", Integer, ForeignKey("articles.id"), primary_key=True),
    Column("linked_at", String, nullable=False),
)

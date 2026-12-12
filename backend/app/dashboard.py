"""Numbers for the dashboard, worked out from the tickets table.

Each function returns plain lists, so a chart can be added by writing one more
function here and one more card in the frontend.
"""

from datetime import datetime, timedelta, timezone
from statistics import median

from sqlalchemy import select
from sqlalchemy.engine import Connection

from . import db, sla

HOUR = 3600.0
SLA_HOURS = sla.TARGET_HOURS  # (first reply, solve) hours, one copy for the whole app


def parse(iso: str) -> datetime:
    return datetime.fromisoformat(iso.replace("Z", "+00:00"))


def week_start(d: datetime) -> datetime:
    d = d.astimezone(timezone.utc)
    return (d - timedelta(days=d.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)


def load_tickets(conn: Connection) -> list[dict]:
    cols = [db.tickets.c.id, db.tickets.c.priority, db.tickets.c.status, db.tickets.c.created_at,
            db.tickets.c.first_answered_at, db.tickets.c.solved_at]
    return [dict(r._mapping) for r in conn.execute(select(*cols))]


def volume_by_week(tickets: list[dict], now: datetime) -> list[dict]:
    """Tickets created and solved per week, oldest first, with empty weeks included."""
    if not tickets:
        return []
    created: dict[datetime, int] = {}
    solved: dict[datetime, int] = {}
    for t in tickets:
        w = week_start(parse(t["created_at"]))
        created[w] = created.get(w, 0) + 1
        if t["solved_at"]:
            w = week_start(parse(t["solved_at"]))
            solved[w] = solved.get(w, 0) + 1
    first, last = min(created), week_start(now)
    out, w = [], first
    while w <= last:
        out.append({"week": w.date().isoformat(), "created": created.get(w, 0), "solved": solved.get(w, 0)})
        w += timedelta(days=7)
    return out


def response_times(tickets: list[dict]) -> list[dict]:
    """Median hours to first reply and to solve, per priority."""
    out = []
    for p in db.PRIORITIES:
        first, solve = [], []
        for t in tickets:
            if t["priority"] != p:
                continue
            start = parse(t["created_at"])
            if t["first_answered_at"]:
                first.append((parse(t["first_answered_at"]) - start).total_seconds() / HOUR)
            if t["solved_at"]:
                solve.append((parse(t["solved_at"]) - start).total_seconds() / HOUR)
        out.append({
            "priority": p,
            "first_reply_hours": round(median(first), 1) if first else None,
            "solve_hours": round(median(solve), 1) if solve else None,
            "first_reply_target": SLA_HOURS[p][0],
            "solve_target": SLA_HOURS[p][1],
        })
    return out


def sla_breaches(tickets: list[dict], now: datetime) -> list[dict]:
    """Tickets past a target, per priority. A ticket still waiting counts once its target has passed."""
    out = []
    for p in db.PRIORITIES:
        reply_target, solve_target = SLA_HOURS[p]
        reply = solve = total = 0
        for t in tickets:
            if t["priority"] != p:
                continue
            total += 1
            start = parse(t["created_at"])
            answered = parse(t["first_answered_at"]) if t["first_answered_at"] else now
            solved = parse(t["solved_at"]) if t["solved_at"] else now
            if (answered - start) > timedelta(hours=reply_target):
                reply += 1
            if (solved - start) > timedelta(hours=solve_target):
                solve += 1
        out.append({"priority": p, "tickets": total, "first_reply": reply, "solve": solve})
    return out


def satisfaction_by_week(conn: Connection) -> list[dict]:
    """Average rating and number of ratings per week, by when the rating was given."""
    sums: dict[datetime, list[int]] = {}
    for r in conn.execute(select(db.ratings.c.rating, db.ratings.c.created_at)):
        w = week_start(parse(r.created_at))
        sums.setdefault(w, []).append(r.rating)
    return [
        {"week": w.date().isoformat(), "average": round(sum(v) / len(v), 2), "ratings": len(v)}
        for w, v in sorted(sums.items())
    ]


def build(conn: Connection, now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    tickets = load_tickets(conn)
    open_count = sum(1 for t in tickets if t["status"] != "Solved")
    return {
        "totals": {"tickets": len(tickets), "open": open_count, "solved": len(tickets) - open_count},
        "volume_by_week": volume_by_week(tickets, now),
        "response_times": response_times(tickets),
        "sla_breaches": sla_breaches(tickets, now),
        "satisfaction_by_week": satisfaction_by_week(conn),
    }

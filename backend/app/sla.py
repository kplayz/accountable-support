"""SLA targets and clocks. Calendar hours from creation, no pausing."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import case, func

from . import db

# Hours allowed for the first reply and for solving, by priority.
TARGET_HOURS = {
    "Urgent": (1, 4),
    "High": (4, 24),
    "Normal": (8, 72),
    "Low": (24, 168),
}

# A running clock counts as "near" when this share of the target or less is left.
NEAR_SHARE = 0.25


def parse(iso: str) -> datetime:
    return datetime.fromisoformat(iso.replace("Z", "+00:00"))


def _clock(created: datetime, target_hours: int, stopped_at: datetime | None, now: datetime) -> dict:
    due = created + timedelta(hours=target_hours)
    if stopped_at is not None:
        # Finished: compare when it happened with the target.
        state = "breached" if stopped_at > due else "met"
        seconds_left = int((due - stopped_at).total_seconds())
        stopped = True
    else:
        seconds_left = int((due - now).total_seconds())
        total = target_hours * 3600
        state = "breached" if seconds_left < 0 else "near" if seconds_left <= total * NEAR_SHARE else "ok"
        stopped = False
    return {
        "target_hours": target_hours,
        "due_at": due.astimezone(timezone.utc).isoformat().replace("+00:00", "Z"),
        "state": state,  # ok, near, breached or met
        "stopped": stopped,
        "seconds_left": seconds_left,  # negative once past the target
    }


def sla_for(priority: str, created_at: str, first_answered_at: str | None,
            solved_at: str | None, now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    reply_hours, solve_hours = TARGET_HOURS[priority]
    created = parse(created_at)
    first = parse(first_answered_at) if first_answered_at else None
    solved = parse(solved_at) if solved_at else None
    # A ticket solved without a reply stops the reply clock when it was solved.
    reply = _clock(created, reply_hours, first or solved, now)
    solve = _clock(created, solve_hours, solved, now)
    states = (reply["state"], solve["state"])
    if "breached" in states:
        overall = "breached"
    elif "near" in states:
        overall = "near"
    else:
        overall = "ok"
    return {"first_reply": reply, "solve": solve, "state": overall}


def breached_condition(now: datetime):
    """SQL condition: either target is past, matching sla_for."""
    t = db.tickets.c
    now_iso = now.astimezone(timezone.utc).isoformat()

    def hours_between(end):
        return (func.julianday(end) - func.julianday(t.created_at)) * 24

    def target(index):
        return case(*[(t.priority == p, h[index]) for p, h in TARGET_HOURS.items()], else_=10**6)

    reply_end = func.coalesce(t.first_answered_at, t.solved_at, now_iso)
    solve_end = func.coalesce(t.solved_at, now_iso)
    return (hours_between(reply_end) > target(0)) | (hours_between(solve_end) > target(1))

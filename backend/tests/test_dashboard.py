from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select
from fastapi.testclient import TestClient

from app import dashboard, db
from app.main import create_app

NOW = datetime(2030, 5, 15, 12, 0, tzinfo=timezone.utc)  # a Wednesday


def t(priority, created, answered=None, solved=None, status="Open"):
    f = lambda d: d.isoformat() if d else None
    return {"id": 1, "priority": priority, "status": status, "created_at": f(created),
            "first_answered_at": f(answered), "solved_at": f(solved)}


def test_volume_fills_empty_weeks():
    tickets = [t("Low", NOW - timedelta(days=15)), t("Low", NOW)]
    weeks = dashboard.volume_by_week(tickets, NOW)
    assert [w["week"] for w in weeks] == ["2030-04-29", "2030-05-06", "2030-05-13"]
    assert [w["created"] for w in weeks] == [1, 0, 1]


def test_medians_per_priority():
    c = NOW - timedelta(days=5)
    tickets = [
        t("High", c, c + timedelta(hours=1), c + timedelta(hours=10), "Solved"),
        t("High", c, c + timedelta(hours=3), c + timedelta(hours=20), "Solved"),
        t("High", c, None),
    ]
    high = next(r for r in dashboard.response_times(tickets) if r["priority"] == "High")
    assert high["first_reply_hours"] == 2.0
    assert high["solve_hours"] == 15.0
    low = next(r for r in dashboard.response_times(tickets) if r["priority"] == "Low")
    assert low["first_reply_hours"] is None


def test_breaches_count_late_and_still_waiting():
    c = NOW - timedelta(hours=10)
    tickets = [
        t("Urgent", c, c + timedelta(minutes=30), c + timedelta(hours=3), "Solved"),  # on time
        t("Urgent", c, c + timedelta(hours=2)),  # late reply, solve target (4h) passed
        t("Normal", c),  # reply target 8h passed, solve not
    ]
    rows = {r["priority"]: r for r in dashboard.sla_breaches(tickets, NOW)}
    assert rows["Urgent"]["first_reply"] == 1 and rows["Urgent"]["solve"] == 1
    assert rows["Normal"]["first_reply"] == 1 and rows["Normal"]["solve"] == 0


@pytest.fixture()
def client(tmp_path):
    with TestClient(create_app(db.make_engine(str(tmp_path / "d.db")))) as c:
        yield c


def test_endpoint_matches_database(client):
    data = client.get("/api/dashboard").json()
    total = client.get("/api/tickets?limit=1").json()["total"]
    assert data["totals"]["tickets"] == total
    assert sum(w["created"] for w in data["volume_by_week"]) == total
    assert [r["priority"] for r in data["response_times"]] == db.PRIORITIES
    assert data["sla_breaches"] and data["totals"]["open"] + data["totals"]["solved"] == total


def test_satisfaction_averages_ratings_by_week(client):
    data = client.get("/api/dashboard").json()
    weeks = data["satisfaction_by_week"]
    assert weeks, "the sample data has ratings"
    with client.app.state.engine.connect() as conn:
        rows = conn.execute(select(db.ratings.c.rating)).all()
    assert sum(w["ratings"] for w in weeks) == len(rows)
    assert all(1 <= w["average"] <= 5 for w in weeks)
    assert [w["week"] for w in weeks] == sorted(w["week"] for w in weeks)

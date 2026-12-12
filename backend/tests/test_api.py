from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app import db, seed
from app.main import create_app


@pytest.fixture()
def client(tmp_path):
    engine = db.make_engine(str(tmp_path / "t.db"))
    with TestClient(create_app(engine)) as c:
        yield c


def test_seed_shape(client):
    meta = client.get("/api/meta").json()
    assert len(meta["team"]) == 4
    assert len(meta["organizations"]) == 24
    total = client.get("/api/tickets?limit=200").json()
    assert 140 <= total["total"] <= 160
    statuses = {t["status"] for t in total["tickets"]}
    priorities = {t["priority"] for t in total["tickets"]}
    assert statuses == set(db.STATUSES)
    assert priorities == set(db.PRIORITIES)


def test_seed_dates_are_relative_to_now(tmp_path):
    engine = db.make_engine(str(tmp_path / "s.db"))
    db.create_schema(engine)
    now = datetime(2030, 5, 1, 12, 0, tzinfo=timezone.utc)
    seed.reset_data(engine, now=now)
    with engine.connect() as conn:
        from sqlalchemy import func, select

        newest = conn.execute(select(func.max(db.tickets.c.created_at))).scalar_one()
        oldest = conn.execute(select(func.min(db.tickets.c.created_at))).scalar_one()
    assert datetime.fromisoformat(newest.replace("Z", "+00:00")) <= now
    assert now - datetime.fromisoformat(oldest.replace("Z", "+00:00")) <= timedelta(days=91)


def test_search_subjects_and_customers(client):
    meta = client.get("/api/meta").json()
    org = meta["organizations"][0]["name"]
    r = client.get("/api/tickets", params={"q": org, "limit": 200}).json()
    assert r["total"] > 0
    assert all(t["organization"]["name"] == org for t in r["tickets"])
    r = client.get("/api/tickets", params={"q": "wi-fi drops"}).json()
    assert r["total"] > 0
    assert all("wi-fi drops" in t["subject"].lower() for t in r["tickets"])


def test_filters(client):
    r = client.get("/api/tickets", params={"status": ["Open", "New"], "priority": "Urgent", "limit": 200}).json()
    assert all(t["status"] in ("Open", "New") and t["priority"] == "Urgent" for t in r["tickets"])
    r = client.get("/api/tickets", params={"assignee": "none", "limit": 200}).json()
    assert r["total"] > 0 and all(t["assignee"] is None for t in r["tickets"])
    r = client.get("/api/tickets", params={"assignee": "2", "limit": 200}).json()
    assert all(t["assignee"]["id"] == 2 for t in r["tickets"])
    r = client.get("/api/tickets", params={"organization_id": 3, "limit": 200}).json()
    assert all(t["organization"]["id"] == 3 for t in r["tickets"])


def test_sorting(client):
    r = client.get("/api/tickets", params={"sort": "priority", "direction": "desc", "limit": 200}).json()
    ranks = [db.PRIORITIES.index(t["priority"]) for t in r["tickets"]]
    assert ranks == sorted(ranks, reverse=True)
    r = client.get("/api/tickets", params={"sort": "number", "direction": "asc", "limit": 200}).json()
    nums = [t["number"] for t in r["tickets"]]
    assert nums == sorted(nums)
    assert client.get("/api/tickets", params={"sort": "nope"}).status_code == 422


def test_paging(client):
    a = client.get("/api/tickets", params={"limit": 10, "offset": 0, "sort": "number", "direction": "asc"}).json()
    b = client.get("/api/tickets", params={"limit": 10, "offset": 10, "sort": "number", "direction": "asc"}).json()
    assert len(a["tickets"]) == 10 and a["total"] == b["total"]
    assert a["tickets"][-1]["number"] < b["tickets"][0]["number"]


def test_add_ticket_persists(client):
    contact = client.get("/api/meta").json()["contacts"][0]
    r = client.post(
        "/api/tickets",
        json={"subject": "Printer jammed", "contact_id": contact["id"], "priority": "High", "assignee_id": 1,
              "message": "Paper stuck again."},
    )
    assert r.status_code == 201
    t = r.json()
    assert t["status"] == "New" and t["priority"] == "High" and t["assignee"]["id"] == 1
    found = client.get("/api/tickets", params={"q": "printer jammed"}).json()
    assert [x["number"] for x in found["tickets"]] == [t["number"]]
    assert t["number"] > 1001


def test_add_ticket_validation(client):
    assert client.post("/api/tickets", json={"subject": "  ", "contact_id": 1}).status_code == 422
    assert client.post("/api/tickets", json={"subject": "x", "contact_id": 99999}).status_code == 422
    assert client.post("/api/tickets", json={"subject": "x", "contact_id": 1, "priority": "Huge"}).status_code == 422


def _ticket(client, **filters):
    return client.get("/api/tickets", params={"limit": 200, **filters}).json()["tickets"]


def _new_ticket(client, assignee_id=None):
    r = client.post(
        "/api/tickets",
        json={"subject": "Printer offline", "contact_id": 1, "assignee_id": assignee_id, "message": "It is off."},
    )
    assert r.status_code == 201
    return r.json()["number"]


def test_ticket_detail_has_conversation_oldest_first(client):
    number = _ticket(client, status="Solved")[0]["number"]
    t = client.get(f"/api/tickets/{number}").json()
    assert t["number"] == number
    assert t["messages"][0]["kind"] == "customer"
    times = [m["created_at"] for m in t["messages"]]
    assert times == sorted(times)
    assert {m["kind"] for m in t["messages"]} <= {"customer", "reply", "note", "change"}


def test_unknown_ticket_is_404(client):
    assert client.get("/api/tickets/999999").status_code == 404
    assert client.patch("/api/tickets/999999", json={"status": "Open"}).status_code == 404


def test_first_reply_sets_first_answered_but_a_note_does_not(client):
    n = _new_ticket(client, assignee_id=2)
    note = client.post(f"/api/tickets/{n}/messages", json={"kind": "note", "body": "Check the logs"})
    assert note.status_code == 201
    assert note.json()["first_answered_at"] is None
    reply = client.post(f"/api/tickets/{n}/messages", json={"kind": "reply", "body": "On it"}).json()
    first = reply["first_answered_at"]
    assert first is not None
    last = reply["messages"][-1]
    assert last["kind"] == "reply" and last["author"]["id"] == 2
    again = client.post(f"/api/tickets/{n}/messages", json={"kind": "reply", "body": "More"}).json()
    assert again["first_answered_at"] == first


def test_customer_answer_has_no_author_and_does_not_answer(client):
    n = _new_ticket(client)
    t = client.post(f"/api/tickets/{n}/messages", json={"kind": "customer", "body": "Still broken"}).json()
    assert t["messages"][-1]["author"] is None
    assert t["first_answered_at"] is None


def test_reply_and_note_need_an_assignee(client):
    n = _new_ticket(client)
    for kind in ("reply", "note"):
        r = client.post(f"/api/tickets/{n}/messages", json={"kind": kind, "body": "Hi"})
        assert r.status_code == 422
    assert client.post(f"/api/tickets/{n}/messages", json={"kind": "reply", "body": "   "}).status_code == 422


def test_changes_are_logged_and_persisted(client):
    n = _new_ticket(client, assignee_id=1)
    t = client.patch(f"/api/tickets/{n}", json={"status": "Open", "priority": "Urgent", "assignee_id": 3}).json()
    assert (t["status"], t["priority"], t["assignee"]["id"]) == ("Open", "Urgent", 3)
    texts = [m["body"] for m in t["messages"] if m["kind"] == "change"]
    assert len(texts) == 3
    assert "Status changed from New to Open" in texts
    assert "Priority changed from Normal to Urgent" in texts
    assert any(x.startswith("Assignee changed from ") and x.endswith(" to " + t["assignee"]["name"]) for x in texts)
    assert client.get(f"/api/tickets/{n}").json()["status"] == "Open"


def test_unchanged_values_make_no_entry_and_assignee_can_be_cleared(client):
    n = _new_ticket(client, assignee_id=1)
    t = client.patch(f"/api/tickets/{n}", json={"status": "New", "priority": "Normal"}).json()
    assert not [m for m in t["messages"] if m["kind"] == "change"]
    t = client.patch(f"/api/tickets/{n}", json={"assignee_id": None}).json()
    assert t["assignee"] is None
    assert t["messages"][-1]["body"].endswith("to nobody")


def test_solving_sets_solved_at_and_reopening_clears_it(client):
    n = _new_ticket(client, assignee_id=1)
    solved = client.patch(f"/api/tickets/{n}", json={"status": "Solved"}).json()
    assert solved["solved_at"] is not None
    reopened = client.patch(f"/api/tickets/{n}", json={"status": "Open"}).json()
    assert reopened["solved_at"] is None


def test_invalid_changes_are_rejected(client):
    n = _new_ticket(client)
    assert client.patch(f"/api/tickets/{n}", json={"status": "Nope"}).status_code == 422
    assert client.patch(f"/api/tickets/{n}", json={"assignee_id": 999}).status_code == 422

def _ticket(client, status):
    r = client.get("/api/tickets", params={"status": status, "limit": 200}).json()["tickets"]
    return r


def test_seed_has_ratings_on_most_solved_tickets(client):
    solved = _ticket(client, "Solved")
    rated = [t for t in solved if t["satisfaction"]]
    assert len(rated) >= 0.6 * len(solved)
    assert all(1 <= t["satisfaction"]["rating"] <= 5 for t in rated)
    assert all(t["satisfaction"] is None for t in _ticket(client, "Open"))


def test_rate_a_solved_ticket(client):
    unrated = next(t for t in _ticket(client, "Solved") if t["satisfaction"] is None)
    n = unrated["number"]
    page = client.get(f"/api/satisfaction/{n}").json()
    assert page["subject"] == unrated["subject"] and page["satisfaction"] is None
    r = client.post(f"/api/satisfaction/{n}", json={"rating": 4, "comment": " Quick help. "})
    assert r.status_code == 201
    assert r.json()["satisfaction"]["rating"] == 4 and r.json()["satisfaction"]["comment"] == "Quick help."
    again = client.get("/api/tickets", params={"q": f"#{n}"}).json()["tickets"][0]
    assert again["satisfaction"]["comment"] == "Quick help."
    assert client.post(f"/api/satisfaction/{n}", json={"rating": 5}).status_code == 409


def test_rating_rules(client):
    open_ticket = _ticket(client, "Open")[0]["number"]
    assert client.post(f"/api/satisfaction/{open_ticket}", json={"rating": 3}).status_code == 409
    solved = next(t for t in _ticket(client, "Solved") if t["satisfaction"] is None)["number"]
    assert client.post(f"/api/satisfaction/{solved}", json={"rating": 0}).status_code == 422
    assert client.post(f"/api/satisfaction/{solved}", json={"rating": 6}).status_code == 422
    assert client.get("/api/satisfaction/999999").status_code == 404
    assert client.post("/api/satisfaction/999999", json={"rating": 3}).status_code == 404


def test_sort_by_rating(client):
    r = client.get("/api/tickets", params={"sort": "rating", "direction": "desc", "limit": 200}).json()
    ratings = [(t["satisfaction"] or {"rating": 0})["rating"] for t in r["tickets"]]
    assert ratings == sorted(ratings, reverse=True)


def test_tickets_carry_sla_and_breached_filter_matches(client):
    from app import sla

    everything = client.get("/api/tickets", params={"limit": 200}).json()["tickets"]
    assert all({"first_reply", "solve", "state"} <= set(t["sla"]) for t in everything)
    expected = {t["number"] for t in everything if t["sla"]["state"] == "breached"}
    assert expected  # the sample data has breached tickets
    assert any(t["sla"]["state"] == "near" for t in everything)
    got = client.get("/api/tickets", params={"breached": True, "limit": 200}).json()
    assert {t["number"] for t in got["tickets"]} == expected
    assert got["total"] == len(expected)
    meta = client.get("/api/meta").json()
    assert meta["sla_targets"]["Urgent"] == {"first_reply_hours": 1, "solve_hours": 4}


def test_new_ticket_starts_with_time_left(client):
    meta = client.get("/api/meta").json()
    r = client.post("/api/tickets", json={"subject": "Printer", "contact_id": meta["contacts"][0]["id"], "priority": "High"})
    t = r.json()
    assert t["sla"]["state"] == "ok"
    assert 4 * 3600 - 60 <= t["sla"]["first_reply"]["seconds_left"] <= 4 * 3600

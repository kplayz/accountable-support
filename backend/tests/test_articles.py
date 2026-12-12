import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import create_app


@pytest.fixture()
def client(tmp_path):
    engine = db.make_engine(str(tmp_path / "t.db"))
    with TestClient(create_app(engine)) as c:
        yield c


def test_seed_has_articles_linked_to_tickets(client):
    r = client.get("/api/articles").json()
    assert len(r["articles"]) == 15
    assert len(r["categories"]) >= 5
    linked = [a for a in r["articles"] if client.get(f"/api/articles/{a['id']}").json()["tickets"]]
    assert len(linked) >= 8


def test_search_matches_title_and_body(client):
    r = client.get("/api/articles", params={"q": "wi-fi"}).json()["articles"]
    assert r and r[0]["title"] == "Wi-Fi keeps dropping"
    r = client.get("/api/articles", params={"q": "authenticator"}).json()["articles"]
    assert [a["title"] for a in r] == ["Two-factor codes not arriving"]
    assert client.get("/api/articles", params={"q": "zzzz"}).json()["articles"] == []


def test_filter_by_category(client):
    r = client.get("/api/articles", params={"category": "Printing"}).json()["articles"]
    assert len(r) == 1 and r[0]["category"] == "Printing"


def test_write_and_edit_an_article(client):
    created = client.post(
        "/api/articles", json={"title": " Resetting the till ", "category": "Retail", "body": "Hold the power key."}
    )
    assert created.status_code == 201
    article = created.json()
    assert article["title"] == "Resetting the till"
    assert article["tickets"] == []
    edited = client.put(
        f"/api/articles/{article['id']}",
        json={"title": "Resetting the till", "category": "Retail", "body": "Hold the power key for 10 seconds."},
    ).json()
    assert edited["body"].endswith("10 seconds.")
    assert client.get(f"/api/articles/{article['id']}").json()["body"] == edited["body"]
    assert "Retail" in client.get("/api/articles").json()["categories"]


def test_article_validation(client):
    assert client.post("/api/articles", json={"title": "  ", "category": "X", "body": "y"}).status_code == 422
    assert client.post("/api/articles", json={"title": "A", "category": "X"}).status_code == 422
    assert client.get("/api/articles/9999").status_code == 404
    assert client.put("/api/articles/9999", json={"title": "A", "category": "X", "body": "y"}).status_code == 404


def test_link_and_unlink_an_article(client):
    number = client.get("/api/tickets", params={"limit": 1}).json()["tickets"][0]["number"]
    before = client.get(f"/api/tickets/{number}/articles").json()["articles"]
    free = next(
        a for a in client.get("/api/articles").json()["articles"] if a["id"] not in {x["id"] for x in before}
    )
    after = client.post(f"/api/tickets/{number}/articles", json={"article_id": free["id"]})
    assert after.status_code == 201
    assert free["id"] in [a["id"] for a in after.json()["articles"]]
    # Linking twice changes nothing.
    again = client.post(f"/api/tickets/{number}/articles", json={"article_id": free["id"]}).json()
    assert len(again["articles"]) == len(before) + 1
    # The article shows the ticket.
    assert number in [t["number"] for t in client.get(f"/api/articles/{free['id']}").json()["tickets"]]
    gone = client.delete(f"/api/tickets/{number}/articles/{free['id']}").json()
    assert free["id"] not in [a["id"] for a in gone["articles"]]
    assert number not in [t["number"] for t in client.get(f"/api/articles/{free['id']}").json()["tickets"]]


def test_linking_unknown_things_fails(client):
    assert client.post("/api/tickets/999999/articles", json={"article_id": 1}).status_code == 404
    assert client.post("/api/tickets/1001/articles", json={"article_id": 9999}).status_code == 404
    assert client.get("/api/tickets/999999/articles").status_code == 404

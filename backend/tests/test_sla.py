from datetime import datetime, timedelta, timezone

from app import sla

NOW = datetime(2030, 5, 1, 12, 0, tzinfo=timezone.utc)


def iso(dt):
    return dt.isoformat().replace("+00:00", "Z")


def test_targets_per_priority():
    assert sla.TARGET_HOURS == {
        "Urgent": (1, 4), "High": (4, 24), "Normal": (8, 72), "Low": (24, 168),
    }


def test_running_clocks_ok_near_breached():
    # Urgent: 1 hour to reply.
    ok = sla.sla_for("Urgent", iso(NOW - timedelta(minutes=10)), None, None, NOW)
    assert ok["first_reply"]["state"] == "ok"
    assert ok["first_reply"]["seconds_left"] == 50 * 60
    assert ok["state"] == "ok"
    near = sla.sla_for("Urgent", iso(NOW - timedelta(minutes=50)), None, None, NOW)
    assert near["first_reply"]["state"] == "near" and near["state"] == "near"
    late = sla.sla_for("Urgent", iso(NOW - timedelta(minutes=90)), None, None, NOW)
    assert late["first_reply"]["state"] == "breached"
    assert late["first_reply"]["seconds_left"] == -30 * 60
    assert late["state"] == "breached"


def test_answered_and_solved_clocks_stop():
    created = NOW - timedelta(days=2)
    # Replied within 8 hours, still unsolved after 3 days: only the solve target is past.
    t = sla.sla_for("Normal", iso(created - timedelta(days=2)), iso(created - timedelta(days=2) + timedelta(hours=3)), None, NOW)
    assert t["first_reply"]["state"] == "met" and t["first_reply"]["stopped"]
    assert t["solve"]["state"] == "breached" and t["state"] == "breached"
    # Replied late: breached even though answered.
    late = sla.sla_for("High", iso(created), iso(created + timedelta(hours=5)), None, NOW)
    assert late["first_reply"]["state"] == "breached" and late["first_reply"]["stopped"]
    # Solved in time.
    done = sla.sla_for("Low", iso(created), iso(created + timedelta(hours=2)), iso(created + timedelta(hours=30)), NOW)
    assert done["state"] == "ok" and done["solve"]["state"] == "met"

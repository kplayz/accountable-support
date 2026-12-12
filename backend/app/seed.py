"""Sample data. Dates are relative to now, so a fresh copy always looks current."""

import random
from datetime import datetime, timedelta, timezone

from sqlalchemy import insert, select
from sqlalchemy.engine import Engine

from . import db, seed_articles

TEAM = [
    ("Maya Brooks", "maya.brooks@accountable.example"),
    ("Tom Fischer", "tom.fischer@accountable.example"),
    ("Priyanka Rao", "priyanka.rao@accountable.example"),
    ("Luis Moreno", "luis.moreno@accountable.example"),
]

# name, industry, main contact, job title
ORGS = [
    ("Harbor & Pine", "Hospitality", "Sam Carter", "Owner"),
    ("Lantern Hotels", "Hospitality", "Elena Petrova", "Head of Operations"),
    ("Cobalt Ridge Roofing", "Construction", "Owen Walsh", "Managing Director"),
    ("Northlight Dental", "Healthcare", "Priya Nair", "Practice Manager"),
    ("Quarry Lane Brewing", "Food and drink", "Ben Adler", "Co-founder"),
    ("Kestrel Freight", "Logistics", "Jonas Weber", "Operations Director"),
    ("Fernhill Veterinary", "Healthcare", "Marcus Bell", "Practice Owner"),
    ("Bluebird Bakery", "Food and drink", "Ines Moreau", "Founder"),
    ("Saltmarsh Studio", "Professional services", "Noah Kim", "Creative Director"),
    ("Oakhaven Care", "Healthcare", "Grace Lindqvist", "Finance Director"),
    ("Stonebridge Accounting", "Professional services", "Aisha Rahman", "Partner"),
    ("Tallgrass Foods", "Food and drink", "Tomás Reyes", "Supply Chain Manager"),
    ("Greyfriars Property", "Real estate", "Daniel Osei", "Portfolio Manager"),
    ("Juniper Health", "Healthcare", "Hannah Okafor", "Chief Operating Officer"),
    ("Brightwater Solar", "Energy", "Ana Costa", "General Manager"),
    ("Marlowe Insurance", "Financial services", "Li Wei", "IT Director"),
    ("Pennant Sports Club", "Education and leisure", "Leo Marsh", "Club Manager"),
    ("Willow Creek Schools", "Education and leisure", "Fatima Haddad", "Business Manager"),
    ("Ironwood Joinery", "Manufacturing", "Ruth Adeyemi", "Owner"),
    ("Foxglove Interiors", "Retail", "Maya Lund", "Showroom Manager"),
    ("Copperline Electric", "Construction", "Carlos Vega", "Operations Manager"),
    ("Summit Trail Outfitters", "Retail", "Nora Hale", "Head of Ecommerce"),
    ("Alder & Finch Legal", "Professional services", "Yuki Tanaka", "Office Manager"),
    ("Redwood Print", "Manufacturing", "Peter Novak", "Plant Manager"),
]

EXTRA_NAMES = [
    ("Chloe Barnes", "Receptionist"), ("Dev Patel", "Office Manager"), ("Sofia Rossi", "Accounts Lead"),
    ("Jamal Reed", "Team Lead"), ("Hana Sato", "Administrator"), ("Oliver Grant", "Finance Assistant"),
    ("Mei Chen", "Project Coordinator"), ("Liam Doyle", "Duty Manager"), ("Zara Ahmed", "Operations Assistant"),
    ("Felix Hartmann", "Sales Manager"), ("Isla Murray", "Customer Service Lead"), ("Tariq Aziz", "Technician"),
]

SUBJECTS = [
    "Online booking page shows no free slots",
    "Cannot log in to the staff portal",
    "Printer on the first floor keeps going offline",
    "Wi-Fi drops every afternoon in the back office",
    "Customer order emails are not arriving",
    "Need a new user set up for a starter on Monday",
    "Invoice export shows the wrong totals",
    "Website checkout fails on card payment",
    "Slow response when opening the patient list",
    "Backup report says last night's backup failed",
    "Request to change our support plan",
    "Password reset link does not work",
    "Screen goes blank on the till computer",
    "VPN will not connect from home",
    "Calendar sync with phones has stopped",
    "Stock levels do not match between shop and warehouse",
    "Need extra licences for the booking system",
    "Shared drive is full",
    "Email signature tool shows an old logo",
    "Question about the monthly support report",
    "Router lights flashing red",
    "Portal shows a security certificate warning",
    "Duplicate bookings appearing for the same slot",
    "Mobile app crashes on opening a booking",
    "Need access removed for a leaver",
    "Reports page takes minutes to load",
    "Label printer prints blank labels",
    "Order confirmation shows the wrong delivery date",
    "Two-factor codes not arriving by text",
    "Network drive not showing on new laptop",
]

CUSTOMER_OPENERS = [
    "Hello, we have a problem and could do with some help. {subject}. It started this morning and is slowing the team down.",
    "Hi, can you look at this when you get a moment? {subject}. A few of us have seen it now.",
    "Good afternoon. {subject}. I have tried restarting everything without any luck.",
    "We need some help please. {subject}. It is affecting customers, so quick attention would be appreciated.",
]
REPLIES = [
    "Thanks for getting in touch. I have looked at the logs and found the likely cause. I will update you shortly.",
    "Thank you. Could you tell us whether this happens on every device, or only one? That will help us narrow it down.",
    "I have made a change on our side. Please try again and let me know how it goes.",
    "We have reproduced the problem and are working on a fix. I will keep you posted.",
]
CUSTOMER_ANSWERS = [
    "Thanks, I tried that and it is still happening on two machines.",
    "It looks fine now. Thank you for the quick help.",
    "It happens on every device, and started after the weekend.",
]
NOTES = [
    "Checked the server logs, nothing unusual before 09:00.",
    "Customer has a support plan with response targets, keep an eye on this one.",
    "Waiting on the supplier to confirm the fix date.",
    "Similar to a ticket last month, same cause likely.",
]

RATING_COMMENTS = {
    1: ["Still not fixed and nobody got back to me.", "Took far too long."],
    2: ["The problem came back the next day.", "Slow to respond, but it got sorted."],
    3: ["It works now. The wait was longer than I hoped.", "Fine, though I had to chase twice."],
    4: ["Quick and clear, thank you.", "Fixed, and the explanation was helpful."],
    5: ["Brilliant, sorted within the hour.", "Very patient and thorough, thank you.", "Exactly what we needed."],
}

PRIORITY_WEIGHTS = [("Low", 20), ("Normal", 50), ("High", 22), ("Urgent", 8)]
FIRST_REPLY_MINUTES = {"Urgent": (10, 90), "High": (20, 300), "Normal": (30, 600), "Low": (60, 1600)}


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def reset_data(engine: Engine, now: datetime | None = None, ticket_count: int = 150) -> None:
    """Drop everything and fill the database with the sample data."""
    now = (now or datetime.now(timezone.utc)).replace(microsecond=0)
    rng = random.Random(2026)
    db.metadata.drop_all(engine)
    db.create_schema(engine)

    with engine.begin() as conn:
        for i, (name, email) in enumerate(TEAM, start=1):
            conn.execute(insert(db.team_members).values(id=i, name=name, email=email))

        contacts_by_org: dict[int, list[int]] = {}
        contact_id = 0
        extra_iter = iter(rng.sample(EXTRA_NAMES, len(EXTRA_NAMES)))
        for org_id, (org, industry, main, title) in enumerate(ORGS, start=1):
            conn.execute(insert(db.organizations).values(id=org_id, name=org, industry=industry))
            slug = "".join(c for c in org.lower() if c.isalnum())
            people = [(main, title, 1)]
            for _ in range(2):
                n, t = next(extra_iter, (f"Casey Morgan {org_id}", "Administrator"))
                people.append((n, t, 0))
            contacts_by_org[org_id] = []
            for n, t, is_main in people:
                contact_id += 1
                local = ".".join(n.lower().replace("á", "a").replace("ó", "o").split())
                conn.execute(
                    insert(db.contacts).values(
                        id=contact_id, organization_id=org_id, name=n, job_title=t,
                        email=f"{local}@{slug}.example", is_main=is_main,
                    )
                )
                contacts_by_org[org_id].append(contact_id)

        # Spread tickets over the past 90 days, oldest first so numbers rise with time.
        offsets = sorted((rng.uniform(0.02, 90) for _ in range(ticket_count)), reverse=True)
        priorities = [p for p, w in PRIORITY_WEIGHTS for _ in range(w)]
        message_rows: list[dict] = []
        for n, days_ago in enumerate(offsets):
            number = 1001 + n
            org_id = rng.randint(1, len(ORGS))
            cid = rng.choice(contacts_by_org[org_id])
            priority = rng.choice(priorities)
            created = now - timedelta(days=days_ago)
            age_hours = days_ago * 24
            subject = rng.choice(SUBJECTS)

            # Newer tickets are more likely to still be open.
            roll = rng.random()
            recent = age_hours < 72
            if recent:
                status = rng.choices(db.STATUSES, weights=[40, 35, 15, 10])[0]
            elif age_hours < 24 * 14:
                status = rng.choices(db.STATUSES, weights=[8, 25, 22, 45])[0]
            else:
                status = rng.choices(db.STATUSES, weights=[2, 8, 10, 80])[0]
            del roll
            assignee = None if (status == "New" and rng.random() < 0.7) or rng.random() < 0.04 else rng.randint(1, len(TEAM))
            if status != "New" and assignee is None:
                assignee = rng.randint(1, len(TEAM))

            first_answered = solved = None
            if status != "New":
                lo, hi = FIRST_REPLY_MINUTES[priority]
                minutes = rng.uniform(lo, hi)
                # A few late first replies, so some tickets breach a target.
                if rng.random() < 0.15:
                    minutes *= 6
                first_answered = created + timedelta(minutes=minutes)
                if first_answered > now:
                    first_answered = created + (now - created) / 2
            if status == "Solved":
                assert first_answered is not None
                solve_hours = rng.uniform(1, 36) * (1 if priority in ("Urgent", "High") else 2.5)
                solved = first_answered + timedelta(hours=solve_hours)
                if solved > now:
                    solved = first_answered + (now - first_answered) / 2

            conn.execute(
                insert(db.tickets).values(
                    id=number, subject=subject, contact_id=cid, priority=priority, status=status,
                    assignee_id=assignee, created_at=iso(created),
                    first_answered_at=iso(first_answered) if first_answered else None,
                    solved_at=iso(solved) if solved else None,
                )
            )

            def add(kind: str, author: int | None, body: str, when: datetime) -> None:
                message_rows.append(
                    dict(ticket_id=number, kind=kind, author_id=author, body=body, created_at=iso(when))
                )

            add("customer", None, rng.choice(CUSTOMER_OPENERS).format(subject=subject), created)
            if first_answered:
                author = assignee or rng.randint(1, len(TEAM))
                add("reply", author, rng.choice(REPLIES), first_answered)
                add("change", author, "Status changed from New to Open", first_answered + timedelta(seconds=1))
                end = solved or now
                mid = first_answered + (end - first_answered) / 3
                if rng.random() < 0.6:
                    add("note", author, rng.choice(NOTES), mid)
                if status in ("Waiting on customer", "Solved") or rng.random() < 0.4:
                    add("customer", None, rng.choice(CUSTOMER_ANSWERS), mid + (end - mid) / 2)
                if priority in ("High", "Urgent") and rng.random() < 0.3:
                    add("change", author, "Priority changed from Normal to " + priority, mid)
            if solved:
                add("change", assignee, "Status changed from Open to Solved", solved)

        conn.execute(insert(db.ticket_messages), sorted(message_rows, key=lambda r: r["created_at"]))

        # Ratings on most of the solved tickets, mostly good.
        rate_rng = random.Random(55)
        solved_rows = conn.execute(
            select(db.tickets.c.id, db.tickets.c.solved_at).where(db.tickets.c.status == "Solved")
        ).all()
        rating_rows = []
        for r in solved_rows:
            if rate_rng.random() > 0.8:
                continue
            rating = rate_rng.choices([1, 2, 3, 4, 5], weights=[4, 6, 15, 35, 40])[0]
            comment = rate_rng.choice(RATING_COMMENTS[rating]) if rate_rng.random() < 0.6 else ""
            when = datetime.fromisoformat(r.solved_at.replace("Z", "+00:00")) + timedelta(
                hours=rate_rng.uniform(1, 30)
            )
            rating_rows.append(
                dict(ticket_id=r.id, rating=rating, comment=comment, created_at=iso(min(when, now)))
            )
        if rating_rows:
            conn.execute(insert(db.ratings), rating_rows)
        seed_articles.add_articles(conn, now, rng)

"""Sample knowledge base articles, and links from some of them to tickets."""

import random
from datetime import datetime, timedelta

from sqlalchemy import insert, select
from sqlalchemy.engine import Connection

from . import db

# title, category, body, ticket subjects the article helps with
ARTICLES = [
    (
        "Resetting a password",
        "Accounts and access",
        "Use this when a customer cannot sign in or a reset link does not work.\n\n"
        "1. Ask the customer to open the sign-in page and choose Forgot password.\n"
        "2. Check the email address is the one on their account. Reset links go only to that address.\n"
        "3. Links expire after 30 minutes. If it has expired, send a new one.\n"
        "4. If the link still fails, reset the password for them from the admin console and ask them to change it at first sign-in.\n\n"
        "Never ask the customer to read out their password.",
        ["Cannot log in to the staff portal", "Password reset link does not work"],
    ),
    (
        "Setting up a new user",
        "Accounts and access",
        "Ask for the new starter's full name, job title, start date and which systems they need.\n\n"
        "- Create the account with the standard role for their job title.\n"
        "- Add them to the shared mailbox and calendar groups.\n"
        "- Send the welcome email with the setup guide the day before they start.\n\n"
        "Allow one working day for new licences to be assigned.",
        ["Need a new user set up for a starter on Monday", "Need extra licences for the booking system"],
    ),
    (
        "Removing access for a leaver",
        "Accounts and access",
        "Get the request in writing from someone senior at the customer, with the leaving date.\n\n"
        "1. Disable the account on the leaving date. Do not delete it.\n"
        "2. Remove them from shared mailboxes and groups.\n"
        "3. Forward their mail to their manager if asked.\n"
        "4. Delete the account after 90 days, once the customer confirms.",
        ["Need access removed for a leaver"],
    ),
    (
        "Two-factor codes not arriving",
        "Accounts and access",
        "Text codes can be delayed by the mobile network.\n\n"
        "- Ask the customer to wait two minutes before asking for another code.\n"
        "- Check the phone number on the account is current.\n"
        "- Offer the authenticator app instead, which does not depend on the network.\n"
        "- As a last resort, issue one-time recovery codes after checking who they are by phone.",
        ["Two-factor codes not arriving by text"],
    ),
    (
        "Order and booking emails not arriving",
        "Email",
        "Start by checking whether the email was sent at all.\n\n"
        "1. Look in the system's sent log for the message.\n"
        "2. If it was sent, ask the customer to check their spam folder and add our sending address to their safe list.\n"
        "3. If it bounced, the log shows why. A full mailbox or a mistyped address are the most common causes.\n"
        "4. If nothing was sent, check the email service status page and tell the customer if there is an outage.",
        ["Customer order emails are not arriving"],
    ),
    (
        "Calendar not syncing with phones",
        "Email",
        "Remove the calendar account from the phone, restart the phone and add it again.\n\n"
        "If it still does not sync, check that the account has not hit the device limit of five phones. "
        "Remove devices the customer no longer uses from the account page.",
        ["Calendar sync with phones has stopped"],
    ),
    (
        "Wi-Fi keeps dropping",
        "Network and Wi-Fi",
        "Find out when it drops and where. A pattern by time of day often points to interference or a busy network.\n\n"
        "- Check the access point's channel. Move it to 1, 6 or 11 on the 2.4 GHz band if it is crowded.\n"
        "- Check the firmware is current.\n"
        "- Count devices on the access point. More than 30 on one unit usually needs a second one.\n"
        "- Ask whether the drops line up with microwave ovens or other equipment starting up.",
        ["Wi-Fi drops every afternoon in the back office", "Router lights flashing red"],
    ),
    (
        "Connecting to the VPN from home",
        "Network and Wi-Fi",
        "Check the customer's own internet works first.\n\n"
        "1. Make sure the VPN app is the current version.\n"
        "2. Sign out of the app and sign in again with their work email.\n"
        "3. Try a different network, such as a phone hotspot. Some home routers block VPN traffic.\n"
        "4. If it connects on the hotspot but not at home, ask them to restart the router.",
        ["VPN will not connect from home", "Network drive not showing on new laptop"],
    ),
    (
        "Fixing a printer that keeps going offline",
        "Printing",
        "Most offline printers have lost their network address.\n\n"
        "- Print the printer's network settings page and note its address.\n"
        "- Give the printer a fixed address on the router, so it stops changing.\n"
        "- On each computer, remove the printer and add it again using that address.\n\n"
        "For label printers, also check the label roll is loaded the right way round and the sensor is clean.",
        ["Printer on the first floor keeps going offline", "Label printer prints blank labels"],
    ),
    (
        "Booking page shows no free slots",
        "Booking system",
        "Check these in order:\n\n"
        "1. The opening hours and holidays in the booking settings. A missing hours entry hides every slot.\n"
        "2. Staff calendars. A slot needs at least one available person.\n"
        "3. The booking window. Slots further ahead than the window do not show.\n"
        "4. Clear the customer's browser cache if the settings look right but the page is stale.",
        ["Online booking page shows no free slots", "Duplicate bookings appearing for the same slot"],
    ),
    (
        "Mobile app crashes on opening",
        "Booking system",
        "Ask for the phone model and app version.\n\n"
        "- Update to the latest version from the app store.\n"
        "- Clear the app's cache, or delete and reinstall it. Bookings are stored on our side and will not be lost.\n"
        "- If it still crashes, ask for a screenshot and the time it happened, and pass both to the development team.",
        ["Mobile app crashes on opening a booking"],
    ),
    (
        "Checkout fails on card payment",
        "Online ordering",
        "Check the payment provider's status page first.\n\n"
        "- If the provider is up, look at the failed payment in its dashboard. The decline reason is shown there.\n"
        "- Test with a different card to rule out the customer's card.\n"
        "- Check the live keys in the shop settings have not been replaced by test keys.\n"
        "- Never ask a customer for card details by email or phone.",
        ["Website checkout fails on card payment", "Order confirmation shows the wrong delivery date"],
    ),
    (
        "Checking a failed backup",
        "Backups and security",
        "The nightly report lists each backup job with a result.\n\n"
        "1. Open the report and find the failed job and its error.\n"
        "2. A full disk is the most common cause. Free some space or extend the volume.\n"
        "3. Run the job again by hand and wait for it to finish.\n"
        "4. Tell the customer once a good backup exists. Note the time in the ticket.",
        ["Backup report says last night's backup failed", "Shared drive is full"],
    ),
    (
        "Security certificate warnings",
        "Backups and security",
        "A certificate warning usually means the certificate has expired or the computer's clock is wrong.\n\n"
        "- Check the date and time on the customer's computer.\n"
        "- Look up the certificate's expiry date. Renew it if it is within a week of expiring.\n"
        "- Tell the customer not to click through the warning until we have checked.",
        ["Portal shows a security certificate warning"],
    ),
    (
        "Changing a support plan",
        "Billing and plans",
        "Plan changes take effect from the start of the next month.\n\n"
        "- Confirm which plan the customer wants and who is allowed to approve the change.\n"
        "- Send the new plan's terms and price for them to confirm in writing.\n"
        "- Update the plan in Accountable once they confirm.\n\n"
        "Questions about invoices go to the finance team.",
        ["Request to change our support plan", "Question about the monthly support report", "Invoice export shows the wrong totals"],
    ),
]


def add_articles(conn: Connection, now: datetime, rng: random.Random) -> None:
    """Insert the articles and link them to some of the tickets that already exist."""
    ids: dict[str, int] = {}
    for i, (title, category, body, _) in enumerate(ARTICLES, start=1):
        created = now - timedelta(days=rng.uniform(30, 85))
        updated = created + timedelta(days=rng.uniform(0, 20)) if rng.random() < 0.5 else created
        conn.execute(
            insert(db.articles).values(
                id=i, title=title, category=category, body=body,
                created_at=_iso(created), updated_at=_iso(min(updated, now)),
            )
        )
        for subject in ARTICLES[i - 1][3]:
            ids[subject] = i

    rows = conn.execute(
        select(db.tickets.c.id, db.tickets.c.subject, db.tickets.c.created_at).order_by(db.tickets.c.id)
    ).all()
    links = []
    for t in rows:
        article_id = ids.get(t.subject)
        if article_id is not None and rng.random() < 0.6:
            linked = datetime.fromisoformat(t.created_at.replace("Z", "+00:00")) + timedelta(hours=2)
            links.append(
                dict(ticket_id=t.id, article_id=article_id, linked_at=_iso(min(linked, now)))
            )
    if links:
        conn.execute(insert(db.ticket_articles), links)


def _iso(dt: datetime) -> str:
    from .seed import iso

    return iso(dt)

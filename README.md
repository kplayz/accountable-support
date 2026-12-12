# Accountable Support

The starting point for the optional Claude Code Projects lesson at the end of Week 2 Day 4. Accountable Support is a ticket system for the support team behind [Accountable](https://github.com/ed-donner/accountable).

Make your own copy with **Use this template** rather than a fork. The steps are in [course/instructions.md](course/instructions.md).

## Running the app

You need Node.js 24 or later and [uv](https://docs.astral.sh/uv/) installed.

```
npm run dev
```

The first run installs what is missing, then starts the backend (port 8780) and the frontend (port 5180). Open http://localhost:5180.

What it does so far:

- A ticket list as the landing page, with search over subjects, customers and ticket numbers, filters by status, priority, organization and assignee, sortable columns and paging.
- Customer satisfaction: a solved ticket without a rating shows a "Satisfaction page" link in the list (`/satisfaction/<ticket number>`). The customer rates the answer from 1 to 5 and can leave a comment. The rating and comment then show in the ticket list, which can be sorted by rating. Most solved sample tickets already have a rating.
- SLA targets by priority (Urgent 1 h and 4 h, High 4 h and 1 day, Normal 8 h and 3 days, Low 1 day and 1 week, for the first reply and for solving). The list shows the time left on each, marks tickets near a target, flags breached ones, and has a "Breached only" filter. The logic is in `backend/app/sla.py` and `frontend/src/Sla.tsx`.
- Add ticket, on behalf of a customer contact.
- Ticket detail: click a subject to open the conversation, oldest first, with internal notes shown differently and an entry for every change. Reply, add an internal note, record the customer's answer, and change the status, priority or assignee. Replies and notes are written as the assignee, so assign the ticket first. The first reply sets when it was first answered; notes don't.
- A dashboard with charts of ticket volume by week (line), median first reply and solve times by priority (bar), SLA breaches by priority (bar) and satisfaction over time (line, from the customers' ratings). The numbers come from `/api/dashboard`, worked out in `backend/app/dashboard.py`.
- A knowledge base of help articles, with search and categories. Articles can be written and edited, and each one lists the tickets linked to it. The ticket page has an Articles panel to search and link articles to the ticket, and to unlink them.
- Sample data of about 150 tickets from 24 customer organizations and 15 articles, loaded the first time the app starts. Dates are relative to today. The database is `data/support.db`.

Other commands:

- `npm run seed` resets the database to the sample data, after asking (`npm run seed -- --yes` skips the question)
- `npm run check:quick` runs the type checks and the unit tests
- `npm test` runs everything, including the end-to-end tests, which need Google Chrome installed

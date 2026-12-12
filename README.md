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
- SLA targets by priority (Urgent 1 h and 4 h, High 4 h and 1 day, Normal 8 h and 3 days, Low 1 day and 1 week, for the first reply and for solving). The list shows the time left on each, marks tickets near a target, flags breached ones, and has a "Breached only" filter. The logic is in `backend/app/sla.py` and `frontend/src/Sla.tsx`.
- Add ticket, on behalf of a customer contact.
- A dashboard with charts of ticket volume by week (line), median first reply and solve times by priority (bar), SLA breaches by priority (bar) and satisfaction over time (line, empty until ratings exist). The numbers come from `/api/dashboard`, worked out in `backend/app/dashboard.py`.
- Sample data of about 150 tickets from 24 customer organizations, loaded the first time the app starts. Dates are relative to today. The database is `data/support.db`.

Other commands:

- `npm run seed` resets the database to the sample data, after asking (`npm run seed -- --yes` skips the question)
- `npm run check:quick` runs the type checks and the unit tests
- `npm test` runs everything, including the end-to-end tests, which need Google Chrome installed

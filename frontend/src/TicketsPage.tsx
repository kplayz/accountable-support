import { useCallback, useEffect, useState } from "react";
import { PAGE_SIZE, getMeta, getTickets } from "./api";
import NewTicketDialog from "./NewTicketDialog";
import TicketTable from "./TicketTable";
import type { Meta, SortKey, Ticket, TicketQuery } from "./types";

const INITIAL: TicketQuery = {
  q: "", status: "", priority: "", organizationId: "", assignee: "", breached: false,
  sort: "created", direction: "desc", page: 0,
};

export default function TicketsPage() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [query, setQuery] = useState<TicketQuery>(INITIAL);
  const [search, setSearch] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [reload, setReload] = useState(0);
  const [flash, setFlash] = useState("");

  useEffect(() => {
    getMeta().then(setMeta).catch((e: Error) => setError(e.message));
  }, []);

  // Search waits a moment after typing stops.
  useEffect(() => {
    const t = setTimeout(() => setQuery((q) => (q.q === search ? q : { ...q, q: search, page: 0 })), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    getTickets(query, controller.signal)
      .then((r) => {
        setTickets(r.tickets);
        setTotal(r.total);
        setError("");
        setLoading(false);
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return;
        setError(e.message);
        setLoading(false);
      });
    return () => controller.abort();
  }, [query, reload]);

  const setFilter = useCallback(
    (key: "status" | "priority" | "organizationId" | "assignee", value: string) =>
      setQuery((q) => ({ ...q, [key]: value, page: 0 })),
    [],
  );

  function onSort(key: SortKey) {
    setQuery((q) => ({
      ...q,
      sort: key,
      direction: q.sort === key ? (q.direction === "asc" ? "desc" : "asc") : key === "created" || key === "number" ? "desc" : "asc",
      page: 0,
    }));
  }

  const filtered = query.q || query.status || query.priority || query.organizationId || query.assignee || query.breached;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function clear() {
    setSearch("");
    setQuery(INITIAL);
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Tickets</h1>
          <p className="muted">
            {loading && !tickets.length ? "Loading" : `${total} ${total === 1 ? "ticket" : "tickets"}`}
            {filtered ? " match your filters" : ""}
          </p>
        </div>
        <button type="button" className="btn primary" onClick={() => setAdding(true)} disabled={!meta}>
          Add ticket
        </button>
      </header>

      {flash && <p className="flash" role="status">{flash}</p>}

      <section className="panel">
        <div className="toolbar">
          <input
            type="search"
            className="search"
            placeholder="Search subjects and customers"
            aria-label="Search tickets"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select aria-label="Status" value={query.status} onChange={(e) => setFilter("status", e.target.value)}>
            <option value="">All statuses</option>
            {meta?.statuses.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select aria-label="Priority" value={query.priority} onChange={(e) => setFilter("priority", e.target.value)}>
            <option value="">All priorities</option>
            {meta?.priorities.map((p) => <option key={p}>{p}</option>)}
          </select>
          <select
            aria-label="Organization"
            value={query.organizationId}
            onChange={(e) => setFilter("organizationId", e.target.value)}
          >
            <option value="">All organizations</option>
            {meta?.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <select aria-label="Assignee" value={query.assignee} onChange={(e) => setFilter("assignee", e.target.value)}>
            <option value="">Everyone</option>
            <option value="none">Unassigned</option>
            {meta?.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <label className="check">
            <input
              type="checkbox"
              checked={query.breached}
              onChange={(e) => setQuery((q) => ({ ...q, breached: e.target.checked, page: 0 }))}
            />
            Breached only
          </label>
          {filtered && (
            <button type="button" className="btn link" onClick={clear}>Clear filters</button>
          )}
        </div>

        {error && <p className="error" role="alert">{error}</p>}

        {!error && !loading && tickets.length === 0 ? (
          <p className="empty">No tickets match. Try a different search or clear the filters.</p>
        ) : (
          <TicketTable tickets={tickets} sort={query.sort} direction={query.direction} onSort={onSort} />
        )}

        <div className="pager">
          <span className="muted">Page {query.page + 1} of {pages}</span>
          <button
            type="button" className="btn secondary"
            disabled={query.page === 0}
            onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))}
          >Previous</button>
          <button
            type="button" className="btn secondary"
            disabled={query.page + 1 >= pages}
            onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))}
          >Next</button>
        </div>
      </section>

      {adding && meta && (
        <NewTicketDialog
          meta={meta}
          onClose={() => setAdding(false)}
          onAdded={(t) => {
            setAdding(false);
            setFlash(`Ticket #${t.number} added.`);
            setQuery((q) => ({ ...q, sort: "created", direction: "desc", page: 0 }));
            setReload((n) => n + 1);
          }}
        />
      )}
    </>
  );
}

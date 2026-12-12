import type {
  Dashboard, MessageKind, Meta, SatisfactionPageData, Ticket, TicketChanges, TicketDetail, TicketQuery,
} from "./types";

export const PAGE_SIZE = 50;

export function ticketParams(query: TicketQuery): URLSearchParams {
  const p = new URLSearchParams();
  if (query.q.trim()) p.set("q", query.q.trim());
  if (query.status) p.set("status", query.status);
  if (query.priority) p.set("priority", query.priority);
  if (query.organizationId) p.set("organization_id", query.organizationId);
  if (query.assignee) p.set("assignee", query.assignee);
  if (query.breached) p.set("breached", "true");
  p.set("sort", query.sort);
  p.set("direction", query.direction);
  p.set("limit", String(PAGE_SIZE));
  p.set("offset", String(query.page * PAGE_SIZE));
  return p;
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") detail = body.detail;
    } catch { /* keep the default message */ }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const getMeta = () => fetch("/api/meta").then((r) => json<Meta>(r));

export const getTickets = (query: TicketQuery, signal?: AbortSignal) =>
  fetch(`/api/tickets?${ticketParams(query)}`, { signal }).then((r) =>
    json<{ total: number; tickets: Ticket[] }>(r),
  );

export interface NewTicketInput {
  subject: string;
  contact_id: number;
  priority: string;
  assignee_id: number | null;
  message: string;
}

export const addTicket = (input: NewTicketInput) =>
  fetch("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  }).then((r) => json<Ticket>(r));

export const getTicket = (number: number) =>
  fetch(`/api/tickets/${number}`).then((r) => json<TicketDetail>(r));

export const addMessage = (number: number, kind: MessageKind, body: string) =>
  fetch(`/api/tickets/${number}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, body }),
  }).then((r) => json<TicketDetail>(r));

export const changeTicket = (number: number, changes: TicketChanges) =>
  fetch(`/api/tickets/${number}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
  }).then((r) => json<TicketDetail>(r));

export const getDashboard = () => fetch("/api/dashboard").then((r) => json<Dashboard>(r));

export const getSatisfaction = (number: string) =>
  fetch(`/api/satisfaction/${encodeURIComponent(number)}`).then((r) => json<SatisfactionPageData>(r));

export const submitRating = (number: number, rating: number, comment: string) =>
  fetch(`/api/satisfaction/${number}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rating, comment }),
  }).then((r) => json<SatisfactionPageData>(r));

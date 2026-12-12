import type {
  Article, ArticleInput, ArticleSummary, Dashboard, MessageKind, Meta, SatisfactionPageData, Ticket, TicketChanges,
  TicketDetail, TicketQuery,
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

export function articleParams(q: string, category: string): URLSearchParams {
  const p = new URLSearchParams();
  if (q.trim()) p.set("q", q.trim());
  if (category) p.set("category", category);
  return p;
}

export const getArticles = (q = "", category = "", signal?: AbortSignal) =>
  fetch(`/api/articles?${articleParams(q, category)}`, { signal }).then((r) =>
    json<{ articles: ArticleSummary[]; categories: string[] }>(r),
  );

export const getArticle = (id: number | string) => fetch(`/api/articles/${id}`).then((r) => json<Article>(r));

const send = (method: string, url: string, body?: unknown) =>
  fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export const addArticle = (input: ArticleInput) => send("POST", "/api/articles", input).then((r) => json<Article>(r));

export const saveArticle = (id: number, input: ArticleInput) =>
  send("PUT", `/api/articles/${id}`, input).then((r) => json<Article>(r));

export const getTicketArticles = (ticketNumber: number) =>
  fetch(`/api/tickets/${ticketNumber}/articles`).then((r) => json<{ articles: ArticleSummary[] }>(r));

export const linkArticle = (ticketNumber: number, articleId: number) =>
  send("POST", `/api/tickets/${ticketNumber}/articles`, { article_id: articleId }).then((r) =>
    json<{ articles: ArticleSummary[] }>(r),
  );

export const unlinkArticle = (ticketNumber: number, articleId: number) =>
  send("DELETE", `/api/tickets/${ticketNumber}/articles/${articleId}`).then((r) =>
    json<{ articles: ArticleSummary[] }>(r),
  );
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

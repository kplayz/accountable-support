export type Priority = "Low" | "Normal" | "High" | "Urgent";
export type Status = "New" | "Open" | "Waiting on customer" | "Solved";

export type SlaState = "ok" | "near" | "breached" | "met";

export interface SlaClock {
  target_hours: number;
  due_at: string;
  state: SlaState;
  stopped: boolean;
  seconds_left: number;
}

export interface Sla {
  first_reply: SlaClock;
  solve: SlaClock;
  state: "ok" | "near" | "breached";
}

export interface Ticket {
  number: number;
  subject: string;
  priority: Priority;
  status: Status;
  created_at: string;
  first_answered_at: string | null;
  solved_at: string | null;
  contact: { id: number; name: string };
  organization: { id: number; name: string };
  assignee: { id: number; name: string } | null;
  sla: Sla;
  satisfaction: Satisfaction | null;
}

export interface Satisfaction {
  rating: number;
  comment: string;
  rated_at: string;
}

export interface SatisfactionPageData {
  number: number;
  subject: string;
  status: Status;
  organization: { id: number; name: string };
  contact: { id: number; name: string };
  solved_at: string | null;
  satisfaction: Satisfaction | null;
}

export interface Meta {
  statuses: Status[];
  priorities: Priority[];
  team: { id: number; name: string }[];
  organizations: { id: number; name: string; industry: string }[];
  contacts: { id: number; name: string; organization_id: number; job_title: string }[];
}

export type SortKey =
  | "number" | "subject" | "organization" | "contact" | "priority" | "status" | "assignee" | "created" | "rating";

export interface TicketQuery {
  q: string;
  status: string;
  priority: string;
  organizationId: string;
  assignee: string;
  breached: boolean;
  sort: SortKey;
  direction: "asc" | "desc";
  page: number;
}

export interface ArticleSummary {
  id: number;
  title: string;
  category: string;
  excerpt: string;
  updated_at: string;
}

export interface ArticleTicket {
  number: number;
  subject: string;
  status: Status;
  priority: Priority;
  organization: string;
}

export interface Article {
  id: number;
  title: string;
  category: string;
  body: string;
  created_at: string;
  updated_at: string;
  tickets: ArticleTicket[];
}

export interface ArticleInput {
  title: string;
  category: string;
  body: string;
}

export type MessageKind = "customer" | "reply" | "note" | "change";

export interface TicketMessage {
  id: number;
  kind: MessageKind;
  body: string;
  created_at: string;
  author: { id: number; name: string } | null;
}

export interface TicketDetail extends Ticket {
  messages: TicketMessage[];
}

export interface TicketChanges {
  status?: Status;
  priority?: Priority;
  assignee_id?: number | null;
}

export interface Dashboard {
  totals: { tickets: number; open: number; solved: number };
  volume_by_week: { week: string; created: number; solved: number }[];
  response_times: {
    priority: Priority;
    first_reply_hours: number | null;
    solve_hours: number | null;
    first_reply_target: number;
    solve_target: number;
  }[];
  sla_breaches: { priority: Priority; tickets: number; first_reply: number; solve: number }[];
  satisfaction_by_week: { week: string; average: number; ratings: number }[];
}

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
}

export interface Meta {
  statuses: Status[];
  priorities: Priority[];
  team: { id: number; name: string }[];
  organizations: { id: number; name: string; industry: string }[];
  contacts: { id: number; name: string; organization_id: number; job_title: string }[];
}

export type SortKey =
  | "number" | "subject" | "organization" | "contact" | "priority" | "status" | "assignee" | "created";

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

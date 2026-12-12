import { slug } from "./format";

export function StatusPill({ status }: { status: string }) {
  return <span className={`pill status-${slug(status)}`}>{status}</span>;
}

export function PriorityPill({ priority }: { priority: string }) {
  return <span className={`pill priority-${slug(priority)}`}>{priority}</span>;
}

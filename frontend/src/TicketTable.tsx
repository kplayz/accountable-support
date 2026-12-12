import { Link } from "react-router-dom";
import { satisfactionPath, timeAgo, ticketNumber } from "./format";
import Stars from "./Stars";
import { SlaSummary } from "./Sla";
import { PriorityPill, StatusPill } from "./Pills";
import type { SortKey, Ticket } from "./types";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "number", label: "No." },
  { key: "subject", label: "Subject" },
  { key: "organization", label: "Customer" },
  { key: "priority", label: "Priority" },
  { key: "status", label: "Status" },
  { key: "assignee", label: "Assignee" },
  { key: "created", label: "Created" },
  { key: "rating", label: "Rating" },
];

interface Props {
  tickets: Ticket[];
  sort: SortKey;
  direction: "asc" | "desc";
  onSort: (key: SortKey) => void;
}

export default function TicketTable({ tickets, sort, direction, onSort }: Props) {
  return (
    <table className="tickets">
      <thead>
        <tr>
          {COLUMNS.map((c) => {
            const active = sort === c.key;
            return (
              <th
                key={c.key}
                aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}
              >
                <button type="button" className="sort-button" onClick={() => onSort(c.key)}>
                  {c.label}
                  <span className="sort-arrow" aria-hidden="true">
                    {active ? (direction === "asc" ? "▲" : "▼") : ""}
                  </span>
                </button>
              </th>
            );
          })}
          <th><span className="sort-button static">SLA</span></th>
        </tr>
      </thead>
      <tbody>
        {tickets.map((t) => (
          <tr key={t.number}>
            <td className="mono">{ticketNumber(t.number)}</td>
            <td className="subject"><Link to={`/tickets/${t.number}`}>{t.subject}</Link></td>
            <td>
              <div>{t.organization.name}</div>
              <div className="muted">{t.contact.name}</div>
            </td>
            <td><PriorityPill priority={t.priority} /></td>
            <td><StatusPill status={t.status} /></td>
            <td>{t.assignee ? t.assignee.name : <span className="muted">Unassigned</span>}</td>
            <td><SlaSummary sla={t.sla} /></td>
            <td className="muted" title={new Date(t.created_at).toLocaleString("en-GB")}>
              {timeAgo(t.created_at)}
            </td>
            <td>
              {t.satisfaction ? (
                <div title={t.satisfaction.comment || undefined}>
                  <Stars rating={t.satisfaction.rating} />
                  {t.satisfaction.comment && <div className="muted rating-comment">{t.satisfaction.comment}</div>}
                </div>
              ) : t.status === "Solved" ? (
                <Link className="satisfaction-link" to={satisfactionPath(t.number)}>
                  Satisfaction page
                </Link>
              ) : (
                <span className="muted">-</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

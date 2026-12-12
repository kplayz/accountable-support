import { useState } from "react";
import { changeTicket } from "./api";
import type { Meta, TicketChanges, TicketDetail } from "./types";

interface Props {
  ticket: TicketDetail;
  meta: Meta;
  onUpdated: (ticket: TicketDetail) => void;
}

/** Status, priority and assignee. Each change is saved straight away and logged on the ticket. */
export default function TicketControls({ ticket, meta, onUpdated }: Props) {
  const [error, setError] = useState("");

  async function save(changes: TicketChanges) {
    setError("");
    try {
      onUpdated(await changeTicket(ticket.number, changes));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="controls">
      <label>
        Status
        <select value={ticket.status} onChange={(e) => save({ status: e.target.value as TicketDetail["status"] })}>
          {meta.statuses.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label>
        Priority
        <select value={ticket.priority} onChange={(e) => save({ priority: e.target.value as TicketDetail["priority"] })}>
          {meta.priorities.map((p) => <option key={p}>{p}</option>)}
        </select>
      </label>
      <label>
        Assignee
        <select
          value={ticket.assignee?.id ?? ""}
          onChange={(e) => save({ assignee_id: e.target.value ? Number(e.target.value) : null })}
        >
          <option value="">Unassigned</option>
          {meta.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

import { useState, type FormEvent } from "react";
import { addMessage } from "./api";
import type { MessageKind, TicketDetail } from "./types";

const TABS: { kind: MessageKind; label: string; button: string; hint: string }[] = [
  { kind: "reply", label: "Reply", button: "Send reply", hint: "Goes to the customer." },
  { kind: "note", label: "Internal note", button: "Add note", hint: "Only the team sees this." },
  { kind: "customer", label: "Customer answer", button: "Record answer", hint: "Records what the customer said back." },
];

interface Props {
  ticket: TicketDetail;
  onUpdated: (ticket: TicketDetail) => void;
}

export default function Composer({ ticket, onUpdated }: Props) {
  const [kind, setKind] = useState<MessageKind>("reply");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const tab = TABS.find((t) => t.kind === kind)!;
  const needsAssignee = kind !== "customer" && !ticket.assignee;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return setError("Write a message first.");
    setSaving(true);
    setError("");
    try {
      onUpdated(await addMessage(ticket.number, kind, body.trim()));
      setBody("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={`composer ${kind}`} onSubmit={submit}>
      <div className="tabs" role="tablist" aria-label="Message type">
        {TABS.map((t) => (
          <button
            key={t.kind} type="button" role="tab" aria-selected={t.kind === kind}
            className={t.kind === kind ? "tab active" : "tab"}
            onClick={() => { setKind(t.kind); setError(""); }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <textarea
        aria-label="Message" rows={5} value={body} onChange={(e) => setBody(e.target.value)}
        placeholder={tab.hint}
      />
      <div className="composer-foot">
        <span className="muted">
          {needsAssignee ? "Assign the ticket to someone first. Replies and notes are written as the assignee."
            : kind === "customer" ? tab.hint : `${tab.hint} Written as ${ticket.assignee?.name}.`}
        </span>
        <button type="submit" className="btn primary" disabled={saving || needsAssignee}>{tab.button}</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

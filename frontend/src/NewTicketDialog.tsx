import { useMemo, useState, type FormEvent } from "react";
import { addTicket } from "./api";
import type { Meta, Ticket } from "./types";

interface Props {
  meta: Meta;
  onClose: () => void;
  onAdded: (ticket: Ticket) => void;
}

export default function NewTicketDialog({ meta, onClose, onAdded }: Props) {
  const [organizationId, setOrganizationId] = useState("");
  const [contactId, setContactId] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState("Normal");
  const [assignee, setAssignee] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const contacts = useMemo(
    () => meta.contacts.filter((c) => String(c.organization_id) === organizationId),
    [meta, organizationId],
  );

  function pickOrganization(id: string) {
    setOrganizationId(id);
    const first = meta.contacts.find((c) => String(c.organization_id) === id);
    setContactId(first ? String(first.id) : "");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!subject.trim()) return setError("Add a subject.");
    if (!contactId) return setError("Choose the customer who raised it.");
    setSaving(true);
    setError("");
    try {
      const ticket = await addTicket({
        subject: subject.trim(),
        contact_id: Number(contactId),
        priority,
        assignee_id: assignee ? Number(assignee) : null,
        message,
      });
      onAdded(ticket);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the ticket.");
      setSaving(false);
    }
  }

  return (
    <div className="overlay" role="presentation">
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="new-title" onSubmit={submit}>
        <h2 id="new-title">Add ticket</h2>
        <label>
          Organization
          <select aria-label="Organization" value={organizationId} onChange={(e) => pickOrganization(e.target.value)}>
            <option value="">Choose an organization</option>
            {meta.organizations.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </label>
        <label>
          Contact
          <select aria-label="Contact" value={contactId} onChange={(e) => setContactId(e.target.value)} disabled={!organizationId}>
            <option value="">{organizationId ? "Choose a contact" : "Choose an organization first"}</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>{c.name}, {c.job_title}</option>
            ))}
          </select>
        </label>
        <label>
          Subject
          <input aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} />
        </label>
        <label>
          What the customer said
          <textarea aria-label="What the customer said" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
        </label>
        <div className="row">
          <label>
            Priority
            <select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
              {meta.priorities.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          <label>
            Assignee
            <select aria-label="Assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">Nobody yet</option>
              {meta.team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving}>Add ticket</button>
        </div>
      </form>
    </div>
  );
}

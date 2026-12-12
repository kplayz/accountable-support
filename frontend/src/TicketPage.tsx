import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Composer from "./Composer";
import Conversation from "./Conversation";
import TicketControls from "./TicketControls";
import { getMeta, getTicket } from "./api";
import { satisfactionPath, ticketNumber } from "./format";
import Stars from "./Stars";
import TicketArticles from "./TicketArticles";
import { SlaClockLine } from "./Sla";
import { PriorityPill, StatusPill } from "./Pills";
import type { Meta, TicketDetail } from "./types";

/**
 * The ticket page. The main column holds the conversation and the composer; the side column holds
 * panels about the ticket. Later features (SLA, linked articles, satisfaction) add a panel to
 * the side column, or a section to the main column, below.
 */
export default function TicketPage() {
  const number = Number(useParams().number);
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getMeta().then(setMeta).catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    setTicket(null);
    setError("");
    getTicket(number).then(setTicket).catch((e: Error) => setError(e.message));
  }, [number]);

  if (error) {
    return (
      <>
        <p><Link to="/tickets">Back to tickets</Link></p>
        <p className="error" role="alert">{error}</p>
      </>
    );
  }
  if (!ticket || !meta) return <p className="muted">Loading</p>;

  return (
    <>
      <p className="back"><Link to="/tickets">Back to tickets</Link></p>
      <header className="page-header">
        <div>
          <h1>{ticket.subject}</h1>
          <p className="muted">
            <span className="mono">{ticketNumber(ticket.number)}</span> · {ticket.contact.name}, {ticket.organization.name}
          </p>
        </div>
        <div className="header-pills">
          <PriorityPill priority={ticket.priority} />
          <StatusPill status={ticket.status} />
        </div>
      </header>

      <div className="ticket-layout">
        <div className="ticket-main">
          {/* Main column sections: add new ones here, above the conversation if they need to stand out. */}
          <section className="panel">
            <Conversation messages={ticket.messages} customerName={ticket.contact.name} />
          </section>
          <section className="panel">
            <Composer ticket={ticket} onUpdated={setTicket} />
          </section>
        </div>
        <aside className="ticket-side">
          <section className="panel" aria-label="Ticket details">
            <h2>Details</h2>
            <TicketControls ticket={ticket} meta={meta} onUpdated={setTicket} />
          </section>
          <section className="panel" aria-label="Targets">
            <h2>Targets</h2>
            <SlaClockLine label="First reply" clock={ticket.sla.first_reply} />
            <SlaClockLine label="Solve" clock={ticket.sla.solve} />
          </section>
          {ticket.status === "Solved" && (
            <section className="panel" aria-label="Satisfaction">
              <h2>Satisfaction</h2>
              {ticket.satisfaction ? (
                <>
                  <Stars rating={ticket.satisfaction.rating} />
                  {ticket.satisfaction.comment && <p>{ticket.satisfaction.comment}</p>}
                </>
              ) : (
                <p className="muted">
                  Not rated yet. <Link to={satisfactionPath(ticket.number)}>Open the customer's rating page</Link>
                </p>
              )}
            </section>
          )}
          <section className="panel" aria-label="Customer">
            <h2>Customer</h2>
            <p>{ticket.contact.name}</p>
            <p className="muted">{ticket.organization.name}</p>
          </section>
          <section className="panel" aria-label="Dates">
            <h2>Dates</h2>
            <dl className="facts">
              <dt>Created</dt><dd>{fmt(ticket.created_at)}</dd>
              <dt>First answered</dt><dd>{fmt(ticket.first_answered_at)}</dd>
              <dt>Solved</dt><dd>{fmt(ticket.solved_at)}</dd>
            </dl>
          </section>
          <TicketArticles ticketNumber={ticket.number} />
          {/* Side column panels: add new ones here. */}
        </aside>
      </div>
    </>
  );
}

function fmt(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Not yet";
}

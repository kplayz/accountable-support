import { timeAgo } from "./format";
import type { TicketMessage } from "./types";

const LABELS: Record<string, string> = {
  customer: "Customer",
  reply: "Reply",
  note: "Internal note",
  change: "Change",
};

export default function Conversation({ messages, customerName }: { messages: TicketMessage[]; customerName: string }) {
  return (
    <ol className="conversation" aria-label="Conversation">
      {messages.map((m) => {
        const when = (
          <time dateTime={m.created_at} title={new Date(m.created_at).toLocaleString("en-GB")}>
            {timeAgo(m.created_at)}
          </time>
        );
        if (m.kind === "change") {
          return (
            <li key={m.id} className="entry change">
              <span>{m.body}{m.author ? ` by ${m.author.name}` : ""}</span> {when}
            </li>
          );
        }
        const who = m.kind === "customer" ? customerName : (m.author?.name ?? "Team");
        return (
          <li key={m.id} className={`entry message ${m.kind}`}>
            <div className="entry-head">
              <span className="entry-kind">{LABELS[m.kind]}</span>
              <strong>{who}</strong>
              {when}
            </div>
            <p className="entry-body">{m.body}</p>
          </li>
        );
      })}
    </ol>
  );
}

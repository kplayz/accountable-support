import { duration } from "./format";
import type { Sla, SlaClock } from "./types";

/** Text for one clock, such as "2 h 10 min left" or "Breached by 3 h". */
export function clockText(clock: SlaClock): string {
  if (clock.stopped) {
    return clock.state === "breached"
      ? `Missed by ${duration(clock.seconds_left)}`
      : "Met";
  }
  return clock.seconds_left < 0
    ? `Breached by ${duration(clock.seconds_left)}`
    : `${duration(clock.seconds_left)} left`;
}

/** One target and its time left. Reusable on the ticket page. */
export function SlaClockLine({ label, clock }: { label: string; clock: SlaClock }) {
  return (
    <div className={`sla-line sla-${clock.state}`}>
      <span className="sla-label">{label}</span>
      <span className="sla-text">{clockText(clock)}</span>
    </div>
  );
}

/** Both targets for a ticket, with a flag when one is near or past. */
export function SlaSummary({ sla }: { sla: Sla }) {
  return (
    <div className="sla">
      {sla.state !== "ok" && (
        <span className={`pill sla-flag sla-flag-${sla.state}`}>
          {sla.state === "breached" ? "Breached" : "Near target"}
        </span>
      )}
      <SlaClockLine label="Reply" clock={sla.first_reply} />
      <SlaClockLine label="Solve" clock={sla.solve} />
    </div>
  );
}

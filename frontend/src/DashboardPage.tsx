import { useEffect, useState, type ReactNode } from "react";
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { getDashboard } from "./api";
import { formatHours, shortDate } from "./format";
import type { Dashboard } from "./types";

const GREEN = "#06d6a0";
const MARIGOLD = "#ffc145";
const CORAL = "#f78c6b";
const CERULEAN = "#118ab2";
const RASPBERRY = "#ef476f";
const AXIS = { fontSize: 12, fill: "#5b7783" };

function Card({ title, note, children, wide }: { title: string; note?: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={wide ? "panel chart-card wide" : "panel chart-card"} aria-label={title}>
      <h2>{title}</h2>
      {note && <p className="muted">{note}</p>}
      <div className="chart-body">{children}</div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel stat">
      <div className="muted">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  );
}

export function VolumeChart({ data }: { data: Dashboard["volume_by_week"] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="#e3eaec" vertical={false} />
        <XAxis dataKey="week" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip labelFormatter={(l) => `Week of ${shortDate(String(l))}`} />
        <Legend />
        <Line type="monotone" dataKey="created" name="Created" stroke={CERULEAN} strokeWidth={3} dot={false} />
        <Line type="monotone" dataKey="solved" name="Solved" stroke={GREEN} strokeWidth={3} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function ResponseChart({ data }: { data: Dashboard["response_times"] }) {
  const rows = data.map((r) => ({ priority: r.priority, first: r.first_reply_hours, solve: r.solve_hours }));
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={rows} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
        <CartesianGrid stroke="#e3eaec" vertical={false} />
        <XAxis dataKey="priority" tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} unit=" h" />
        <Tooltip formatter={(v) => formatHours(typeof v === "number" ? v : null)} />
        <Legend />
        <Bar dataKey="first" name="First reply" fill={MARIGOLD} radius={[6, 6, 0, 0]} />
        <Bar dataKey="solve" name="Solved" fill={CORAL} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function BreachChart({ data }: { data: Dashboard["sla_breaches"] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="#e3eaec" vertical={false} />
        <XAxis dataKey="priority" tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip />
        <Legend />
        <Bar dataKey="first_reply" name="Late first reply" fill={RASPBERRY} radius={[6, 6, 0, 0]} />
        <Bar dataKey="solve" name="Late solve" fill={CERULEAN} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SatisfactionChart({ data }: { data: Dashboard["satisfaction_by_week"] }) {
  if (data.length === 0) {
    return <p className="muted empty">No ratings yet. They appear here once customers rate solved tickets.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="#e3eaec" vertical={false} />
        <XAxis dataKey="week" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis domain={[1, 5]} tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip labelFormatter={(l) => `Week of ${shortDate(String(l))}`} />
        <Line type="monotone" dataKey="average" name="Average rating" stroke={GREEN} strokeWidth={3} dot />
      </LineChart>
    </ResponsiveContainer>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDashboard().then(setData).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">How support is going, from the tickets in the database.</p>
        </div>
      </header>
      {error && <p role="alert" className="error">{error}</p>}
      {!data && !error && <p className="muted">Loading…</p>}
      {data && (
        <>
          <div className="stats">
            <Stat label="All tickets" value={data.totals.tickets} />
            <Stat label="Not solved yet" value={data.totals.open} />
            <Stat label="Solved" value={data.totals.solved} />
          </div>
          <div className="chart-grid">
            <Card title="Ticket volume by week" note="Tickets created and solved each week." wide>
              <VolumeChart data={data.volume_by_week} />
            </Card>
            <Card title="Median response times" note="Hours from creation, by priority.">
              <ResponseChart data={data.response_times} />
            </Card>
            <Card title="SLA breaches" note="Tickets past a target, by priority.">
              <BreachChart data={data.sla_breaches} />
            </Card>
            <Card title="Satisfaction over time" note="Average rating from 1 to 5, by week the rating was given.">
              <SatisfactionChart data={data.satisfaction_by_week} />
            </Card>
          </div>
        </>
      )}
    </>
  );
}

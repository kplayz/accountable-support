import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DashboardPage, { SatisfactionChart } from "./DashboardPage";
import type { Dashboard } from "./types";

// Recharts needs a measured container, which jsdom does not provide.
vi.mock("recharts", async (orig) => {
  const mod = await orig<typeof import("recharts")>();
  return { ...mod, ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div> };
});

const data: Dashboard = {
  totals: { tickets: 12, open: 5, solved: 7 },
  volume_by_week: [{ week: "2030-05-06", created: 4, solved: 3 }],
  response_times: [{ priority: "Low", first_reply_hours: 5, solve_hours: 30, first_reply_target: 24, solve_target: 168 }],
  sla_breaches: [{ priority: "Low", tickets: 3, first_reply: 1, solve: 0 }],
  satisfaction_by_week: [],
};

afterEach(() => vi.restoreAllMocks());

it("shows the totals and a card for each chart", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(data)));
  render(<MemoryRouter><DashboardPage /></MemoryRouter>);
  expect(await screen.findByText("All tickets")).toBeInTheDocument();
  expect(screen.getByText("12")).toBeInTheDocument();
  for (const name of ["Ticket volume by week", "Median response times", "SLA breaches", "Satisfaction over time"]) {
    expect(screen.getByRole("region", { name })).toBeInTheDocument();
  }
});

it("says so when there are no ratings", () => {
  render(<SatisfactionChart data={[]} />);
  expect(screen.getByText(/No ratings yet/)).toBeInTheDocument();
});

it("shows an error when the dashboard cannot load", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 500 }));
  render(<MemoryRouter><DashboardPage /></MemoryRouter>);
  expect(await screen.findByRole("alert")).toHaveTextContent("Request failed (500)");
});

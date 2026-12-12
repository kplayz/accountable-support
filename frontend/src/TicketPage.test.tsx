import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import TicketPage from "./TicketPage";
import type { Meta, TicketDetail } from "./types";

const meta: Meta = {
  statuses: ["New", "Open", "Waiting on customer", "Solved"],
  priorities: ["Low", "Normal", "High", "Urgent"],
  team: [{ id: 1, name: "Maya Brooks" }],
  organizations: [], contacts: [],
};

const base: TicketDetail = {
  number: 1010, subject: "Wi-Fi drops", priority: "High", status: "Open",
  created_at: "2026-06-01T10:00:00Z", first_answered_at: null, solved_at: null,
  contact: { id: 1, name: "Sam Carter" }, organization: { id: 1, name: "Harbor & Pine" },
  assignee: { id: 1, name: "Maya Brooks" },
  satisfaction: null,
  sla: {
    first_reply: { target_hours: 4, due_at: "2026-06-01T14:00:00Z", state: "ok", stopped: false, seconds_left: 3600 },
    solve: { target_hours: 24, due_at: "2026-06-02T10:00:00Z", state: "ok", stopped: false, seconds_left: 80000 },
    state: "ok",
  },
  messages: [
    { id: 1, kind: "customer", body: "It keeps dropping", created_at: "2026-06-01T10:00:00Z", author: null },
    { id: 2, kind: "note", body: "Looks like the router", created_at: "2026-06-01T11:00:00Z", author: { id: 1, name: "Maya Brooks" } },
    { id: 3, kind: "change", body: "Status changed from New to Open", created_at: "2026-06-01T11:01:00Z", author: { id: 1, name: "Maya Brooks" } },
  ],
};

function mockFetch(ticket: TicketDetail) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/articles")) return new Response(JSON.stringify({ articles: [] }), { status: 200 });
    calls.push({ url, init });
    const body = url === "/api/meta" ? meta : init?.method === "POST"
      ? { ...ticket, messages: [...ticket.messages, { id: 9, kind: "reply", body: "Try a restart", created_at: "2026-06-01T12:00:00Z", author: { id: 1, name: "Maya Brooks" } }] }
      : ticket;
    return new Response(JSON.stringify(body), { status: 200 });
  }));
  return calls;
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/tickets/1010"]}>
      <Routes><Route path="/tickets/:number" element={<TicketPage />} /></Routes>
    </MemoryRouter>,
  );
}

afterEach(() => vi.unstubAllGlobals());

it("shows the conversation with notes and changes", async () => {
  mockFetch(base);
  renderPage();
  expect(await screen.findByText("It keeps dropping")).toBeInTheDocument();
  const list = screen.getByRole("list", { name: "Conversation" });
  expect(within(list).getByText("Internal note")).toBeInTheDocument();
  expect(screen.getByText(/Status changed from New to Open/)).toBeInTheDocument();
});

it("sends a reply and shows it", async () => {
  const calls = mockFetch(base);
  renderPage();
  await screen.findByText("It keeps dropping");
  await userEvent.type(screen.getByLabelText("Message"), "Try a restart");
  await userEvent.click(screen.getByRole("button", { name: "Send reply" }));
  expect(await screen.findByText("Try a restart", { selector: "p" })).toBeInTheDocument();
  const post = calls.find((c) => c.init?.method === "POST")!;
  expect(JSON.parse(post.init!.body as string)).toEqual({ kind: "reply", body: "Try a restart" });
});

it("asks for an assignee before a reply can be sent", async () => {
  mockFetch({ ...base, assignee: null });
  renderPage();
  await screen.findByText("It keeps dropping");
  expect(screen.getByRole("button", { name: "Send reply" })).toBeDisabled();
  await userEvent.click(screen.getByRole("tab", { name: "Customer answer" }));
  expect(screen.getByRole("button", { name: "Record answer" })).toBeEnabled();
});

it("saves a status change", async () => {
  const calls = mockFetch(base);
  renderPage();
  await screen.findByText("It keeps dropping");
  await userEvent.selectOptions(screen.getByLabelText("Status"), "Solved");
  const patch = calls.find((c) => c.init?.method === "PATCH")!;
  expect(JSON.parse(patch.init!.body as string)).toEqual({ status: "Solved" });
});

it("shows the rating page link on a solved, unrated ticket", async () => {
  mockFetch({ ...base, status: "Solved" });
  renderPage();
  const link = await screen.findByRole("link", { name: /rating page/ });
  expect(link).toHaveAttribute("href", "/satisfaction/1010");
});

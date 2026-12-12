import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import ArticlesPage from "./ArticlesPage";
import TicketArticles from "./TicketArticles";
import { articleParams } from "./api";

const summary = (id: number, title: string) => ({
  id, title, category: "Printing", excerpt: "Fix it.", updated_at: "2026-06-01T10:00:00Z",
});

function mockFetch(handler: (url: string, init?: RequestInit) => unknown) {
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => ({ ok: true, json: async () => handler(url, init) })));
}

afterEach(() => vi.unstubAllGlobals());

it("only sends the search and category that are set", () => {
  expect(articleParams("  wifi ", "").toString()).toBe("q=wifi");
  expect(articleParams("", "Email").toString()).toBe("category=Email");
  expect(articleParams("", "").toString()).toBe("");
});

it("lists articles with their category", async () => {
  mockFetch(() => ({ articles: [summary(1, "Fixing a printer")], categories: ["Printing"] }));
  render(<MemoryRouter><ArticlesPage /></MemoryRouter>);
  expect(await screen.findByRole("link", { name: /Fixing a printer/ })).toHaveAttribute("href", "/articles/1");
  expect(screen.getByText("1 article")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "New article" })).toBeInTheDocument();
});

it("shows a message when nothing matches", async () => {
  mockFetch(() => ({ articles: [], categories: [] }));
  render(<MemoryRouter><ArticlesPage /></MemoryRouter>);
  expect(await screen.findByText(/No articles match/)).toBeInTheDocument();
});

it("links and unlinks articles on a ticket", async () => {
  let linked = [summary(1, "Fixing a printer")];
  const calls: string[] = [];
  mockFetch((url, init) => {
    calls.push(`${init?.method ?? "GET"} ${url}`);
    if (url.startsWith("/api/articles")) return { articles: [summary(1, "Fixing a printer"), summary(2, "Wi-Fi keeps dropping")], categories: [] };
    if (init?.method === "POST") linked = [...linked, summary(2, "Wi-Fi keeps dropping")];
    if (init?.method === "DELETE") linked = linked.filter((a) => a.id !== 1);
    return { articles: linked };
  });
  render(<MemoryRouter><TicketArticles ticketNumber={1010} /></MemoryRouter>);
  expect(await screen.findByRole("link", { name: "Fixing a printer" })).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Link an article" }));
  // Already linked articles are not offered again.
  await userEvent.click(await screen.findByRole("button", { name: "Link Wi-Fi keeps dropping" }));
  expect(await screen.findByRole("link", { name: "Wi-Fi keeps dropping" })).toBeInTheDocument();
  expect(calls).toContain("POST /api/tickets/1010/articles");

  await userEvent.click(screen.getByRole("button", { name: "Unlink Fixing a printer" }));
  expect(screen.queryByRole("link", { name: "Fixing a printer" })).not.toBeInTheDocument();
  expect(calls).toContain("DELETE /api/tickets/1010/articles/1");
});

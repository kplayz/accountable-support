import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import TicketTable from "./TicketTable";
import type { Ticket } from "./types";

const ticket: Ticket = {
  number: 1010, subject: "Wi-Fi drops every afternoon", priority: "Urgent", status: "Open",
  created_at: "2026-06-01T10:00:00Z", first_answered_at: null, solved_at: null,
  sla: { first_reply: { target_hours: 1, due_at: "2026-06-01T11:00:00Z", state: "ok", stopped: false, seconds_left: 1800 }, solve: { target_hours: 4, due_at: "2026-06-01T14:00:00Z", state: "ok", stopped: false, seconds_left: 9000 }, state: "ok" },
  contact: { id: 1, name: "Sam Carter" }, organization: { id: 1, name: "Harbor & Pine" }, assignee: null,
};

it("shows ticket details and marks unassigned tickets", () => {
  render(<MemoryRouter><TicketTable tickets={[ticket]} sort="created" direction="desc" onSort={() => {}} /></MemoryRouter>);
  expect(screen.getByText("#1010")).toBeInTheDocument();
  expect(screen.getByText("Harbor & Pine")).toBeInTheDocument();
  expect(screen.getByText("Unassigned")).toBeInTheDocument();
  expect(screen.getByText("Urgent")).toBeInTheDocument();
});

it("links each subject to its ticket", () => {
  render(<MemoryRouter><TicketTable tickets={[ticket]} sort="created" direction="desc" onSort={() => {}} /></MemoryRouter>);
  expect(screen.getByRole("link", { name: "Wi-Fi drops every afternoon" })).toHaveAttribute("href", "/tickets/1010");
});

it("reports the sort column and its direction", async () => {
  const onSort = vi.fn();
  render(<MemoryRouter><TicketTable tickets={[ticket]} sort="created" direction="desc" onSort={onSort} /></MemoryRouter>);
  expect(screen.getByRole("columnheader", { name: /Created/ })).toHaveAttribute("aria-sort", "descending");
  await userEvent.click(screen.getByRole("button", { name: /Priority/ }));
  expect(onSort).toHaveBeenCalledWith("priority");
});

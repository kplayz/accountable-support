import { ticketParams } from "./api";
import type { TicketQuery } from "./types";

const base: TicketQuery = {
  q: "", status: "", priority: "", organizationId: "", assignee: "", breached: false,
  sort: "created", direction: "desc", page: 0,
};

describe("ticketParams", () => {
  it("sends only the filters that are set", () => {
    const p = ticketParams({ ...base, q: " dental ", status: "Open", assignee: "none", page: 2 });
    expect(p.get("q")).toBe("dental");
    expect(p.get("status")).toBe("Open");
    expect(p.get("assignee")).toBe("none");
    expect(p.has("priority")).toBe(false);
    expect(p.get("offset")).toBe("100");
    expect(p.get("sort")).toBe("created");
  });

  it("sends breached only when it is on", () => {
    expect(ticketParams(base).has("breached")).toBe(false);
    expect(ticketParams({ ...base, breached: true }).get("breached")).toBe("true");
  });
});

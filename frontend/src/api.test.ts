import { ticketParams } from "./api";
import type { TicketQuery } from "./types";

const base: TicketQuery = {
  q: "", status: "", priority: "", organizationId: "", assignee: "",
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
});

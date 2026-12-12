import { slug, ticketNumber, timeAgo } from "./format";

const now = new Date("2026-06-10T12:00:00Z");

describe("timeAgo", () => {
  it("handles minutes, hours and days", () => {
    expect(timeAgo("2026-06-10T11:59:50Z", now)).toBe("Just now");
    expect(timeAgo("2026-06-10T11:30:00Z", now)).toBe("30 min ago");
    expect(timeAgo("2026-06-10T11:00:00Z", now)).toBe("1 hour ago");
    expect(timeAgo("2026-06-10T07:00:00Z", now)).toBe("5 hours ago");
    expect(timeAgo("2026-06-07T12:00:00Z", now)).toBe("3 days ago");
  });
  it("falls back to a date after two weeks", () => {
    expect(timeAgo("2026-05-01T12:00:00Z", now)).toBe("1 May 2026");
  });
});

it("formats numbers and slugs", () => {
  expect(ticketNumber(1042)).toBe("#1042");
  expect(slug("Waiting on customer")).toBe("waiting-on-customer");
});

import { formatHours, shortDate } from "./format";

it("formats hours as minutes, hours or days", () => {
  expect(formatHours(null)).toBe("No data");
  expect(formatHours(0.5)).toBe("30 min");
  expect(formatHours(6.25)).toBe("6.3 h");
  expect(formatHours(72)).toBe("3 days");
});

it("formats a week start", () => {
  expect(shortDate("2030-05-06")).toBe("6 May");
});

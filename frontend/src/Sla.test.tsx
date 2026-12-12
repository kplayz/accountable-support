import { render, screen } from "@testing-library/react";
import { SlaSummary, clockText } from "./Sla";
import { duration } from "./format";
import type { Sla, SlaClock } from "./types";

const clock = (over: Partial<SlaClock>): SlaClock => ({
  target_hours: 4, due_at: "2026-06-01T14:00:00Z", state: "ok", stopped: false, seconds_left: 7200, ...over,
});

it("formats durations", () => {
  expect(duration(30)).toBe("under 1 min");
  expect(duration(45 * 60)).toBe("45 min");
  expect(duration(3 * 3600 + 20 * 60)).toBe("3 h 20 min");
  expect(duration(-(26 * 3600))).toBe("1 day 2 h");
});

it("describes running, breached and finished clocks", () => {
  expect(clockText(clock({}))).toBe("2 h left");
  expect(clockText(clock({ state: "breached", seconds_left: -600 }))).toBe("Breached by 10 min");
  expect(clockText(clock({ state: "met", stopped: true }))).toBe("Met");
  expect(clockText(clock({ state: "breached", stopped: true, seconds_left: -3600 }))).toBe("Missed by 1 h");
});

it("flags a breached ticket and leaves a healthy one unflagged", () => {
  const breached: Sla = {
    first_reply: clock({ state: "breached", seconds_left: -600 }), solve: clock({}), state: "breached",
  };
  const { rerender } = render(<SlaSummary sla={breached} />);
  expect(screen.getByText("Breached")).toBeInTheDocument();
  rerender(<SlaSummary sla={{ first_reply: clock({}), solve: clock({}), state: "ok" }} />);
  expect(screen.queryByText("Breached")).not.toBeInTheDocument();
  expect(screen.queryByText("Near target")).not.toBeInTheDocument();
});

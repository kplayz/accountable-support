import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import SatisfactionPage from "./SatisfactionPage";
import type { SatisfactionPageData } from "./types";

const base: SatisfactionPageData = {
  number: 1020, subject: "Printer jammed", status: "Solved",
  organization: { id: 1, name: "Harbor & Pine" }, contact: { id: 1, name: "Sam Carter" },
  solved_at: "2026-06-01T10:00:00Z", satisfaction: null,
};

function show(data: SatisfactionPageData, post?: SatisfactionPageData) {
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
    new Response(JSON.stringify(init?.method === "POST" ? post : data), { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(
    <MemoryRouter initialEntries={["/satisfaction/1020"]}>
      <Routes>
        <Route path="/satisfaction/:number" element={<SatisfactionPage />} />
      </Routes>
    </MemoryRouter>,
  );
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

it("asks for a rating before sending", async () => {
  show(base);
  await userEvent.click(await screen.findByRole("button", { name: "Send rating" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Choose a rating");
});

it("sends the rating and comment, then thanks the customer", async () => {
  const fetchMock = show(base, {
    ...base, satisfaction: { rating: 5, comment: "Great help", rated_at: "2026-06-02T10:00:00Z" },
  });
  await userEvent.click(await screen.findByLabelText(/Excellent/));
  await userEvent.type(screen.getByLabelText(/Comment/), "Great help");
  await userEvent.click(screen.getByRole("button", { name: "Send rating" }));
  expect(await screen.findByText("Thank you for your feedback")).toBeInTheDocument();
  expect(screen.getByText("Great help")).toBeInTheDocument();
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST")!;
  expect(JSON.parse(post[1]!.body as string)).toEqual({ rating: 5, comment: "Great help" });
});

it("does not take a rating for a ticket that is not solved", async () => {
  show({ ...base, status: "Open" });
  expect(await screen.findByText("This ticket is not solved yet")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Send rating" })).toBeNull();
});

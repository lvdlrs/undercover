import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ClaimSummary } from "./api";
import { stubFetch } from "./fetch-stub";
import { Queue } from "./Queue";

const waiting: ClaimSummary = {
  claim_id: "CLM-1001",
  customer_name: "Maya Patel",
  claim_type: "trip_delay",
  summary: "Flight canceled",
  submitted_on: "2026-06-24",
  amount_claimed: 420,
  status: "waiting",
  decision: null,
  payout: null,
};
const approved: ClaimSummary = {
  ...waiting,
  claim_id: "CLM-1002",
  customer_name: "Tom Becker",
  claim_type: "baggage",
  summary: "Suitcase stolen",
  amount_claimed: 1500,
  status: "waiting_for_sign_off",
  decision: "approve",
  payout: 1250,
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("lists the claims with their status, decision and payout", async () => {
  stubFetch({ "/api/claims": [waiting, approved] });
  render(<Queue />);
  expect(await screen.findByText("Flight canceled")).toBeDefined();
  const table = within(screen.getByRole("table"));
  expect(table.getByText("Waiting")).toBeDefined();
  expect(table.getByText("Waiting for sign-off")).toBeDefined();
  expect(table.getByText("Approved")).toBeDefined();
  expect(table.getByText("Maya Patel")).toBeDefined();
  expect(table.getByText("Tom Becker")).toBeDefined();
  expect(table.getAllByText("Jun 24, 2026")).toHaveLength(2);
  expect(screen.getByText("$1,250.00")).toBeDefined();
  expect(screen.getByText("$420.00")).toBeDefined();
  const link = screen.getByRole("link", { name: "CLM-1001" });
  expect(link.getAttribute("href")).toBe("#/claims/CLM-1001");
});

it("refreshes every 3 seconds", async () => {
  const routes: Record<string, unknown> = { "/api/claims": [waiting] };
  stubFetch(routes);
  render(<Queue />);
  const table = () => within(screen.getByRole("table"));
  expect((await screen.findByRole("table")).textContent).toContain("Waiting");
  routes["/api/claims"] = [{ ...waiting, status: "in_progress" }];
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(
    await within(await screen.findByRole("table")).findByText("In progress"),
  ).toBeDefined();
  expect(table().queryByText("Waiting")).toBeNull();
});

it("counts the claims in each status", async () => {
  const decided: ClaimSummary = {
    ...waiting,
    claim_id: "CLM-1003",
    status: "decided",
  };
  stubFetch({
    "/api/claims": [
      waiting,
      approved,
      decided,
      { ...decided, claim_id: "CLM-1004" },
    ],
  });
  render(<Queue />);
  const status = within(
    await screen.findByRole("region", { name: "Queue status" }),
  );
  const count = (label: string) =>
    status.getByText(label).parentElement?.querySelector(".count")?.textContent;
  expect(count("Waiting")).toBe("1");
  expect(count("In progress")).toBe("0");
  expect(count("Waiting for sign-off")).toBe("1");
  expect(count("Decided")).toBe("2");
});

function manyClaims(count: number): ClaimSummary[] {
  return Array.from({ length: count }, (_, i) => ({
    ...waiting,
    claim_id: `CLM-${String(2000 + i)}`,
  }));
}

const rows = () =>
  within(screen.getByRole("table")).getAllByRole("row").length - 1;

it("shows 10 claims a page and moves between pages", async () => {
  stubFetch({ "/api/claims": manyClaims(12) });
  render(<Queue />);
  expect(await screen.findByText("Showing 1-10 of 12")).toBeDefined();
  expect(rows()).toBe(10);
  expect(screen.getByText("Page 1 of 2")).toBeDefined();
  expect(screen.getByRole("button", { name: "Previous" })).toHaveProperty(
    "disabled",
    true,
  );
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("Showing 11-12 of 12")).toBeDefined();
  expect(rows()).toBe(2);
  expect(screen.getByRole("link", { name: "CLM-2011" })).toBeDefined();
  expect(screen.getByRole("button", { name: "Next" })).toHaveProperty(
    "disabled",
    true,
  );
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(await screen.findByText("Showing 1-10 of 12")).toBeDefined();
});

it("sets the rows per page, back to page 1, and counts every claim in the tiles", async () => {
  stubFetch({ "/api/claims": manyClaims(12) });
  render(<Queue />);
  await screen.findByText("Showing 1-10 of 12");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.change(screen.getByLabelText("Rows per page"), {
    target: { value: "5" },
  });
  expect(await screen.findByText("Showing 1-5 of 12")).toBeDefined();
  expect(rows()).toBe(5);
  expect(screen.getByText("Page 1 of 3")).toBeDefined();
  fireEvent.change(screen.getByLabelText("Rows per page"), {
    target: { value: "25" },
  });
  expect(await screen.findByText("Showing 1-12 of 12")).toBeDefined();
  expect(rows()).toBe(12);
  const tiles = within(screen.getByRole("region", { name: "Queue status" }));
  expect(tiles.getByText("12")).toBeDefined();
});

it("stays on the last page when the queue shrinks", async () => {
  const routes: Record<string, unknown> = { "/api/claims": manyClaims(12) };
  stubFetch(routes);
  render(<Queue />);
  await screen.findByText("Showing 1-10 of 12");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  routes["/api/claims"] = manyClaims(8);
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(await screen.findByText("Showing 1-8 of 8")).toBeDefined();
});

it("says when the backend is not responding", async () => {
  stubFetch({});
  render(<Queue />);
  expect(
    await screen.findByText("The backend is not responding."),
  ).toBeDefined();
});

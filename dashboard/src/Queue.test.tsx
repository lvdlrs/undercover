import { act, cleanup, render, screen, within } from "@testing-library/react";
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
  expect(count("Claims")).toBe("4");
  expect(count("Waiting")).toBe("1");
  expect(count("In progress")).toBe("0");
  expect(count("Waiting for sign-off")).toBe("1");
  expect(count("Decided")).toBe("2");
});

it("says when the backend is not responding", async () => {
  stubFetch({});
  render(<Queue />);
  expect(
    await screen.findByText("The backend is not responding."),
  ).toBeDefined();
});

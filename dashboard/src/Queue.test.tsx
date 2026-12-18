import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ClaimSummary } from "./api";
import { stubFetch } from "./fetch-stub";
import { Queue } from "./Queue";

const waiting: ClaimSummary = {
  claim_id: "CLM-1001",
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
  expect(screen.getByText("Waiting")).toBeDefined();
  expect(screen.getByText("Waiting for sign-off")).toBeDefined();
  expect(screen.getByText("Approved")).toBeDefined();
  expect(screen.getByText("$1,250.00")).toBeDefined();
  expect(screen.getByText("$420.00")).toBeDefined();
  const link = screen.getByRole("link", { name: "CLM-1001" });
  expect(link.getAttribute("href")).toBe("#/claims/CLM-1001");
});

it("refreshes every 3 seconds", async () => {
  const routes: Record<string, unknown> = { "/api/claims": [waiting] };
  stubFetch(routes);
  render(<Queue />);
  expect(await screen.findByText("Waiting")).toBeDefined();
  routes["/api/claims"] = [{ ...waiting, status: "in_progress" }];
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(await screen.findByText("In progress")).toBeDefined();
});

it("says when the backend is not responding", async () => {
  stubFetch({});
  render(<Queue />);
  expect(
    await screen.findByText("The backend is not responding."),
  ).toBeDefined();
});

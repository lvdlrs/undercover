import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Claim, Step } from "./api";
import { ClaimPage } from "./ClaimPage";
import { stubFetch } from "./fetch-stub";

const claim: Claim = {
  claim_id: "CLM-1001",
  policy_id: "POL-2001",
  customer_id: "CUS-3001",
  claim_type: "trip_delay",
  submitted_on: "2026-06-24",
  incident_date: "2026-06-18",
  incident_location: "Rome, Italy",
  summary: "Flight canceled",
  story: "My flight was canceled by Meridian Air.",
  items: [
    { description: "Airport hotel", category: "accommodation", amount: 245 },
    { description: "Taxis", category: "transport", amount: 80 },
  ],
  amount_claimed: 325,
  documents: [
    {
      name: "Hotel receipt",
      type: "receipt",
      content: "Paid $245.00 in full.",
    },
  ],
  status: "waiting",
  decision: null,
  payment: null,
  sign_off: null,
};
const decision = {
  decision: "approve",
  payout: 1250,
  reason: "The delay was covered.",
  policy_section: "3. Trip Delay",
  decided_at: "2026-06-25T10:00:00+00:00",
} as const;
const waitingForSignOff: Claim = {
  ...claim,
  status: "waiting_for_sign_off",
  decision,
};
const signedOff: Claim = {
  ...claim,
  status: "decided",
  decision,
  payment: { amount: 1250, paid_at: "2026-06-25T11:00:00+00:00" },
  sign_off: {
    handler_id: "HND-01",
    handler_name: "Dana Whitfield",
    signed_off_at: "2026-06-25T11:00:00+00:00",
  },
};
const handlers = [
  {
    handler_id: "HND-01",
    name: "Dana Whitfield",
    can_approve_over_limit: true,
  },
  {
    handler_id: "HND-02",
    name: "Marcus Oyelaran",
    can_approve_over_limit: true,
  },
];

function routesFor(shown: Claim, steps: Step[] = []): Record<string, unknown> {
  return {
    "/api/claims/CLM-1001": shown,
    "/api/claims/CLM-1001/steps": steps,
    "/api/policies/POL-2001": {
      policy_id: "POL-2001",
      plan: "premium",
      add_ons: ["electronics_plus"],
      purchased_on: "2026-04-22",
      trip: {
        destination: "Rome, Italy",
        departs_on: "2026-06-10",
        returns_on: "2026-06-18",
        trip_cost: 3100,
      },
      travelers: ["Maya Patel"],
    },
    "/api/customers/CUS-3001/claims": [
      {
        claim_id: "CLM-0412",
        filed_on: "2024-08-19",
        claim_type: "baggage_delay",
        summary: "Bag arrived 30 hours late",
        outcome: "approved",
        amount_paid: 140,
      },
    ],
    "/api/handlers": handlers,
  };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("shows the claim in full, with no decision yet", async () => {
  stubFetch(routesFor(claim));
  render(<ClaimPage claimId="CLM-1001" />);
  expect(
    await screen.findByText("My flight was canceled by Meridian Air."),
  ).toBeDefined();
  expect(screen.getByText("Airport hotel")).toBeDefined();
  expect(screen.getAllByText("$325.00")).toHaveLength(2);
  expect(screen.getByText("Paid $245.00 in full.")).toBeDefined();
  expect(await screen.findByText("Rome, Italy")).toBeDefined();
  expect(screen.getByText("Jun 10, 2026 to Jun 18, 2026")).toBeDefined();
  expect(screen.getByText("Electronics plus")).toBeDefined();
  expect(
    await screen.findByText("Bag arrived 30 hours late", { exact: false }),
  ).toBeDefined();
  expect(screen.getByText("No decision yet.")).toBeDefined();
  expect(screen.getByText("No steps yet.")).toBeDefined();
});

it("shows new steps within 2 seconds", async () => {
  const routes = routesFor({ ...claim, status: "in_progress" });
  stubFetch(routes);
  render(<ClaimPage claimId="CLM-1001" />);
  expect(await screen.findByText("No steps yet.")).toBeDefined();
  routes["/api/claims/CLM-1001/steps"] = [
    { text: "Reading claim CLM-1001", created_at: "2026-06-25T09:00:00+00:00" },
  ];
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(await screen.findByText(/Reading claim CLM-1001/)).toBeDefined();
});

it("lets a handler sign off a payout over the limit", async () => {
  const routes = routesFor(waitingForSignOff);
  routes["/api/claims/CLM-1001/sign-off"] = {};
  const fetchStub = stubFetch(routes);
  render(<ClaimPage claimId="CLM-1001" />);
  expect(await screen.findByText("Not paid yet.")).toBeDefined();
  expect(screen.getByText("$1,250.00")).toBeDefined();
  await screen.findByRole("option", { name: "Marcus Oyelaran" });
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "HND-02" },
  });
  routes["/api/claims/CLM-1001"] = signedOff;
  fireEvent.click(screen.getByRole("button", { name: "Sign off" }));
  expect(await screen.findByText(/^Dana Whitfield, /)).toBeDefined();
  expect(screen.getByText(/^Paid \$1,250\.00 on/)).toBeDefined();
  expect(screen.queryByRole("button", { name: "Sign off" })).toBeNull();
  const post = fetchStub.mock.calls.find(([path]) =>
    path.endsWith("/sign-off"),
  );
  expect(post?.[1]).toMatchObject({ method: "POST" });
  expect(JSON.parse(post?.[1]?.body as string)).toEqual({
    handler_id: "HND-02",
  });
});

it("says so when the sign-off does not go through", async () => {
  stubFetch(routesFor(waitingForSignOff));
  render(<ClaimPage claimId="CLM-1001" />);
  const button = await screen.findByRole("button", { name: "Sign off" });
  await screen.findByRole("option", { name: "Dana Whitfield" });
  fireEvent.click(button);
  expect(
    await screen.findByText("The sign-off did not go through."),
  ).toBeDefined();
});

it("shows a decline with its reason and no sign-off controls", async () => {
  const declined: Claim = {
    ...claim,
    status: "decided",
    decision: {
      ...decision,
      decision: "decline",
      payout: 0,
      reason: "Outside the trip.",
    },
  };
  stubFetch(routesFor(declined));
  render(<ClaimPage claimId="CLM-1001" />);
  expect(await screen.findByText("Outside the trip.")).toBeDefined();
  expect(screen.getByText("Declined")).toBeDefined();
  expect(screen.getByText("3. Trip Delay")).toBeDefined();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByText("Not paid yet.")).toBeNull();
});

it("says when the claim cannot be loaded", async () => {
  stubFetch({});
  render(<ClaimPage claimId="CLM-1001" />);
  expect(await screen.findByText("Could not load this claim.")).toBeDefined();
});

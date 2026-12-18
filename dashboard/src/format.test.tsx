import { expect, it } from "vitest";
import { claimType, money } from "./format";

it("formats money in US dollars", () => {
  expect(money(1250)).toBe("$1,250.00");
  expect(money(0)).toBe("$0.00");
});

it("makes a claim type readable", () => {
  expect(claimType("trip_delay")).toBe("Trip delay");
  expect(claimType("baggage")).toBe("Baggage");
});

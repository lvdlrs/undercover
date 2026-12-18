import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./App";
import { stubFetch } from "./fetch-stub";

beforeEach(() => {
  stubFetch({ "/api/claims": [], "/api/instructions": "The instructions." });
  window.location.hash = "";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("opens on the queue", async () => {
  render(<App />);
  expect(await screen.findByText("Claims queue")).toBeDefined();
  expect(
    screen.getByRole("link", { name: "Queue" }).getAttribute("aria-current"),
  ).toBe("page");
});

it("follows the route", async () => {
  render(<App />);
  act(() => {
    window.location.hash = "#/instructions";
  });
  expect(await screen.findByText("The instructions.")).toBeDefined();
  act(() => {
    window.location.hash = "#/nowhere";
  });
  expect(await screen.findByText("Page not found.")).toBeDefined();
});

it("opens a claim", async () => {
  render(<App />);
  act(() => {
    window.location.hash = "#/claims/CLM-1001";
  });
  expect(await screen.findByText("Could not load this claim.")).toBeDefined();
});

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { stubFetch } from "./fetch-stub";
import { Instructions } from "./Instructions";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows the instructions and nothing to edit them with", async () => {
  stubFetch({ "/api/instructions": "Decide each claim from the wording." });
  render(<Instructions />);
  expect(
    await screen.findByText("Decide each claim from the wording."),
  ).toBeDefined();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

it("says when the backend is not responding", async () => {
  stubFetch({});
  render(<Instructions />);
  expect(
    await screen.findByText("The backend is not responding."),
  ).toBeDefined();
});

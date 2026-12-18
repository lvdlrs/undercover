import { expect, type APIRequestContext, test } from "@playwright/test";

// No test calls a model: the agent's work is played back through the API.
test.describe.configure({ mode: "serial" });

async function post(request: APIRequestContext, path: string, data?: object) {
  const response = await request.post(`/api/claims/${path}`, { data });
  expect(response.ok()).toBe(true);
}

async function decide(
  request: APIRequestContext,
  claimId: string,
  decision: string,
  payout: number,
) {
  await post(request, `${claimId}/start`);
  await post(request, `${claimId}/steps`, {
    text: "Reading the policy wording",
  });
  await post(request, `${claimId}/decision`, {
    decision,
    payout,
    reason: `The agent chose to ${decision}.`,
    policy_section: "5. Baggage and Personal Effects",
  });
}

test("the queue lists every claim, all waiting", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Claims queue" }),
  ).toBeVisible();
  await page.getByLabel("Rows per page").selectOption("25");
  await expect(page.getByRole("row")).toHaveCount(26);
  await expect(
    page.getByRole("row").getByText("Waiting", { exact: true }),
  ).toHaveCount(25);
  await expect(page.getByLabel("Queue status")).toContainText("Waiting25");
});

test("the queue pages through the claims and the page size can change", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("row")).toHaveCount(11);
  await expect(page.getByText("Showing 1-10 of 25")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Showing 11-20 of 25")).toBeVisible();
  await expect(page.getByRole("link", { name: "CLM-1011" })).toBeVisible();
  await page.getByLabel("Rows per page").selectOption("5");
  await expect(page.getByText("Showing 1-5 of 25")).toBeVisible();
  await expect(page.getByText("Page 1 of 5")).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(6);
});

test("a decided claim shows its steps, decision and payment", async ({
  page,
  request,
}) => {
  await decide(request, "CLM-1001", "approve", 420);
  await post(request, "CLM-1001/payment", { amount: 420 });
  await page.goto("/#/claims/CLM-1001");
  await expect(page.getByText("Reading the policy wording")).toBeVisible();
  await expect(page.getByText("The agent chose to approve.")).toBeVisible();
  await expect(page.getByText(/^Paid \$420\.00 on/)).toBeVisible();
  await page.getByRole("link", { name: "Back to the queue" }).click();
  const row = page.getByRole("row", { name: /CLM-1001/ });
  await expect(row).toContainText("Decided");
  await expect(row).toContainText("Approved");
  await expect(row).toContainText("$420.00");
});

test("a payout over $1,000 waits for a handler's sign-off", async ({
  page,
  request,
}) => {
  await decide(request, "CLM-1002", "approve", 1250);
  const payment = await request.post("/api/claims/CLM-1002/payment", {
    data: { amount: 1250 },
  });
  expect(payment.status()).toBe(409);

  await page.goto("/#/claims/CLM-1002");
  await expect(page.getByText("Waiting for sign-off").first()).toBeVisible();
  await expect(page.getByText("Not paid yet.")).toBeVisible();
  await page.getByRole("combobox").selectOption({ label: "Dana Whitfield" });
  await page.getByRole("button", { name: "Sign off" }).click();
  await expect(page.getByText(/^Dana Whitfield, /)).toBeVisible();
  await expect(page.getByText(/^Paid \$1,250\.00 on/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign off" })).toHaveCount(0);
});

test("a declined claim has its reason and no sign-off", async ({
  page,
  request,
}) => {
  await decide(request, "CLM-1003", "decline", 0);
  await page.goto("/#/claims/CLM-1003");
  await expect(page.getByText("The agent chose to decline.")).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(0);
});

test("the instructions are shown and cannot be edited", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Instructions" }).click();
  await expect(page.getByText("# UnderCover Agent instructions")).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByRole("button")).toHaveCount(0);
});

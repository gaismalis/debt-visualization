import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

// Runs after 02-setup: debts are Car loan (priority 1, 5,000 @ 8%) and Credit card (2,000 @ 20%).
test.describe.configure({ mode: "serial" });

test("log payments, see status, history, corrections", async ({ page }) => {
  await signIn(page);
  await expect(page.getByTestId("debt-free-month")).toBeVisible();

  const log = page.getByRole("region", { name: "Log a payment" });
  const logPayment = async (debt: string, amount: string, kind = "regular", note = "") => {
    await log.getByLabel("Debt").selectOption({ label: debt });
    await log.getByLabel("Amount").fill(amount);
    await log.getByLabel("Type").selectOption(kind);
    await log.getByLabel("Note").fill(note);
    await log.getByRole("button", { name: "Log payment" }).click();
  };

  // Regular payment updates "logged this month".
  await logPayment("Car loan", "400");
  await expect(page.getByTestId("status-logged")).toHaveText("€400.00");
  await expect(page.getByTestId("payment-row")).toHaveCount(1);

  // Overpayment is rejected with the maximum.
  await logPayment("Credit card", "999999");
  await expect(log.getByText(/The maximum is €/)).toBeVisible();
  await expect(page.getByTestId("payment-row")).toHaveCount(1);

  // Extra payment shows as a labelled one-off marker and moves us ahead of plan.
  await logPayment("Credit card", "1000", "extra", "Bonus");
  await expect(page.getByText("Bonus — €1,000.00")).toBeVisible();
  await expect(page.getByTestId("status-plan")).toContainText("ahead");

  // Filter history by debt.
  await page.getByLabel("Filter by debt").selectOption({ label: "Credit card" });
  await expect(page.getByTestId("payment-row")).toHaveCount(1);
  await page.getByLabel("Filter by debt").selectOption("all");

  // Delete the extra payment: balance goes back up.
  const debts = page.getByRole("region", { name: "Debts" });
  const cardBalance = debts.locator("[data-testid^=balance-]").nth(1);
  const before = await cardBalance.textContent();
  await page.getByRole("button", { name: /Delete payment €1,000.00 to Credit card/ }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(cardBalance).not.toHaveText(before!);
  await expect(page.getByTestId("payment-row")).toHaveCount(1);

  // Correct the credit card balance from a bank statement.
  const card = debts.getByRole("listitem").filter({ hasText: "Credit card" }).first();
  await card.getByText("Correct balance").click();
  await card.getByLabel("Actual balance").fill("1900");
  await card.getByRole("button", { name: "Save balance" }).click();
  await expect(cardBalance).toHaveText("€1,900.00");
  await expect(card.getByText(/Corrected .* to €1,900.00/)).toBeVisible();
});

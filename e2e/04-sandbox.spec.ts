import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("sandbox starts from the real projection, plays around, never saves", async ({ page }) => {
  await signIn(page);
  const realDebtFree = await page.getByTestId("debt-free-month").textContent();

  await page.goto("/sandbox");
  await expect(page.getByTestId("sandbox-debt-free")).toHaveText(realDebtFree!);
  await expect(page.getByTestId("sandbox-compare-months")).toHaveText("Same payoff month");
  // Minimums 150 + 50 = 200; income 3,000 − bills 1,000 − expenses 0 (Food deleted) = 2,000.
  await expect(page.getByTestId("slider-min")).toHaveText("€200.00");
  await expect(page.getByTestId("slider-max")).toHaveText("€2,000.00");

  const months = async () => Number(await page.getByTestId("sandbox-months").textContent());
  const before = await months();

  const payment = page.getByRole("textbox", { name: "Monthly debt payment" });
  await payment.fill("1200");
  await payment.blur();
  await expect(page.getByTestId("sandbox-compare-months")).toContainText("sooner");
  const faster = await months();
  expect(faster).toBeLessThan(before);

  // Keyboard on the slider also works.
  await page.getByRole("slider", { name: "Monthly debt payment" }).press("ArrowRight");
  await expect(payment).toHaveValue("1210.00");

  // Car sale marker and earlier payoff.
  await page.getByLabel("Amount").fill("3000");
  await page.getByLabel("Label (optional)").fill("Sold car");
  await page.getByRole("button", { name: "Add extra payment" }).click();
  await expect(page.getByText("Sold car — €3,000.00")).toBeVisible();
  expect(await months()).toBeLessThanOrEqual(faster);

  // Toggle the paid-off rule.
  await page.getByLabel("Is released as free money").check();
  await expect(page.getByTestId("sandbox-debt-free")).toBeVisible();

  // Survives reload, does not touch the Progress page.
  await page.reload();
  await expect(payment).toHaveValue("1210.00");
  await page.goto("/progress");
  await expect(page.getByTestId("debt-free-month")).toHaveText(realDebtFree!);
  await expect(page.getByTestId("status-target")).toHaveText("€800.00");

  // Reset restores saved values and clears extras.
  await page.goto("/sandbox");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(payment).toHaveValue("800.00");
  await expect(page.getByText("Sold car — €3,000.00")).toHaveCount(0);
  await expect(page.getByTestId("sandbox-compare-months")).toHaveText("Same payoff month");
});

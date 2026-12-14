import { type Locator, type Page, expect, test } from "@playwright/test";
import { signIn } from "./helpers";

async function addRow(section: Locator, values: Record<string, string>, button: string) {
  for (const [label, value] of Object.entries(values)) {
    const field = section.getByLabel(label, { exact: true }).last();
    if ((await field.evaluate((el) => el.tagName)) === "SELECT") await field.selectOption(value);
    else await field.fill(value);
  }
  await section.getByRole("button", { name: button }).click();
}

async function expectRowCount(section: Locator, label: string, n: number) {
  // +1 for the empty "add" row
  await expect(section.getByLabel(label, { exact: true })).toHaveCount(n + 1);
}

export async function fillSetup(page: Page) {
  await page.goto("/setup");
  const income = page.getByRole("region", { name: "Income" });
  await addRow(income, { Name: "Salary", "Monthly amount": "3000" }, "Add income");
  await expectRowCount(income, "Name", 1);

  const cats = page.getByRole("region", { name: "Bills and expenses" });
  await addRow(cats, { Name: "Rent", Group: "bills", "Monthly amount": "1000" }, "Add category");
  await expectRowCount(cats, "Name", 1);
  await addRow(cats, { Name: "Food", Group: "expenses", "Monthly amount": "600" }, "Add category");
  await expectRowCount(cats, "Name", 2);

  const debts = page.getByRole("region", { name: "Debts" });
  const add = (name: string, bal: string, rate: string, min: string) =>
    addRow(
      debts,
      { Name: name, "Balance at plan start": bal, "Interest rate": rate, "Minimum payment": min },
      "Add debt",
    );
  await add("Credit card", "2000", "20", "50");
  await expectRowCount(debts, "Name", 1);
  await add("Car loan", "5000", "8", "150");
  await expectRowCount(debts, "Name", 2);
}

test.describe.configure({ mode: "serial" });

test("set up budget, reorder debts, persist after reload", async ({ page }) => {
  await signIn(page);
  await fillSetup(page);

  await expect(page.getByTestId("summary-income")).toHaveText("€3,000.00");
  await expect(page.getByTestId("summary-bills")).toHaveText("€1,000.00");

  // Target below minimums (200.00) is rejected with the minimum in the message.
  await page.getByLabel("Monthly debt target").fill("150");
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText("The minimum allowed is €200.00")).toBeVisible();

  await page.getByLabel("Monthly debt target").fill("800");
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await expect(page.getByTestId("summary-free-money")).toHaveText("€600.00");

  // Reorder: move Car loan above Credit card, then reload.
  await page.getByRole("button", { name: "Move Car loan up" }).click();
  await page.waitForTimeout(500);
  await page.reload();
  const names = page.getByRole("region", { name: "Debts" }).getByLabel("Name", { exact: true });
  await expect(names.nth(0)).toHaveValue("Car loan");
  await expect(names.nth(1)).toHaveValue("Credit card");
  await expect(page.getByLabel("Monthly debt target")).toHaveValue("800.00");
});

test("deleting a category asks for confirmation", async ({ page }) => {
  await signIn(page);
  await page.goto("/setup");
  await page.getByRole("button", { name: "Delete Food" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Delete Food" })).toBeVisible();
  await page.getByRole("button", { name: "Delete Food" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("button", { name: "Delete Food" })).toHaveCount(0);
  await expect(page.getByTestId("summary-expenses")).toHaveText("€0.00");
});

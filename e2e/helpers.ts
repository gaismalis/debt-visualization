import { type Page, expect } from "@playwright/test";

export const E2E_PASSWORD = "e2e-test-password";

export async function signIn(page: Page) {
  await page.goto("/sign-in");
  await page.getByLabel("Password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/progress$/);
}

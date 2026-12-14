import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("unauthenticated visitor is sent to sign-in", async ({ page }) => {
  await page.goto("/setup");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("wrong password shows an error", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Incorrect password.")).toBeVisible();
});

test("sign in, then sign out ends the session", async ({ page, context }) => {
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Progress" })).toBeVisible();
  const before = (await context.cookies()).find((c) => c.name === "dv_session");
  expect(before?.httpOnly).toBe(true);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  // Re-using the old cookie no longer works.
  await context.addCookies([before!]);
  await page.goto("/progress");
  await expect(page).toHaveURL(/\/sign-in$/);
});

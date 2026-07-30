import { expect, test } from "@playwright/test";
test("business setup through report viewing", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /start your free audit/i }).first().click();
  await expect(page.getByRole("heading", { name: "Tell us what to verify" })).toBeVisible();
  await page.getByRole("button", { name: /save and continue/i }).click();
  await expect(page.getByRole("heading", { name: /good morning/i })).toBeVisible();
  await page.getByRole("button", { name: /run website audit/i }).click();
  await expect(page.getByRole("heading", { name: /online presence, clearly scored/i })).toBeVisible();
  await expect(page.getByText("Customer Ready").first()).toBeVisible();
  await page.getByRole("button", { name: /^Failed/ }).click();
  await expect(page.getByText("CSLB number appears")).toBeVisible();
});

import { expect, test } from "@playwright/test";

test("unknown pages show a localized 404 with the right status", async ({ page }) => {
  const ru = await page.goto("/ru/no-such-page");
  expect(ru?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Такой страницы нет");

  const uk = await page.goto("/uk/reference/no-such-topic");
  expect(uk?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Такої сторінки немає");
  await expect(page.locator('[data-mascot="confused"]')).toBeVisible();
});

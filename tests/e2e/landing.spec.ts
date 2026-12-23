import { expect, test } from "@playwright/test";

const waiting = "[data-reveal][data-state=wait]";

test("blocks of the landing page appear on scroll and none stays hidden", async ({ page }) => {
  await page.goto("/uk");
  await expect(page.locator(waiting).first()).toBeAttached();
  await page.getByText("Часті запитання").scrollIntoViewIfNeeded();
  // Jumping over blocks shows them too.
  await expect(page.locator(`#result-title ~ ul ${waiting}`)).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator(waiting)).toHaveCount(0);
  await page.getByText("Це справді безкоштовно?").click();
  await expect(page.getByText(/банківська картка не потрібна/)).toBeVisible();
});

test("with reduced motion the landing page stands still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/uk");
  await page.getByTestId("hero-question").getByRole("button", { name: "will rain" }).click();
  await expect(page.getByTestId("hero-question").getByRole("status")).toContainText("rains");
  expect(await page.locator("[data-reveal][data-state]").count()).toBe(0);
  expect(await page.getByRole("main").evaluate((el) => el.getAnimations({ subtree: true }).flatMap((a) => (a instanceof CSSAnimation ? [a.animationName] : [])))).toEqual([]);
});

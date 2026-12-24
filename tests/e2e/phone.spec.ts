import { expect, test } from "@playwright/test";

const PAGES = ["dashboard", "train", "progress", "words", "level", "reports", "reference", "reference/past_simple", "library", "library/texts/the-translators-dilemma", "library/videos/exercise-in-space", "privacy"];

test("no page is wider than a phone for a learner with answers", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ru/sign-up");
  await page.getByLabel("Имя").fill("Phone");
  await page.getByLabel("Email").fill(`phone-${Date.now()}@example.com`);
  await page.getByLabel("Пароль", { exact: true }).fill("long-password-1");
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(/dashboard/);
  // The tables and charts of the progress page are only there after an answer.
  await page.goto("/ru/train");
  await page.getByLabel("Ваш перевод").fill("I has went there");
  await page.getByRole("button", { name: "Проверить" }).click();
  await expect(page.getByTestId("feedback")).toBeVisible();

  const wide: string[] = [];
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of PAGES) {
      await page.goto(`/ru/${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // The header is full only when the account button is there.
      const account = page.getByRole("button", { name: /^Аккаунт/ });
      await expect(account).toBeVisible();
      const button = await account.boundingBox();
      expect(button!.x + button!.width).toBeLessThanOrEqual(width - 16);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (path === "progress") {
        // Every cell is on the screen, not only reachable by scrolling the table.
        for (const id of ["past_simple", "future_perfect_continuous"]) {
          const cell = await page.getByTestId(`tense-cell-${id}`).boundingBox();
          expect(cell!.x + cell!.width).toBeLessThanOrEqual(width);
        }
        // The names of the columns do not run into each other.
        const names = page.getByTestId("tense-cell-past_simple").locator("xpath=ancestor::table").locator("th[scope=row]");
        expect(await names.evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent))).toEqual([]);
      }
      if (extra > 0) wide.push(`${path} at ${width}: +${extra}px`);
    }
  }
  expect(wide).toEqual([]);

  // The language moved from the header to the menu.
  await page.getByRole("button", { name: "Меню" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "UA" }).click();
  await expect(page).toHaveURL(/\/uk\//);
});

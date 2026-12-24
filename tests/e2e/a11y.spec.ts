import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Independent page groups: each runs in its own worker.
test.describe.configure({ mode: "parallel" });

const GROUPS = [
  { name: "public pages", signedIn: false, paths: ["", "/level", "/sign-in", "/forgot-password", "/privacy", "/offline", "/nope"] },
  { name: "reference", signedIn: false, paths: ["/reference", "/reference/present_perfect", "/reference/to_be"] },
  { name: "library", signedIn: false, paths: ["/library", "/library/texts/my-small-kitchen", "/library/videos/how-big-is-space"] },
  { name: "learner's pages", signedIn: true, paths: ["/dashboard", "/level", "/train", "/reference/to_be/test", "/words", "/words/my", "/progress"] },
];

async function violations(page: Page, path: string): Promise<string[]> {
  await page.goto(`/ru${path}`);
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.locator('[role="status"] [data-slot="skeleton"]')).toHaveCount(0);
  // Entrance animations fade text in: measure contrast after they end.
  await page.waitForTimeout(900);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("nextjs-portal").analyze();
  return violations.flatMap((v) => v.nodes.map((n) => `${path || "/"} ${v.id}: ${n.target.join(" ")} ${n.any[0]?.message ?? ""}`));
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });
    for (const group of GROUPS) {
      test(`${group.name} have no WCAG A/AA violations`, async ({ page, baseURL }) => {
        if (group.signedIn) {
          const res = await page.request.post("/api/auth/sign-up/email", {
            headers: { origin: baseURL! },
            data: { email: `a11y-${colorScheme}-${Date.now()}@example.com`, password: "correct-horse-1", name: "Axe" },
          });
          expect(res.ok()).toBe(true);
        }
        const found: string[] = [];
        for (const path of group.paths) found.push(...(await violations(page, path)));
        expect(found).toEqual([]);
      });
    }
  });
}

test("the landing page fits the narrowest phone and leads to the test", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/uk");
  await page.getByTestId("hero-question").getByRole("button", { name: "rains" }).click();
  await expect(page.getByTestId("hero-question").getByRole("status")).toContainText("Правильно!");
  // The sign-in button comes after the session is read and takes the last free place in the header.
  const signIn = await page.getByRole("banner").getByRole("link", { name: "Увійти" }).boundingBox();
  // The page has 16 px of padding on each side.
  expect(signIn!.x + signIn!.width).toBeLessThanOrEqual(320 - 16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await expect(page.getByRole("main").getByRole("link", { name: "Пройти тест" })).toHaveCount(2);
});

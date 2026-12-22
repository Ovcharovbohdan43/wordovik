import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const article = JSON.parse(readFileSync("src/content/reference/ru/topics/to_be.json", "utf8")) as { mistakes: Array<{ wrong: string; right: string }> };
const rights = article.mistakes.map((m) => m.right.replace(/\s*\([^)]*\)/g, ""));
const examples = new Map<string, string>();
(function collect(node: unknown) {
  if (!node || typeof node !== "object") return;
  const o = node as Record<string, unknown>;
  if (typeof o.en === "string") examples.set(String(o.translation), o.en);
  if (typeof o.exampleEn === "string") examples.set(String(o.exampleTranslation), o.exampleEn);
  Object.values(o).forEach(collect);
})(article);

test("a topic turns blue when started and green after its test is passed", async ({ page, baseURL }) => {
  const res = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL! },
    data: { email: `topic-${Date.now()}@example.com`, password: "correct-horse-1", name: "Topic" },
  });
  expect(res.ok()).toBe(true);
  const card = page.locator('main a[href="/ru/reference/to_be"]');

  await page.goto("/ru/reference");
  await expect(page.getByTestId("status-summary")).toContainText("Выучено: 0 из 58");
  await expect(card).not.toHaveAttribute("data-status");

  await page.goto("/ru/reference/to_be");
  await page.getByRole("link", { name: "Пройти тест" }).click();
  await page.getByRole("button", { name: "Начать тест" }).click();

  // An open test already counts as studying.
  await expect(page.getByText("1 из 10")).toBeVisible();
  await page.goto("/ru/reference");
  await expect(card).toHaveAttribute("data-status", "inProgress");
  await expect(card).toContainText("Изучается");

  await page.goto("/ru/reference/to_be/test");
  await page.getByRole("button", { name: "Начать тест" }).click();
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`${i} из 10`)).toBeVisible();
    const title = await page.getByRole("main").getByRole("heading", { level: 2 }).innerText();
    if (title.startsWith("В каком")) {
      const wantRight = title.includes("нет ошибки");
      for (const option of await page.getByRole("group", { name: title }).getByRole("button").all()) {
        if (rights.includes(await option.innerText()) === wantRight) {
          await option.click();
          break;
        }
      }
    } else {
      for (const word of examples.get(title)!.split(/\s+/)) await page.getByTestId("tiles").getByRole("button", { name: word, exact: true }).first().click();
      await page.getByRole("button", { name: "Проверить" }).click();
    }
    await expect(page.getByTestId("test-verdict")).toContainText("Верно");
    await page.keyboard.press("Enter");
  }
  await expect(page.getByTestId("test-outcome")).toContainText("тема выучена");
  await page.getByRole("link", { name: "К списку тем" }).click();
  await expect(card).toHaveAttribute("data-status", "learned");
  await expect(page.getByTestId("status-summary")).toContainText("Выучено: 1 из 58");
});

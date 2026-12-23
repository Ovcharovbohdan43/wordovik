import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectAccessible(page: Page) {
  // Right after a navigation the title may still be on its way.
  await expect(page).toHaveTitle(/./);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("nextjs-portal").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(" ")}`)).toEqual([]);
}

test("try three sentences without an account", async ({ page }) => {
  await page.goto("/ru");
  for (const answer of ["I bought a new jacket yesterday", "She has never been to London", "We are watching a film now"]) {
    for (const word of answer.split(" ")) await page.getByTestId("tiles").getByRole("button", { name: word, exact: true }).click();
    await page.getByRole("button", { name: "Проверить" }).click();
    await expect(page.getByTestId("try-verdict")).toContainText("Верно");
    await page.getByRole("button", { name: /Дальше|Итог/ }).click();
  }
  await expect(page.getByTestId("try-done")).toContainText("3 из 3");
  await page.getByTestId("try-done").getByRole("link").click();
  await expect(page).toHaveURL(/\/ru\/level/);
});

test("the level test ends with a level that is shown across the app", async ({ page, baseURL }) => {
  const res = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL! },
    data: { email: `level-${Date.now()}@example.com`, password: "correct-horse-1", name: "Level" },
  });
  expect(res.ok()).toBe(true);

  await page.goto("/ru/dashboard");
  await page.getByTestId("level-invite").click();
  await page.getByRole("button", { name: "Начать тест" }).click();
  const result = page.getByTestId("level-result");
  const task = page.getByTestId("level-question");
  const kinds = new Set<string>();
  let talks = 0;
  for (let i = 1; i <= 48; i++) {
    await expect(page.getByText(new RegExp(`^${i} из \\d+$`)).or(result)).toBeVisible();
    if (await result.isVisible()) break;
    const kind = (await task.getAttribute("data-kind"))!;
    if (!kinds.has(kind)) await expectAccessible(page);
    if (kind === "dictation" && !kinds.has(kind)) {
      // The recording really loads and plays.
      await task.getByRole("button", { name: "Послушать" }).click();
      await expect(task.getByText("Осталось 1 прослушивание")).toBeVisible();
      await expect.poll(() => task.locator("audio").evaluate((a: HTMLAudioElement) => a.duration)).toBeGreaterThan(1);
      await task.getByRole("textbox").fill("zzz");
      await task.getByRole("button", { name: "Дальше" }).click();
    } else {
      const player = task.getByRole("button", { name: "Послушать" });
      if (kind === "choice" && (await task.getByRole("heading", { level: 3 }).count()) && (await player.count()) && !talks++) {
        // A talk may be heard three times, counted over all its questions.
        await expectAccessible(page);
        await player.click();
        await expect(task.getByText("Осталось 2 прослушивания")).toBeVisible();
        await expect.poll(() => task.locator("audio").evaluate((a: HTMLAudioElement) => a.duration)).toBeGreaterThan(15);
        await page.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/talk.png` : test.info().outputPath("talk.png") });
        await task.getByRole("button", { name: "Не знаю" }).click();
        await expect(task.getByText("Осталось 2 прослушивания")).toBeVisible();
        continue;
      }
      await task.getByRole("button", { name: "Не знаю" }).click();
    }
    kinds.add(kind);
  }
  expect(talks).toBeGreaterThan(0);
  expect([...kinds].sort()).toEqual(["choice", "cloze", "dictation", "rewrite"]);
  await expect(result).toContainText("Ваш уровень: A1");
  await expect(result.locator('[data-fox="levels-A1"]')).toBeVisible();

  await expect(page.getByTestId("mistake").filter({ hasText: "zzz" })).toBeVisible();
  const mistakes = await page.getByTestId("mistake").count();
  expect(mistakes).toBeGreaterThanOrEqual(36);
  await page.waitForTimeout(500);
  await expectAccessible(page);
  // The review is still there after coming back.
  await page.reload();
  await expect(page.getByTestId("mistake")).toHaveCount(mistakes);

  await result.getByRole("link", { name: "На главную" }).click();
  await expect(page.getByTestId("user-level")).toContainText("A1, начальный");
  await expect(page.getByTestId("level-invite")).toHaveCount(0);
  await page.getByRole("button", { name: /Аккаунт/ }).click();
  await expect(page.getByTestId("menu-level")).toContainText("Ваш уровень: A1");

  // The words follow the level without asking for it again.
  await page.goto("/ru/words");
  await expect(page.getByText("Уровень A1")).toBeVisible();
});

test("a visitor takes the test without an account, signs up and keeps the result", async ({ page }) => {
  await page.goto("/uk");
  await page.getByRole("main").getByRole("link", { name: "Пройти тест" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Тест на рівень англійської");
  await page.getByRole("button", { name: "Почати тест" }).click();
  const result = page.getByTestId("level-result");
  for (let i = 1; i <= 48; i++) {
    await expect(page.getByText(new RegExp(`^${i} із \\d+$`)).or(result)).toBeVisible();
    if (await result.isVisible()) break;
    if (i === 3) {
      // An accidental reload loses nothing.
      await page.reload();
      await page.getByRole("button", { name: "Почати тест" }).click();
      await expect(page.getByText(/^3 із \d+$/)).toBeVisible();
    }
    await page.getByTestId("level-question").getByRole("button", { name: "Не знаю" }).click();
  }
  await expect(result).toContainText("Ваш рівень: A1");
  const mistakes = await page.getByTestId("mistake").count();
  await page.waitForTimeout(500);
  await expectAccessible(page);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/guest.png`, fullPage: false });
  if (process.env.SHOT_DIR) await page.getByTestId("save-result").first().screenshot({ path: `${process.env.SHOT_DIR}/save.png` });
  await page.reload();
  await expect(result).toContainText("Ваш рівень: A1");

  await result.getByRole("link", { name: "Зберегти результат безкоштовно" }).click();
  await page.getByLabel("Ім'я").fill("Guest");
  await page.getByLabel("Email").fill(`guest-${Date.now()}@example.com`);
  await page.getByLabel("Пароль").fill("correct-horse-1");
  await page.getByRole("button", { name: "Створити акаунт" }).click();
  await expect(page).toHaveURL(/\/uk\/dashboard/);
  await expect(page.getByTestId("user-level")).toContainText("A1");
  await page.goto("/uk/level");
  await expect(page.getByTestId("mistake")).toHaveCount(mistakes);
  await expect(page.getByTestId("save-result")).toHaveCount(0);
});

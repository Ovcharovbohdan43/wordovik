import { expect, test } from "@playwright/test";

test("pick a level, learn new words and answer a quiz", async ({ page }) => {
  await page.goto("/ru/sign-up");
  await page.getByLabel("Имя").fill("Words");
  await page.getByLabel("Email").fill(`words-${Date.now()}@example.com`);
  await page.getByLabel("Пароль").fill("e2e-password-123");
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard/);

  await page.getByRole("navigation", { name: "Меню" }).getByRole("link", { name: "Слова" }).click();
  await expect(page.getByRole("heading", { name: "Выберите свой уровень" })).toBeVisible();
  await page.getByRole("radio", { name: /A1/ }).click();

  await expect(page.getByText("Уровень A1")).toBeVisible();
  await page.getByRole("button", { name: "Начать занятие" }).click();

  // Three new words are introduced (with transcription), then quizzed.
  for (let i = 0; i < 3; i++) {
    const intro = page.getByTestId("word-intro");
    await expect(intro).toBeVisible();
    const lemma = (await intro.getByRole("heading").textContent())!.trim();
    await expect(intro.getByText(`/${lemma}/`)).toBeVisible();
    await expect(page.getByTestId("word-translation")).toHaveText(`ru:${lemma}`);
    await page.getByRole("button", { name: /Понятно, дальше/ }).click();
    await expect(page.getByTestId("word-intro").getByRole("heading", { name: lemma, exact: true })).toBeHidden();
  }

  const quiz = page.getByTestId("word-quiz");
  await expect(quiz).toBeVisible();
  const lemma = (await quiz.getByRole("heading").textContent())!.trim();
  await quiz.getByRole("button", { name: `ru:${lemma}`, exact: false }).click();
  await expect(quiz.getByRole("status")).toHaveText("Верно!");
});

test("add an own word to the dictionary and find it there", async ({ page }) => {
  await page.goto("/ru/sign-up");
  await page.getByLabel("Имя").fill("Dict");
  await page.getByLabel("Email").fill(`dict-${Date.now()}@example.com`);
  await page.getByLabel("Пароль").fill("e2e-password-123");
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard/);

  await page.goto("/ru/words");
  await page.getByRole("radio", { name: /B1/ }).click();
  await page.getByRole("link", { name: "Мой словарь" }).click();
  await expect(page.getByRole("heading", { name: "Мой словарь", level: 1 })).toBeVisible();
  await expect(page.getByText("Здесь пока пусто")).toBeVisible();

  await page.getByRole("textbox", { name: "Добавить слово" }).fill("Lantern");
  await page.getByRole("button", { name: "Добавить", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("lantern");
  const row = page.getByTestId("my-words").getByRole("listitem").first();
  await expect(row).toContainText("lantern");
  await expect(row).toContainText("ru:lantern");
  await expect(row).toContainText("Новое");

  await page.getByRole("textbox", { name: "Добавить слово" }).fill("zzqq");
  await page.getByRole("button", { name: "Добавить", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Проверьте написание" })).toContainText("Такого английского слова не нашлось");

  // The new word opens the next session.
  await page.getByRole("link", { name: "К словам" }).click();
  await page.getByRole("button", { name: "Начать занятие" }).click();
  await expect(page.getByTestId("word-intro").getByRole("heading")).toHaveText("lantern");
});

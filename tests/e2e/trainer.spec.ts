import { expect, test } from "@playwright/test";

const password = "correct-horse-1";

test("sign up, train, get feedback with a rule link, open the rule", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;
  await page.goto("/ru/sign-up");
  await page.getByLabel("Имя").fill("E2E");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill(password);
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page).toHaveURL(/\/ru\/dashboard/);
  await expect(page.getByRole("heading", { name: "Привет, E2E!" })).toBeVisible();

  // A signed-in visitor of the landing page is sent to the dashboard.
  await page.goto("/ru");
  await expect(page).toHaveURL(/\/ru\/dashboard/);

  let tense: string | undefined;
  page.on("response", async (r) => {
    if (r.url().includes("/api/exercises/next")) tense = (await r.json()).exercise?.tenseId;
  });
  await page.goto("/ru/train");

  // The first sentence is there at once; choosing another tense replaces it.
  await expect(page.getByTestId("source-text")).not.toBeEmpty();
  await page.getByRole("button", { name: "Сбросить" }).click();
  await page.getByLabel("Past Simple").check();
  // The first sentence stays if it happens to be in this tense already.
  await expect.poll(() => tense).toBe("past_simple");

  await page.getByLabel("Ваш перевод").fill("I go there");
  await page.getByRole("button", { name: "Проверить" }).click();
  const feedback = page.getByTestId("feedback");
  await expect(feedback).toContainText("Есть ошибки");
  await expect(feedback).toContainText("Неверное время");

  const ruleHref = await feedback.getByRole("link", { name: "Открыть правило" }).getAttribute("href");
  expect(ruleHref).toBe("/ru/reference/past_simple#formula");

  // The mistake is corrected with the shown answer before moving on.
  await page.getByRole("button", { name: "Показать ответ" }).click();
  await page.getByLabel("Исправьте предложение").fill(await page.getByTestId("right-answer").innerText());
  await page.getByRole("button", { name: "Проверить исправление" }).click();
  await expect(page.getByTestId("fixed")).toBeVisible();

  await page.getByRole("button", { name: "Следующее предложение" }).click();
  await expect(page.getByLabel("Ваш перевод")).toHaveValue("");

  await page.goto("/ru/progress");
  await expect(page.getByTestId("tense-cell-past_simple")).toContainText("1 ответ");
  await expect(page.getByTestId("mistakes")).toContainText("Неверное время");
});

test("reference is localized and the trainer requires sign-in", async ({ page }) => {
  await page.goto("/uk/reference/present_perfect");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Present Perfect");
  await expect(page.getByRole("heading", { name: "Формули" })).toBeVisible();

  await page.getByRole("link", { name: "RU" }).click();
  await expect(page).toHaveURL(/\/ru\/reference\/present_perfect/);
  await expect(page.getByRole("heading", { name: "Формулы" })).toBeVisible();

  await page.goto("/ru/train");
  await expect(page).toHaveURL(/\/ru\/sign-in/);
});

test("root redirects to a locale", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/(ru|uk)$/);
});

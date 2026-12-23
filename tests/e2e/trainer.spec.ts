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

  // The shown answer takes the place of the wrong one, with the missing words marked.
  await page.getByRole("button", { name: "Показать ответ" }).click();
  await expect(page.getByTestId("right-answer").locator("mark").first()).toBeVisible();
  await expect(page.getByLabel("Исправьте предложение")).toHaveCount(0);

  await page.getByRole("button", { name: "Следующее предложение" }).click();
  await expect(page.getByLabel("Ваш перевод")).toHaveValue("");

  // Not knowing is fine: the answer and the reason are shown. A reload keeps the set.
  await page.getByRole("button", { name: "Не знаю" }).click();
  await expect(page.getByTestId("about-answer")).toContainText("Past Simple");
  await page.reload();
  await expect(page.getByText("2 из 10")).toBeVisible();
  await expect(page.getByTestId("about-answer")).toBeVisible();

  await page.goto("/ru/progress");
  await expect(page.getByTestId("tense-cell-past_simple")).toContainText("2 ответа");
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

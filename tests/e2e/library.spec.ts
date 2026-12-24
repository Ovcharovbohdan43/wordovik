import { expect, test, type Page } from "@playwright/test";

async function signUp(page: Page, baseURL: string) {
  const res = await page.request.post("/api/auth/sign-up/email", {
    headers: { origin: baseURL },
    data: { email: `library-${Date.now()}-${Math.random()}@example.com`, password: "correct-horse-1", name: "Reader" },
  });
  expect(res.ok()).toBe(true);
}

test("read a text, look a word up and learn it", async ({ page, baseURL }) => {
  await signUp(page, baseURL!);
  await page.goto("/ru/library");
  await page.getByRole("banner").getByRole("link", { name: "Чтение и видео" }).waitFor();
  await page.getByRole("button", { name: "A1", exact: true }).click();
  await page.getByRole("link", { name: /My Small Kitchen/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My Small Kitchen");

  await page.getByTestId("reader").getByRole("button", { name: "breakfast" }).click();
  const card = page.getByTestId("word-card");
  await expect(card.getByTestId("word-phonetic")).toHaveText("/ˈbrekfəst/");
  await expect(card.getByTestId("word-translation")).toHaveText("[RU] breakfast");
  await card.getByRole("button", { name: "Перевести предложение" }).click();
  await expect(card.getByTestId("sentence-translation")).toContainText("[RU] Then I make breakfast.");
  await card.getByRole("button", { name: /В мой словарь/ }).first().click();
  await expect(card.getByRole("status")).toBeVisible();

  // Another word at once: the card moves to it.
  await page.getByTestId("reader").getByRole("button", { name: "window" }).first().click();
  await expect(card.getByRole("heading")).toHaveText("window");

  await page.goto("/ru/words/my");
  const row = page.getByTestId("my-words").getByRole("listitem").first();
  await expect(row).toContainText("breakfast");
  await expect(row).toContainText("/breakfast/");
});

test("watch a video by its subtitles", async ({ page, baseURL }) => {
  await signUp(page, baseURL!);
  // The files are on other sites: the test must not depend on them.
  await page.route(/images-assets\.nasa\.gov/, (r) => r.abort());
  await page.goto("/ru/library/videos/how-big-is-space");
  await expect(page.getByRole("alert").filter({ hasText: "Видео не загрузилось" })).toBeVisible();
  await page.getByTestId("transcript").getByRole("button", { name: "highway" }).click();
  await expect(page.getByTestId("word-translation")).toHaveText("[RU] highway");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Смотреть с 0:03" }).or(page.getByTestId("transcript").getByRole("button", { name: /Смотреть с/ }).nth(1)).first().click();
  await expect(page.getByTestId("subtitle")).toContainText("Space is really big.");
});

test("a guest reads with transcriptions and is invited for the rest", async ({ page }) => {
  await page.goto("/uk/library/texts/the-lost-phone");
  await page.getByTestId("reader").getByRole("button", { name: "train" }).first().click();
  await expect(page.getByTestId("word-phonetic")).toHaveText("/treɪn/");
  await expect(page.getByTestId("word-card").getByRole("link", { name: "Створити акаунт" })).toBeVisible();
});

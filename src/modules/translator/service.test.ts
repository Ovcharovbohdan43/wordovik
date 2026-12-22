import { MemoryKeyValueStore, WindowRateLimiter } from "@/lib/kv/memory";
import { FakeTextTranslator } from "./deepl";
import { pickDirection, translateText, type TranslatorDeps } from "./service";

function deps(overrides: Partial<TranslatorDeps> = {}) {
  const store = new MemoryKeyValueStore();
  const translator = new FakeTextTranslator();
  const d: TranslatorDeps = {
    translator,
    store,
    limiter: new WindowRateLimiter(store, 100, 60, "rl:t"),
    limits: { dailyCharsPerUser: 1000 },
    now: () => new Date("2026-12-21T10:00:00Z"),
    ...overrides,
  };
  return { d, translator };
}

it("translates Cyrillic into English and anything else from English into the interface language", () => {
  expect(pickDirection("кіт", "uk")).toEqual({ target: "EN-US", source: null });
  expect(pickDirection("Привет, мир", "uk")).toEqual({ target: "EN-US", source: null });
  expect(pickDirection("cat", "uk")).toEqual({ target: "UK", source: "EN" });
  expect(pickDirection("cat", "ru")).toEqual({ target: "RU", source: "EN" });
});

it("returns the translation, its direction and whether it can go to the dictionary", async () => {
  const { d } = deps();
  expect(await translateText(d, { userId: "u", text: "  give up ", locale: "uk" })).toEqual({
    text: "[UK] give up", from: "en", to: "uk", canAddToDictionary: true,
  });
  expect(await translateText(d, { userId: "u", text: "кіт", locale: "uk" })).toMatchObject({ to: "en", canAddToDictionary: false });
  expect(await translateText(d, { userId: "u", text: "I have never been there before.", locale: "uk" })).toMatchObject({
    canAddToDictionary: false,
  });
});

it("serves repeats from the cache without spending the daily allowance", async () => {
  const { d, translator } = deps({ limits: { dailyCharsPerUser: 5 } });
  await translateText(d, { userId: "u", text: "hello", locale: "ru" });
  await translateText(d, { userId: "u", text: "hello", locale: "ru" });
  expect(translator.calls).toHaveLength(1);
  await expect(translateText(d, { userId: "u", text: "world", locale: "ru" })).rejects.toMatchObject({ code: "quota_exceeded" });
});

it("keeps cache entries per target language", async () => {
  const { d, translator } = deps();
  await translateText(d, { userId: "u", text: "cat", locale: "ru" });
  expect((await translateText(d, { userId: "u", text: "cat", locale: "uk" })).text).toBe("[UK] cat");
  expect(translator.calls).toHaveLength(2);
});

it("limits requests per minute", async () => {
  const { d } = deps();
  d.limiter = new WindowRateLimiter(d.store, 1, 60, "rl:t");
  await translateText(d, { userId: "u", text: "one", locale: "uk" });
  await expect(translateText(d, { userId: "u", text: "two", locale: "uk" })).rejects.toMatchObject({ code: "rate_limited" });
});

it("refuses empty or too long text and works only with a configured key", async () => {
  const { d } = deps();
  await expect(translateText(d, { userId: "u", text: "   ", locale: "uk" })).rejects.toMatchObject({ code: "invalid_input" });
  await expect(translateText(d, { userId: "u", text: "a".repeat(1001), locale: "uk" })).rejects.toMatchObject({ code: "invalid_input" });
  await expect(translateText({ ...d, translator: null }, { userId: "u", text: "cat", locale: "uk" })).rejects.toMatchObject({
    code: "translator_unavailable",
  });
});

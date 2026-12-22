import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { LOCALES } from "./locales";
import { isWrittenIn } from "./written-in";

const RUSSIAN = [
  "Грамматическая форма Present Continuous выбрана верно, но вы перевели «обідають» как «dinner» вместо «lunch».",
  "Слова «dinner» и «in» написаны слитно, между ними нужен пробел.",
  "Русское «обідають» означает «обедают» (обед, lunch), а не ужин. Поэтому правильнее использовать «lunch».",
  "В ответе пропущено наречие времени «now» (зараз).",
  "Нужен артикль «the».",
  "Здесь нужно Past Simple.",
  "Время не меняется.",
  "Лишнее слово, предложение построено неверно.",
];
const UKRAINIAN = [
  "Граматична форма Present Continuous правильна, але «обідають» це «lunch», а не «dinner».",
  "Слова «dinner» та «in» написано разом, між ними потрібен пробіл.",
  "У відповіді пропущено прислівник часу «now» («зараз»).",
  "Потрібен артикль «the».",
  "Тут треба Past Simple.",
  "Правильно.",
  "Запитання з питальним словом.",
  "Без артикля зазвичай говорять про книжку.",
  "Слово «сейчас» українською «зараз», тож потрібно «now».",
];

it("tells Russian from Ukrainian, also in short texts and with quotes in the other language", () => {
  for (const text of RUSSIAN) expect([text, isWrittenIn(text, "ru"), isWrittenIn(text, "uk")]).toEqual([text, true, false]);
  for (const text of UKRAINIAN) expect([text, isWrittenIn(text, "uk")]).toEqual([text, true]);
  for (const text of UKRAINIAN.filter((t) => /[іїєґ]/.test(t))) expect([text, isWrittenIn(text, "ru")]).toEqual([text, false]);
});

it("refuses English explanations but allows terms and empty texts", () => {
  expect(isWrittenIn("You should use the Past Simple here.", "uk")).toBe(false);
  for (const text of ["", "Past Simple", "«I have been there»"]) expect(isWrittenIn(text, "uk")).toBe(true);
});

const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

/** Right, but nothing in them tells the languages apart, or it looks like the other one. */
const LOOKALIKES = [
  "Колись я вірив у Святого Миколая.",
  "Зачекай, ти про того самого Тома Генкса? (the вимовляють з наголосом: /ðiː/)",
  "Важливий результат, виконавець неважливий, нейтральний стиль",
  "Готувати було не обов'язково, але я все одно приготував.",
  "that (тот, та, то)",
  "Это та книга, о которой ты говорил?",
];

it.each(LOCALES)("%s pages and the reference have no texts in the other language", (locale) => {
  const reference = path.join("src/content/reference", locale);
  const files = readdirSync(reference, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".json")).map((f) => path.join(reference, f));
  const texts = [`messages/${locale}.json`, `src/content/privacy/${locale}.json`, ...files].flatMap((f) => strings(JSON.parse(readFileSync(f, "utf8"))));
  const cyrillic = texts.filter((t) => /[\u0400-\u04ff]/.test(t) && !t.includes("plural,") && !LOOKALIKES.includes(t));
  expect(cyrillic.length).toBeGreaterThan(4000);
  expect(cyrillic.filter((t) => !isWrittenIn(t, locale))).toEqual([]);
});

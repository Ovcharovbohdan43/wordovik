import { readdirSync, readFileSync } from "node:fs";
import type { BankItem } from "./bank";
import { answerStart, findMarker, isFixed } from "./hints";
import { summarize } from "./training-set";

const dir = "src/content/bank/generated";
const bank = readdirSync(dir).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as BankItem[]);

it.each([
  ["ru", "Вчера я купил новую куртку.", "Вчера"],
  ["ru", "Анна позвонила маме два часа назад.", "два часа назад"],
  ["ru", "Завтра в это время я буду лететь в Рим.", "Завтра в это время"],
  ["ru", "Она никогда не была в Лондоне.", "никогда не"],
  ["ru", "Мы ещё не видели этот фильм.", "ещё не"],
  ["uk", "Анна зателефонувала мамі дві години тому.", "дві години тому"],
  ["uk", "Ми щойно пообідали.", "щойно"],
  ["ru", "Я люблю чай.", null],
  // Whole words only.
  ["ru", "Они уживаются вместе.", null],
] as const)("finds the time word: %s %s", (locale, text, marker) => {
  expect(findMarker(text, locale)).toBe(marker);
});

it("finds a time word in most of the bank and marks a real part of the sentence", () => {
  for (const locale of ["ru", "uk"] as const) {
    const found = bank.map((b) => [b[locale], findMarker(b[locale], locale)] as const).filter(([, m]) => m);
    for (const [text, m] of found) expect(text).toContain(m);
    if (process.env.SIM_LOG) console.log(locale, found.length / bank.length, bank.filter((b) => !findMarker(b[locale], locale)).slice(0, 25).map((b) => b[locale]));
    expect(found.length / bank.length).toBeGreaterThan(0.6);
  }
});

it("opens the answer with its grammar, never the whole of it", () => {
  expect(answerStart(["Yesterday I bought a jacket.", "I bought a jacket yesterday."])).toBe("I bought");
  expect(answerStart(["She sleeps."])).toBe("She");
  for (const b of bank) expect(answerStart(b.accepted).split(" ").length).toBeLessThan(b.accepted[0]!.split(" ").length);
});

it("accepts the correction or any known answer as fixed", () => {
  expect(isFixed("i've been there", "I have been there.", [])).toBe(true);
  expect(isFixed("I was there", "I have been there.", ["I was there."])).toBe(true);
  expect(isFixed("I am there", "I have been there.", ["I was there."])).toBe(false);
});

it("sums a set up", () => {
  const a = (tenseId: "past_simple" | "present_simple" | "future_simple", errors: Array<"article" | "spelling">, fixed = false) => ({ tenseId, correct: !errors.length, errors, fixed });
  expect(summarize([a("past_simple", ["article", "article"], true), a("past_simple", ["article", "spelling"]), a("present_simple", ["spelling", "article"]), a("future_simple", [])])).toEqual({
    right: 1,
    total: 4,
    fixed: 1,
    repeated: { type: "article", count: 3 },
    strong: ["future_simple"],
    weak: ["past_simple", "present_simple"],
  });
  expect(summarize([a("past_simple", ["article"])]).repeated).toBeNull();
});

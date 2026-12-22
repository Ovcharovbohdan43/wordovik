import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { LOCALES } from "@/i18n/locales";
import { CATALOG } from "@/modules/grammar/catalog";
import { normalizeAnswer } from "@/modules/translation-tenses/normalize";
import { CONTEXT_DEPENDENT } from "./context-dependent";
import { bare, buildTiles, isBuildable, makeQuestions, shuffle, TEST_LENGTH, usableMistakes, type BankSource } from "./questions";
import { isRight } from "./service";

const dir = path.join(import.meta.dirname, "../../content/bank/generated");
const bank: BankSource[] = readdirSync(dir).flatMap((f) =>
  (JSON.parse(readFileSync(path.join(dir, f), "utf8")) as Array<{ tenseId: string; ru: string; accepted: string[] }>).map((i) => ({ tenseId: i.tenseId, prompt: i.ru, accepted: i.accepted })),
);

/** Can the sentence be made of the tiles? */
function covers(tiles: string[], sentence: string) {
  const left = [...tiles];
  return sentence.split(/\s+/).every((w) => {
    const i = left.indexOf(w);
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
}

describe.each(LOCALES)("tests in %s", (locale) => {
  it("every reference page gets a full, solvable test with one right answer per question", async () => {
    for (const { id, kind } of CATALOG) {
      for (let run = 0; run < 25; run++) {
        const questions = await makeQuestions({ page: id, locale, bank });
        expect(questions.length, id).toBe(TEST_LENGTH);
        expect(new Set(questions.map((q) => q.key)).size, id).toBe(TEST_LENGTH);
        expect(new Set(questions.map((q) => q.kind)).size, id).toBeGreaterThanOrEqual(kind === "tense" ? 3 : 2);
        for (const q of questions) {
          if (q.kind === "build") {
            expect(q.prompt, id).toMatch(/[а-яіїєґ]/i);
            const solution = q.accepted.find((a) => covers(q.tiles, a));
            expect(solution, `${id}: ${q.key}`).toBeTruthy();
            expect(isRight(q, solution!)).toBe(true);
            expect(isRight(q, q.tiles.join(" ")), `${id}: ${q.key}`).toBe(false);
          } else {
            expect(new Set(q.options).size, `${id}: ${q.key}`).toBe(4);
            expect(q.options.filter((o) => isRight(q, o)), id).toHaveLength(1);
            // Fine sentences are never passed off as wrong ones.
            if (q.kind === "mistake") expect(CONTEXT_DEPENDENT.has(q.answer), q.answer).toBe(false);
            if (q.kind === "correct") expect(q.options.filter((o) => CONTEXT_DEPENDENT.has(o))).toEqual([]);
          }
        }
      }
    }
  });
});

it("every context-dependent sentence still exists in the articles", () => {
  const root = path.join(import.meta.dirname, "../../content/reference/ru");
  const files = [root, path.join(root, "topics")].flatMap((d) => readdirSync(d).filter((f) => f.endsWith(".json")).map((f) => path.join(d, f)));
  const wrong = new Set(files.flatMap((f) => (JSON.parse(readFileSync(f, "utf8")) as { mistakes: Array<{ wrong: string }> }).mistakes.map((m) => m.wrong)));
  expect([...CONTEXT_DEPENDENT].filter((s) => !wrong.has(s))).toEqual([]);
});

it("brings back failed questions first and prefers unseen ones to known ones", async () => {
  const first = await makeQuestions({ page: "to_be", locale: "ru", bank: [] });
  const builds = first.filter((q) => q.kind === "build");
  const past = new Map(first.map((q) => [q.key, true]));
  past.set(builds[0]!.key, false);
  for (let i = 0; i < 5; i++) {
    const again = await makeQuestions({ page: "to_be", locale: "ru", bank: [], past });
    expect(again.map((q) => q.key)).toContain(builds[0]!.key);
  }
});

it("skips mistakes that depend on context and cleans up variants", () => {
  const m = (wrong: string, right: string) => ({ wrong, right, explanation: "" });
  expect(usableMistakes([m("Yes, I can swim. (как краткий ответ)", "Yes, I can."), m("I have 20 years.", "I am 20 (years old)."), m("I don't have no time.", "I don't have any time. / I have no time.")])).toEqual([
    m("I have 20 years.", "I am 20."),
    m("I don't have no time.", "I don't have any time."),
  ]);
});

it("adds wrong words to the tiles and never leaves the sentence in order", () => {
  for (let i = 0; i < 30; i++) {
    const tiles = buildTiles("She is a doctor.", ["was"], Math.random);
    expect(tiles).toHaveLength(6);
    expect(tiles.slice(0, 4).join(" ")).not.toBe("She is a doctor.");
    const extra = tiles.map(bare).filter((w) => !["she", "is", "a", "doctor"].includes(w));
    expect(buildTiles("They like tea.", ["i'm"], () => 0.5)).toContain("I'm");
    expect(extra.every((w) => ["are", "am", "an", "was"].includes(w))).toBe(true);
  }
});

it("picks plain sentences for building", () => {
  expect(isBuildable("She is a doctor.")).toBe(true);
  for (const bad of ["Yes.", "S + V + O.", "Are you happy? Yes, I am.", "he is here now", "I am (not) here."]) expect(isBuildable(bad), bad).toBe(false);
  expect(shuffle([1, 2, 3], () => 0).sort()).toEqual([1, 2, 3]);
  expect(normalizeAnswer("She is a doctor.")).toBe("she is a doctor");
});

import type { Db } from "@/lib/db/client";
import { getUserLevel } from "@/modules/words/service";
import { rng } from "@/modules/translation-tenses/simulated-learner";
import { createTestDb, createTestUser } from "../../../tests/helpers/db";
import { chance, estimateLevel, nextLevels, type Outcome } from "./estimate";
import { GAP, getLevelItem, LEVEL_ITEMS } from "./items";
import { CEFR_LEVELS, isCefrLevel, tensesForLevel } from "./levels";
import { answerLevelQuestion, getTestedLevel, LEVEL_TEST_LENGTH, startLevelTest } from "./service";
import type { LevelTestState } from "./types";

describe("questions", () => {
  it("have one gap, four different options and enough items per level", () => {
    for (const i of LEVEL_ITEMS) {
      expect(i.text.split(GAP), i.id).toHaveLength(2);
      expect(new Set([i.answer, ...i.wrong]).size, i.id).toBe(4);
    }
    for (const level of CEFR_LEVELS) expect(LEVEL_ITEMS.filter((i) => i.level === level)).toHaveLength(8);
    expect(new Set(LEVEL_ITEMS.map((i) => i.text)).size).toBe(LEVEL_ITEMS.length);
  });
});

describe("estimate", () => {
  it("finds the level of simulated learners, off by one at most almost always", () => {
    const random = rng(7);
    const runs = 400;
    for (const learner of CEFR_LEVELS) {
      let near = 0;
      let exact = 0;
      for (let r = 0; r < runs; r++) {
        const answers: Outcome[] = [];
        for (let i = 0; i < LEVEL_TEST_LENGTH; i++) {
          const level = nextLevels(answers)[0]!;
          answers.push({ level, correct: random() < chance(learner, level) });
        }
        const off = Math.abs(CEFR_LEVELS.indexOf(estimateLevel(answers)) - CEFR_LEVELS.indexOf(learner));
        near += Number(off <= 1);
        exact += Number(off === 0);
      }
      if (process.env.SIM_LOG) console.log(learner, "exact", exact / runs, "within one", near / runs);
      expect(near / runs, learner).toBeGreaterThan(0.9);
    }
  });
});

it("opens more tenses with the level", () => {
  expect(tensesForLevel(null)).toHaveLength(4);
  expect(tensesForLevel("A1")).toEqual(["present_simple", "present_continuous", "past_simple"]);
  expect(tensesForLevel("C2")).toHaveLength(12);
  expect(isCefrLevel("C2")).toBe(true);
  expect(isCefrLevel("D1")).toBe(false);
});

describe("a run", () => {
  let db: Db;
  beforeAll(async () => {
    db = await createTestDb();
    for (const id of ["l1", "l2", "l3"]) await createTestUser(db, id);
  });
  const byText = (text: string) => LEVEL_ITEMS.find((i) => i.text === text)!;
  async function take(userId: string, know: (text: string) => boolean) {
    let state: LevelTestState = await startLevelTest(db, { userId });
    const asked: string[] = [];
    while (state.question) {
      const item = byText(state.question.text);
      asked.push(item.id);
      state = await answerLevelQuestion(db, { userId, testId: state.id, index: state.answered, answer: know(item.text) ? item.answer : null });
    }
    return { state, asked };
  }

  it("gives C2 for a perfect run, saves the study level and never repeats a question", async () => {
    expect(await getTestedLevel(db, "l1")).toBeNull();
    const { state, asked } = await take("l1", () => true);
    expect(state.result).toEqual({ level: "C2", right: LEVEL_TEST_LENGTH, mistakes: [] });
    expect(new Set(asked).size).toBe(LEVEL_TEST_LENGTH);
    expect(await getTestedLevel(db, "l1")).toBe("C2");
    // Word lists end at C1.
    expect(await getUserLevel(db, "l1")).toBe("C1");
  });

  it("gives A1 when nothing is known, lists the mistakes, and a new run replaces the level", async () => {
    const { state } = await take("l2", () => false);
    expect(state.result).toMatchObject({ level: "A1", right: 0 });
    expect(state.result!.mistakes).toHaveLength(LEVEL_TEST_LENGTH);
    const b1 = (text: string) => ["A1", "A2", "B1"].includes(byText(text).level);
    expect((await take("l2", b1)).state.result!.level).toBe("B1");
    expect(await getTestedLevel(db, "l2")).toBe("B1");
  });

  it("continues an open test, does not leak answers and refuses strangers and repeated answers", async () => {
    const first = await startLevelTest(db, { userId: "l3" });
    expect(first.question).not.toHaveProperty("answer");
    const second = await answerLevelQuestion(db, { userId: "l3", testId: first.id, index: 0, answer: "x" });
    expect(second).toMatchObject({ answered: 1, result: null });
    expect(await startLevelTest(db, { userId: "l3" })).toEqual(second);
    await expect(answerLevelQuestion(db, { userId: "l3", testId: first.id, index: 0, answer: "x" })).rejects.toMatchObject({ code: "invalid_input" });
    await expect(answerLevelQuestion(db, { userId: "l1", testId: first.id, index: 1, answer: "x" })).rejects.toMatchObject({ code: "not_found" });
    // Yesterday's unfinished run is left behind.
    const later = await startLevelTest(db, { userId: "l3", now: new Date(Date.now() + 2 * 86_400_000) });
    expect(later.id).not.toBe(first.id);
    expect(getLevelItem("nope")).toBeUndefined();
  });
});

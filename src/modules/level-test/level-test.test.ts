import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { Db } from "@/lib/db/client";
import { levelTest } from "@/lib/db/schema";
import { isGrammarPageId } from "@/modules/grammar/catalog";
import { rng } from "@/modules/translation-tenses/simulated-learner";
import { getUserLevel } from "@/modules/words/service";
import { createTestDb, createTestUser } from "../../../tests/helpers/db";
import { TALK_RECORDINGS, TALKS, transcript } from "./bank/talks";
import { chance, levelAt, measure } from "./ability";
import { compareDictation, grade } from "./grade";
import { getLevelItem, LEVEL_ITEMS, type LevelItem } from "./items";
import { CEFR_LEVELS, isCefrLevel, tensesForLevel } from "./levels";
import { LEVEL_TEST_LENGTH, nextItem, outcomesOf, type Step } from "./plan";
import { answerLevelQuestion, getLastResult, getTestedLevel, startLevelTest } from "./service";
import { GAP, SKILLS, type Skill } from "./skills";
import type { LevelTask, LevelTestState } from "./types";

const item = (id: string) => getLevelItem(id)!;

describe("tasks", () => {
  it("are complete: unique, gradable, with every pool filled at every level", () => {
    expect(new Set(LEVEL_ITEMS.map((i) => i.id)).size).toBe(LEVEL_ITEMS.length);
    for (const i of LEVEL_ITEMS) {
      expect(grade(i, i.answer), i.id).toBe(1);
      if (i.kind === "choice") expect(new Set([i.answer, ...i.wrong]).size, i.id).toBe(4);
      if (i.skill === "language" || i.kind === "cloze" || i.kind === "rewrite") expect(i.text.split(GAP), i.id).toHaveLength(2);
      if (i.topic) expect(isGrammarPageId(i.topic), i.id).toBe(true);
      if (i.proof) expect((i.passage ?? i.clip)!.text, i.id).toContain(i.proof);
    }
    const pools = { grammar: 8, vocabulary: 8, passage: 6, clip: 5, talk: 6, dictation: 3, cloze: 4, rewrite: 4 };
    for (const level of CEFR_LEVELS)
      for (const [pool, n] of Object.entries(pools)) expect(LEVEL_ITEMS.filter((i) => i.level === level && i.pool === pool), `${level} ${pool}`).toHaveLength(n);
  });

  it("have a recording for every clip and no recording without one", () => {
    const files = LEVEL_ITEMS.flatMap((i) => (i.clip ? [`${i.clip.file}.mp3`] : []));
    expect(readdirSync("public/audio/level").filter((f) => f.endsWith(".mp3")).sort()).toEqual([...new Set(files)].sort());
    expect(existsSync("public/audio/level/CREDITS.md")).toBe(true);
  });

  it("have talks with proofs that are really said, voiced word for word", () => {
    const talks = Object.values(TALKS).flat();
    expect(new Set(talks.map((t) => t.id)).size).toBe(12);
    for (const talk of talks) {
      for (const q of talk.questions) {
        expect(transcript(talk), talk.id).toContain(q.proof);
        expect(new Set([q.answer, ...q.wrong]).size, q.text).toBe(4);
      }
      expect(TALK_RECORDINGS[talk.id]!.text).toBe(transcript(talk));
    }
    const all = talks.flatMap((t) => t.questions);
    expect(all.filter((q) => q.wrong.every((w) => w.length < q.answer.length)).length / all.length).toBeLessThan(0.35);
  });

  it("do not give the right answer away by its length", () => {
    const choices = LEVEL_ITEMS.filter((i) => i.kind === "choice" && i.skill !== "language");
    const longest = choices.filter((i) => i.wrong.every((w) => w.length < i.answer.length));
    expect(longest.length / choices.length).toBeLessThan(0.35);
  });

  it("stay on the server: nothing that runs in the browser imports them", () => {
    for (const f of readdirSync("src/modules/level-test/ui").filter((f) => !f.includes(".test.")))
      expect(readFileSync(`src/modules/level-test/ui/${f}`, "utf8"), f).not.toMatch(/from "\.\.\/(items|bank|plan|ability|service|grade)/);
  });
});

describe("grading", () => {
  it("accepts contractions, variants and the whole sentence, but not a wrong form", () => {
    const not = item("w-a1-1");
    for (const a of ["is not", "isn't", "isn\u2019t", "'s not", "He's not happy.", "He isn't happy"]) expect(grade(not, a), a).toBe(1);
    expect(grade(not, "not is")).toBe(0);
    expect(grade(item("w-b1-1"), "was build")).toBe(0);
    expect(grade(item("w-b1-3"), "\u2019ve been working")).toBe(1);
    expect(grade(item("c-a1-3"), " what ")).toBe(1);
    expect(grade(not, null)).toBe(0);
    expect(grade(not, "  ")).toBe(0);
  });

  it("scores a dictation by words: slips cost little, half of the words is worth nothing", () => {
    const said = "The Amazon is also the widest river on Earth, at times six miles wide.";
    expect(compareDictation(said, "the amazon is also the widest river on earth at times 6 miles wide").score).toBe(1);
    const slip = compareDictation(said, "The Amazon is also the widesst river on Earth, at times six miles wide");
    expect(slip.score).toBeGreaterThan(0.95);
    expect(slip.marks.every(Boolean)).toBe(true);
    const missed = compareDictation(said, "The Amazon is the widest river on Earth, at time six miles wide");
    expect(missed.marks.flatMap((ok, i) => (ok ? [] : [i]))).toEqual([3, 10]);
    expect(missed.score).toBeGreaterThan(0.6);
    expect(compareDictation(said, "The Amazon is a river").score).toBe(0);
    // Hyphens and dashes only separate words.
    expect(compareDictation("Its all-pervading power", "its all pervading power")).toEqual({ score: 1, marks: [true, true, true, true] });
  });
});

/** Takes the whole test the way a learner with the given skills would. */
function simulate(ability: Record<Skill, number>, random: () => number, error: () => number) {
  const steps: Step[] = [];
  for (let i = nextItem(steps, new Set(), random); i; i = nextItem(steps, new Set(), random))
    steps.push({ item: i, score: Number(random() < chance(ability[i.skill], { ...i, difficulty: i.difficulty + error() })) });
  return { steps, result: measure(outcomesOf(steps)) };
}

describe("measuring", () => {
  it("finds the level of learners with uneven skills although the difficulty of tasks is known only roughly", () => {
    const random = rng(11);
    const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    const runs = 60;
    let exact = 0;
    let near = 0;
    let promised = 0;
    let length = 0;
    for (let level = 0; level < 6; level++) {
      for (let r = 0; r < runs; r++) {
        const offsets = SKILLS.map(() => gauss() * 0.5);
        const mean = offsets.reduce((a, b) => a + b) / SKILLS.length;
        const general = level + random();
        const ability = Object.fromEntries(SKILLS.map((s, i) => [s, general + offsets[i]! - mean])) as Record<Skill, number>;
        const { steps, result } = simulate(ability, random, () => gauss() * 0.4);
        const off = Math.abs(CEFR_LEVELS.indexOf(result.level) - level);
        exact += Number(off === 0);
        near += Number(off <= 1);
        promised += Math.max(...result.levels);
        length += steps.length;
      }
    }
    const n = runs * 6;
    if (process.env.SIM_LOG) console.log({ exact: exact / n, near: near / n, promised: promised / n, length: length / n });
    expect(exact / n).toBeGreaterThan(0.72);
    expect(near / n).toBeGreaterThan(0.99);
    // The certainty shown to the learner is honest.
    expect(Math.abs(promised / n - exact / n)).toBeLessThan(0.07);
  });

  it("tells the skills apart and lets them support each other", () => {
    const ask = (skill: Skill, level: string, score: number) => LEVEL_ITEMS.filter((i) => i.skill === skill && i.level === level).slice(0, 6).map((i) => ({ item: i, score }));
    const { skills } = measure([...ask("reading", "B2", 1), ...ask("writing", "A2", 0)]);
    expect(skills.reading! - skills.writing!).toBeGreaterThan(1);
    expect(skills.listening).toBeUndefined();
    const alone = measure(ask("writing", "A2", 0)).skills.writing!;
    expect(skills.writing!).toBeGreaterThan(alone);
    expect([levelAt(-1), levelAt(2.4), levelAt(9)]).toEqual(["A1", "B1", "C2"]);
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
    for (const id of ["l1", "l2", "l3", "l4", "l5"]) await createTestUser(db, id);
  });
  /** Finds the task the way a person would: by what is on the screen. */
  const recognise = (task: LevelTask): LevelItem =>
    LEVEL_ITEMS.find((i) => (task.audio ? task.audio.includes(i.clip?.file ?? "-") && (!task.talk || i.text === task.text) : i.text === task.text && i.passage?.title === task.passage?.title && i.given === task.given))!;
  async function take(userId: string, know: (i: LevelItem) => boolean, skipListening = false) {
    let state: LevelTestState = await startLevelTest(db, { userId });
    const asked: LevelItem[] = [];
    while (state.task) {
      const i = recognise(state.task);
      asked.push(i);
      const skip = skipListening && i.skill === "listening";
      state = await answerLevelQuestion(db, { userId, testId: state.id, index: state.answered, answer: know(i) ? i.answer : null, skip });
    }
    return { state, asked };
  }

  it("gives C2 for a perfect run with all four skills, saves the study level and never repeats a task", async () => {
    expect(await getTestedLevel(db, "l1")).toBeNull();
    expect(await getLastResult(db, "l1")).toBeNull();
    const { state, asked } = await take("l1", () => true);
    expect(state.result).toMatchObject({ level: "C2", right: LEVEL_TEST_LENGTH, total: LEVEL_TEST_LENGTH, review: [] });
    expect(state.result!.confidence).toBeGreaterThan(0.75);
    expect(new Set(asked.map((i) => i.id)).size).toBe(asked.length);
    expect(new Set(asked.map((i) => i.kind))).toEqual(new Set(["choice", "cloze", "rewrite", "dictation"]));
    expect(await getTestedLevel(db, "l1")).toBe("C2");
    // Word lists end at C1.
    expect(await getUserLevel(db, "l1")).toBe("C1");
  });

  it("gives A1 when nothing is known, explains every mistake, and a new run replaces the level", async () => {
    const { state, asked } = await take("l2", () => false);
    expect(state.result).toMatchObject({ level: "A1", right: 0 });
    expect(state.result!.review).toHaveLength(asked.length);
    for (const r of state.result!.review) {
      expect(r.yours, r.id).toBeNull();
      expect(r.topic ?? r.gloss ?? r.proof ?? r.transcript, r.id).toBeTruthy();
    }
    // The mistakes are still there when the learner comes back.
    expect(await getLastResult(db, "l2")).toEqual(state.result);
    const again = await take("l2", (i) => ["A1", "A2", "B1"].includes(i.level));
    expect(again.state.result!.level).toBe("B1");
    expect(await getTestedLevel(db, "l2")).toBe("B1");
  });

  it("continues an open test, does not leak answers and refuses strangers and repeated answers", async () => {
    const first = await startLevelTest(db, { userId: "l3" });
    expect(first.task).not.toHaveProperty("answer");
    const second = await answerLevelQuestion(db, { userId: "l3", testId: first.id, index: 0, answer: "x" });
    expect(second).toMatchObject({ answered: 1, result: null });
    expect(await startLevelTest(db, { userId: "l3" })).toEqual(second);
    await expect(answerLevelQuestion(db, { userId: "l3", testId: first.id, index: 0, answer: "x" })).rejects.toMatchObject({ code: "invalid_input" });
    await expect(answerLevelQuestion(db, { userId: "l1", testId: first.id, index: 1, answer: "x" })).rejects.toMatchObject({ code: "not_found" });
    await expect(answerLevelQuestion(db, { userId: "l3", testId: first.id, index: 1, answer: null, skip: true })).rejects.toMatchObject({ code: "invalid_input" });
    // Yesterday's unfinished run is left behind.
    const later = await startLevelTest(db, { userId: "l3", now: new Date(Date.now() + 2 * 86_400_000) });
    expect(later.id).not.toBe(first.id);
    expect(getLevelItem("nope")).toBeUndefined();
  });

  it("can be taken without sound: listening is left out, not failed", async () => {
    const { state, asked } = await take("l4", (i) => ["A1", "A2", "B1", "B2"].includes(i.level), true);
    expect(asked.filter((i) => i.skill === "listening")).toHaveLength(1);
    expect(state.result!.skills.find((s) => s.skill === "listening")).toEqual({ skill: "listening", position: null, level: null });
    expect(state.result!.level).toBe("B2");
    expect(state.result!.review.every((r) => r.skill !== "listening")).toBe(true);
  });

  it("never sends the words of a dictation before the answer", async () => {
    let state = await startLevelTest(db, { userId: "l5" });
    let heard = 0;
    while (state.task) {
      const i = recognise(state.task);
      if (state.task.kind === "dictation") {
        heard++;
        expect(JSON.stringify(state)).not.toContain(i.answer);
      }
      state = await answerLevelQuestion(db, { userId: "l5", testId: state.id, index: state.answered, answer: i.kind === "dictation" ? i.answer.split(" ").slice(1).join(" ") : i.answer });
    }
    expect(heard).toBeGreaterThanOrEqual(2);
    const dictation = state.result!.review.find((r) => r.kind === "dictation")!;
    expect(dictation.marks![0]).toBe(false);
    expect(dictation.marks!.slice(1).every(Boolean)).toBe(true);
  });

  it("still shows results of the first version of the test", async () => {
    await createTestUser(db, "old");
    const items = ["a1-1", "a2-1", "b1-1"].map((id, n) => ({ id, options: [], correct: n < 2 }));
    await db.insert(levelTest).values({ id: "old", userId: "old", items, answered: 3, level: "A2", finishedAt: new Date() });
    const result = (await getLastResult(db, "old"))!;
    expect(result).toMatchObject({ level: "A2", right: 2, total: 3 });
    expect(result.review.map((r) => [r.id, r.yours])).toEqual([["b1-1", undefined]]);
    expect(result.position).toBeGreaterThanOrEqual(1);
    expect(result.position).toBeLessThan(2);
  });
});

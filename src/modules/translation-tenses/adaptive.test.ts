import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { tensesByLearningOrder, type TenseId } from "@/modules/tenses/tenses";
import { bankItemId, type BankItem } from "./bank";
import type { AnswerEvent } from "./evidence";
import { buildLearner, targetSuccess, tenseDifficulty, type LearnerContext, type Sentence } from "./learner";
import { choose, focusOf, scoreSentences } from "./policy";
import { replaySchedule } from "./review";
import { PROFILES, rng, SimulatedLearner } from "./simulated-learner";
import { traitsOf } from "./traits";

const dir = path.join(import.meta.dirname, "../../content/bank/generated");
const bank: Sentence[] = readdirSync(dir).flatMap((f) =>
  (JSON.parse(readFileSync(path.join(dir, f), "utf8")) as BankItem[]).map((i) => ({ id: bankItemId(i), tenseId: i.tenseId, level: i.level, traits: traitsOf(i.tenseId, i.accepted[0]!) })),
);
const byId = new Map(bank.map((s) => [s.id, s]));

const at = (minutes: number) => new Date(Date.parse("2026-12-01T10:00:00Z") + minutes * 60_000);
const event = (s: Sentence, isCorrect: boolean, minute: number, extra: Partial<AnswerEvent> = {}): AnswerEvent => ({
  exerciseId: s.id,
  tenseId: s.tenseId,
  isCorrect,
  errors: isCorrect || extra.errors ? [] : [{ type: "wrong_tense", wrong: "", right: "" }],
  usedTense: isCorrect || extra.errors ? s.tenseId : null,
  createdAt: at(minute),
  ...extra,
});
const article = (right = "the") => ({ errors: [{ type: "article", wrong: "", right }] });
const model = (events: AnswerEvent[], minute = events.length, context?: LearnerContext) => buildLearner(events, byId, at(minute), context);
const next = (events: AnswerEvent[], pool: Sentence[], random: () => number, now: Date) =>
  choose(scoreSentences({ sentences: pool, byId, model: buildLearner(events, byId, now), reviews: replaySchedule(events), now }), random)!;
const picks = (events: AnswerEvent[], pool: Sentence[], n = 40) => Array.from({ length: n }, (_, seed) => next(events, pool, rng(seed), at(events.length)));
const inTense = (t: TenseId) => bank.filter((s) => s.tenseId === t);
const withArticle = inTense("past_simple").filter((s) => s.traits.trains.has("article"));

describe("traits", () => {
  it("reads the form and possible mistakes from the English answer", () => {
    const q = traitsOf("present_perfect", "Has she ever been to the theatre?");
    expect(q.form).toBe("question");
    expect([...q.trains].sort()).toEqual(["agreement", "article", "auxiliary", "preposition", "verb_form", "word_order"]);
    expect(traitsOf("present_simple", "They like tea.").trains.size).toBe(0);
    expect(traitsOf("past_simple", "I didn\u2019t go.").form).toBe("negative");
    expect(traitsOf("past_simple", "I was late.").trains.has("auxiliary")).toBe(true);
  });
});

describe("learner model", () => {
  const [a, b, c, probe] = inTense("past_simple") as [Sentence, Sentence, Sentence, Sentence];

  it("learns about the tense from tense mistakes only", () => {
    const need = (events: AnswerEvent[]) => model(events).need(probe, 0);
    const base = need([]);
    expect(need([a, b, c].map((s, i) => event(s, false, i)))).toBeGreaterThan(base + 0.1);
    // Three wrong answers, but the tense was right every time.
    expect(need(withArticle.slice(0, 3).map((s, i) => event(s, false, i, article())))).toBeLessThanOrEqual(base);
  });

  it("expects less where a weak skill is needed", () => {
    const events = withArticle.slice(0, 4).map((s, i) => event(s, false, i, article()));
    const before = model([]);
    const after = model(events);
    const plain = inTense("past_simple").find((s) => !s.traits.trains.has("article"))!;
    expect(after.predict(withArticle[5]!) / before.predict(withArticle[5]!)).toBeLessThan(0.8);
    expect(after.predict(plain)).toBeGreaterThanOrEqual(before.predict(plain) * 0.95);
  });

  it("starts from the level and from reference tests", () => {
    const [easy] = inTense("present_simple") as [Sentence];
    const [hard] = inTense("future_perfect_continuous") as [Sentence];
    expect(tenseDifficulty(hard)).toBeGreaterThan(tenseDifficulty(easy));
    expect(model([]).predict(easy)).toBeGreaterThan(model([]).predict(hard));
    expect(model([], 0, { startLevel: "B2" }).predict(hard)).toBeGreaterThan(model([]).predict(hard));
    const tested = (share: number) => model([], 0, { tests: new Map([["past_simple", share]]) }).predict(probe);
    expect(tested(1)).toBeGreaterThan(model([]).predict(probe));
    expect(tested(0.2)).toBeLessThan(model([]).predict(probe));
  });

  it("notices a repeated mistake with its exact word, but not a single slip", () => {
    const slip = [event(withArticle[0]!, false, 0, article())];
    expect(model(slip).patterns).toEqual([]);
    expect(model([...slip, event(withArticle[1]!, false, 1, article())]).patterns).toMatchObject([{ kind: "error", type: "article", count: 2, cues: ["the"] }]);
  });

  it("lets a mistake go once it is used right, says so, and forgets it over time", () => {
    const habit = [0, 1].map((i) => event(withArticle[i]!, false, i, article()));
    // Articles are right now, even though the answers still fail on something else.
    const fixed = [...habit, ...[2, 3, 4, 5, 6].map((i) => event(withArticle[i]!, false, i, { errors: [{ type: "spelling", wrong: "", right: "" }] }))];
    expect(model(fixed)).toMatchObject({ patterns: [], fixed: [{ kind: "error", type: "article" }] });
    // Fading away without practice is not an achievement.
    expect(model(habit, 60 * 24 * 40)).toMatchObject({ patterns: [], fixed: [] });
  });

  it("counts both directions of a tense mix-up as one pair", () => {
    const [ps] = inTense("past_simple") as [Sentence];
    const [pp] = inTense("present_perfect") as [Sentence];
    const { patterns } = model([event(ps, false, 0, { usedTense: "present_perfect" }), event(pp, false, 1, { usedTense: "past_simple" })]);
    expect(patterns).toMatchObject([{ kind: "confusion", tenses: ["past_simple", "present_perfect"], count: 2 }]);
    expect(focusOf(patterns, ["future_simple"])).toEqual([]);
    expect(focusOf(patterns, ["past_simple"])).toHaveLength(1);
  });

  it("aims for easier sentences after failures and harder ones on a streak, within the session", () => {
    const run = (results: boolean[]) => results.map((isCorrect, i) => ({ isCorrect, createdAt: at(-i) }));
    expect(targetSuccess(run([false, false, false]), at(1))).toBeGreaterThan(targetSuccess(run([true]), at(1)));
    expect(targetSuccess(run([true, true, true, true, true, true]), at(1))).toBeLessThan(targetSuccess(run([true]), at(1)));
    expect(targetSuccess(run([false, false, false]), at(60 * 24))).toBe(targetSuccess([], at(1)));
  });
});

describe("choice", () => {
  it("still tells sentences apart for a learner who is weak in everything", () => {
    const types = ["article", "preposition", "agreement", "auxiliary", "verb_form", "word_order"];
    const m = model(inTense("past_simple").slice(0, 12).map((s, i) => event(s, false, i, { usedTense: null, errors: ["wrong_tense", ...types].map((type) => ({ type, wrong: "", right: "" })) })));
    const needs = inTense("past_simple").map((s) => ({ skills: s.traits.trains.size, need: m.need(s) }));
    const mean = (n: number) => needs.filter((x) => x.skills === n).reduce((sum, x, _, all) => sum + x.need / all.length, 0);
    expect(mean(4)).toBeGreaterThan(mean(2) + 0.2);
  });

  it("repeats at most about one sentence in eight while there are new ones", () => {
    const pool = inTense("past_simple");
    const done = pool.slice(0, 30).map((s, i) => event(s, i % 2 === 0, i));
    const again = event(pool[1]!, true, 30);
    // Everything answered is due by now, but one of the latest answers was already a repeat.
    const now = at(60 * 24 * 3);
    const chosen = Array.from({ length: 40 }, (_, seed) => next([...done, again], pool, rng(seed), now));
    expect(chosen.filter((p) => p.reason.kind === "retry" || p.reason.kind === "review").length).toBeLessThan(5);
  });

  it("brings a failed sentence back after a few others, not at once", () => {
    const pool = inTense("past_simple");
    const [failed, ...rest] = pool as [Sentence, ...Sentence[]];
    const events = [event(failed, false, 0)];
    expect(picks(events, pool).some((p) => p.sentence.id === failed.id)).toBe(false);
    const retries = picks([...events, ...rest.slice(0, 4).map((s, i) => event(s, true, i + 1))], pool).filter((p) => p.sentence.id === failed.id);
    expect(retries.length).toBeGreaterThan(10);
    expect(retries[0]!.reason).toEqual({ kind: "retry" });
  });

  it("practises a missed article more often", () => {
    const right = inTense("present_simple").filter((s) => !s.traits.trains.has("article")).slice(0, 5);
    const history = (extra: Partial<AnswerEvent>) => [...withArticle.slice(0, 3).map((s, i) => event(s, false, i, extra)), ...right.map((s, i) => event(s, true, 3 + i))];
    const share = (list: ReturnType<typeof picks>) => list.filter((p) => p.sentence.traits.words.has("the")).length / list.length;
    const misspelled = picks(history({ errors: [{ type: "spelling", wrong: "", right: "" }] }), bank);
    expect(share(picks(history(article()), bank))).toBeGreaterThan(share(misspelled));
    expect(share(picks(history(article()), bank))).toBeGreaterThan(0.7);
  });

  it("starts a newcomer with sentences of a fitting difficulty", () => {
    const first = picks([], bank).map((p) => model([]).predict(p.sentence));
    expect(Math.min(...first)).toBeGreaterThan(0.6);
  });

  it("offers something the learner can do after failures in a row", () => {
    const events = inTense("past_perfect").slice(0, 3).map((s, i) => event(s, false, i));
    const m = model(events);
    const mean = (xs: number[]) => xs.reduce((x, y) => x + y, 0) / xs.length;
    expect(mean(picks(events, bank).map((p) => m.predict(p.sentence)))).toBeGreaterThan(mean(bank.map(m.predict)) + 0.1);
  });
});

/** Four days of 25 answers: how much more of the bank would the learner get right afterwards? */
async function study(policy: "adaptive" | "random") {
  const tenses = tensesByLearningOrder().slice(0, 6).map((t) => t.id);
  const pool = bank.filter((s) => tenses.includes(s.tenseId));
  let gain = 0;
  let longestFailure = 0;
  let different = 0;
  let beginnerGain = 0;
  const seeds = 8;
  for (const profile of PROFILES) {
    for (let seed = 1; seed <= seeds; seed++) {
      // Long computation: let the test worker answer the runner in between.
      await new Promise((r) => setImmediate(r));
      const random = rng(seed * 77);
      const learner = new SimulatedLearner(profile, rng(seed));
      const before = learner.exam(pool);
      const events: AnswerEvent[] = [];
      let failures = 0;
      let longest = 0;
      for (let day = 0; day < 4; day++) {
        for (let i = 0; i < 25; i++) {
          const now = at(day * 24 * 60 + i);
          const s = policy === "random" ? pool[Math.floor(random() * pool.length)]! : next(events, pool, random, now).sentence;
          const e = learner.answer(s, now);
          events.push(e);
          failures = e.isCorrect ? 0 : failures + 1;
          longest = Math.max(longest, failures);
        }
        learner.sleep();
      }
      const learned = learner.exam(pool) - before;
      gain += learned;
      if (profile.name === "beginner") beginnerGain += learned / seeds;
      longestFailure += longest;
      different += new Set(events.map((e) => e.exerciseId)).size;
    }
  }
  const n = PROFILES.length * seeds;
  return { gain: gain / n, longestFailure: longestFailure / n, different: different / n, beginnerGain };
}

it("teaches simulated learners more than random choice, without longer failure streaks and with enough variety", { timeout: 120_000 }, async () => {
  const smart = await study("adaptive");
  const plain = await study("random");
  if (process.env.SIM_LOG) console.log(smart, plain);
  expect(smart.gain).toBeGreaterThan(plain.gain * 1.08);
  // A beginner fails often: comfort and repeats must not take the place of learning.
  expect(smart.beginnerGain).toBeGreaterThan(plain.beginnerGain);
  // Close to random by this measure on so few learners: guard against a real regression, not noise.
  expect(smart.longestFailure).toBeLessThan(plain.longestFailure * 1.1);
  expect(smart.different).toBeGreaterThan(65);
});

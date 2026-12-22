import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { tensesByLearningOrder, type TenseId } from "@/modules/tenses/tenses";
import { bankItemId, type BankItem } from "./bank";
import { buildLearner, difficulty, targetSuccess, type AnswerEvent, type Sentence } from "./learner";
import { choose, focusOf, matches, scoreSentences } from "./policy";
import { replaySchedule } from "./review";
import type { ErrorType } from "./schema";
import { traitsOf } from "./traits";

const dir = path.join(import.meta.dirname, "../../content/bank/generated");
const bank: Sentence[] = readdirSync(dir).flatMap((f) =>
  (JSON.parse(readFileSync(path.join(dir, f), "utf8")) as BankItem[]).map((i) => ({ id: bankItemId(i), tenseId: i.tenseId, level: i.level, traits: traitsOf(i.tenseId, i.accepted[0]!) })),
);
const byId = new Map(bank.map((s) => [s.id, s]));

function rng(seed: number) {
  let x = seed;
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const T0 = Date.parse("2026-12-01T10:00:00Z");
const at = (minutes: number) => new Date(T0 + minutes * 60_000);
const event = (s: Sentence, isCorrect: boolean, minute: number, extra: Partial<AnswerEvent> = {}): AnswerEvent => ({
  exerciseId: s.id,
  tenseId: s.tenseId,
  isCorrect,
  errorTypes: [],
  confusedWith: null,
  createdAt: at(minute),
  ...extra,
});
const next = (events: AnswerEvent[], pool: Sentence[], random: () => number, minute: number) => {
  const now = at(minute);
  const model = buildLearner(events, byId, now);
  return { picked: choose(scoreSentences({ sentences: pool, byId, model, reviews: replaySchedule(events), now }), random)!, model };
};
const inTense = (t: TenseId) => bank.filter((s) => s.tenseId === t);

describe("traits", () => {
  it("reads the form and possible mistakes from the English answer", () => {
    const q = traitsOf("present_perfect", "Has she ever been to the theatre?");
    expect(q.form).toBe("question");
    expect([...q.trains].sort()).toEqual(["agreement", "article", "auxiliary", "preposition", "verb_form", "word_order"]);
    const plain = traitsOf("present_simple", "They like tea.");
    expect(plain.form).toBe("affirmative");
    expect(plain.trains.size).toBe(0);
    expect(traitsOf("past_simple", "I didn\u2019t go.").form).toBe("negative");
  });
});

describe("learner model", () => {
  it("lowers the expected success after mistakes in a tense and raises it after correct answers", () => {
    const [a, b, c, probe] = inTense("past_simple") as [Sentence, Sentence, Sentence, Sentence];
    const base = buildLearner([], byId, at(0)).predict(probe);
    const wrong = [a, b, c].map((s, i) => event(s, false, i));
    const right = [a, b, c].map((s, i) => event(s, true, i));
    expect(buildLearner(wrong, byId, at(3)).predict(probe)).toBeLessThan(base - 0.1);
    expect(buildLearner(right, byId, at(3)).predict(probe)).toBeGreaterThan(base);
  });

  it("expects less from harder sentences and starts from the learner's level", () => {
    const [easy] = inTense("present_simple") as [Sentence];
    const [hard] = inTense("future_perfect_continuous") as [Sentence];
    expect(difficulty(hard)).toBeGreaterThan(difficulty(easy));
    const model = buildLearner([], byId, at(0));
    expect(model.predict(easy)).toBeGreaterThan(model.predict(hard));
    expect(buildLearner([], byId, at(0), "B2").predict(hard)).toBeGreaterThan(model.predict(hard));
  });

  it("notices a repeated mistake but not a single slip", () => {
    const s = inTense("past_simple").filter((x) => x.traits.trains.has("article"));
    const slip = [event(s[0]!, false, 0, { errorTypes: ["article"] })];
    expect(buildLearner(slip, byId, at(1)).patterns).toEqual([]);
    const habit = [...slip, event(s[1]!, false, 1, { errorTypes: ["article", "spelling"] })];
    expect(buildLearner(habit, byId, at(2)).patterns).toMatchObject([{ kind: "error", type: "article", count: 2 }]);
  });

  it("lets a mistake go once the learner gets such sentences right, or after a long time", () => {
    const s = inTense("past_simple").filter((x) => x.traits.trains.has("article"));
    const habit = [0, 1].map((i) => event(s[i]!, false, i, { errorTypes: ["article"] }));
    const fixed = [...habit, ...[2, 3, 4].map((i) => event(s[i]!, true, i))];
    expect(buildLearner(fixed, byId, at(5)).patterns).toEqual([]);
    expect(buildLearner(habit, byId, at(60 * 24 * 40)).patterns).toEqual([]);
  });

  it("counts both directions of a tense mix-up as one pair", () => {
    const [ps] = inTense("past_simple") as [Sentence];
    const [pp] = inTense("present_perfect") as [Sentence];
    const { patterns } = buildLearner(
      [event(ps, false, 0, { confusedWith: "present_perfect" }), event(pp, false, 1, { confusedWith: "past_simple" })],
      byId,
      at(2),
    );
    expect(patterns).toMatchObject([{ kind: "confusion", tenses: ["past_simple", "present_perfect"], count: 2 }]);
    expect(focusOf(patterns, ["future_simple"])).toEqual([]);
    expect(focusOf(patterns, ["past_simple"])).toHaveLength(1);
  });

  it("aims for easier sentences after failures and harder ones on a streak, within the session", () => {
    const run = (results: boolean[]) => results.map((isCorrect, i) => ({ isCorrect, createdAt: at(-i) }));
    const now = at(1);
    expect(targetSuccess(run([false, false, false]), now)).toBeGreaterThan(targetSuccess(run([true]), now));
    expect(targetSuccess(run([true, true, true, true, true, true]), now)).toBeLessThan(targetSuccess(run([true]), now));
    expect(targetSuccess(run([false, false, false]), at(60 * 24))).toBe(targetSuccess([], now));
  });
});

describe("policy", () => {
  it("brings a failed sentence back after a few others, not at once", () => {
    const pool = inTense("past_simple");
    const [failed, ...rest] = pool as [Sentence, ...Sentence[]];
    const events = [event(failed, false, 0)];
    for (let seed = 0; seed < 20; seed++) expect(next(events, pool, rng(seed), 1).picked.sentence.id).not.toBe(failed.id);
    const later = [...events, ...rest.slice(0, 4).map((s, i) => event(s, true, i + 1))];
    const picks = Array.from({ length: 20 }, (_, seed) => next(later, pool, rng(seed), 6).picked);
    const retries = picks.filter((p) => p.sentence.id === failed.id);
    expect(retries.length).toBeGreaterThan(10);
    expect(retries[0]!.reason).toEqual({ kind: "retry" });
  });

  it("practises a pair of tenses the learner mixes up, with breaks", () => {
    const pp = inTense("present_perfect");
    const easy = inTense("present_simple");
    const mixUps = [0, 1, 2].map((i) => event(pp[i]!, false, i, { confusedWith: "past_simple" }));
    const share = (events: AnswerEvent[]) => {
      const picks = Array.from({ length: 40 }, (_, seed) => next(events, bank, rng(seed), 10).picked.sentence.tenseId);
      return picks.filter((t) => t === "past_simple" || t === "present_perfect").length / picks.length;
    };
    expect(share([...mixUps, event(easy[0]!, true, 3), event(easy[1]!, true, 4)])).toBeGreaterThan(0.7);
    // Four in a row on the same mistake: time for something else.
    expect(share([...mixUps, event(inTense("past_simple")[0]!, false, 3, { confusedWith: "present_perfect" })])).toBeLessThan(0.7);
  });
});

/** A learner with a hidden weak spot. Practising the weak spot slowly fixes it, as with real people. */
function simulate(policy: "adaptive" | "random", weak: ErrorType, seed: number, answers = 60) {
  const random = rng(seed);
  const tenses = tensesByLearningOrder().slice(0, 6).map((t) => t.id);
  const pool = bank.filter((s) => tenses.includes(s.tenseId));
  const pattern = { kind: "error", type: weak, strength: 1, count: 2 } as const;
  const events: AnswerEvent[] = [];
  let weakness = 0.7;
  let drilled = 0;
  let mistakes = 0;
  for (let i = 0; i < answers; i++) {
    const s = policy === "random" ? pool[Math.floor(random() * pool.length)]! : next(events, pool, random, i).picked.sentence;
    const risky = matches(pattern, s);
    const slip = risky && random() < weakness;
    const other = random() < 0.1;
    if (risky) {
      drilled++;
      weakness *= 0.96;
    }
    if (slip) mistakes++;
    events.push(event(s, !slip && !other, i, { errorTypes: slip ? [weak] : other ? ["vocabulary"] : [] }));
  }
  return { drilled, weakness, mistakes, unique: new Set(events.map((e) => e.exerciseId)).size, tenses: new Set(events.map((e) => e.tenseId)).size };
}

describe("simulated learners", () => {
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  it.each(["article", "agreement", "word_order"] as const)("practises a hidden %s weakness more than random choice, without getting stuck on it", (weak) => {
    const seeds = Array.from({ length: 12 }, (_, i) => i + 1);
    const smart = seeds.map((s) => simulate("adaptive", weak, s));
    const plain = seeds.map((s) => simulate("random", weak, s));
    const report = { weak, smart: mean(smart.map((r) => r.drilled)), random: mean(plain.map((r) => r.drilled)), left: mean(smart.map((r) => r.weakness)), leftRandom: mean(plain.map((r) => r.weakness)), unique: mean(smart.map((r) => r.unique)), tenses: mean(smart.map((r) => r.tenses)) };
    if (process.env.SIM_LOG) console.log(JSON.stringify(report));
    expect(report.smart).toBeGreaterThan(report.random * 1.25);
    expect(report.left).toBeLessThan(report.leftRandom);
    expect(report.unique).toBeGreaterThan(25);
    expect(report.tenses).toBeGreaterThanOrEqual(3);
  });
});

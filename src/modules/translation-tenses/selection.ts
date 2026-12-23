import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { attempt, exercise, topicTest, user } from "@/lib/db/schema";
import type { Locale } from "@/i18n/locales";
import { isTenseId, TENSE_IDS, type TenseId } from "@/modules/tenses/tenses";
import type { AnswerEvent } from "./evidence";
import { answerStart, findMarker, type Hints } from "./hints";
import { buildLearner, type Fixed, type Pattern, type Sentence } from "./learner";
import { choose, focusOf, scoreSentences, type PickReason } from "./policy";
import { eventColumns, HISTORY_LIMIT, replaySchedule } from "./review";
import { TRAINER_TYPE } from "./service";
import { traitsOf } from "./traits";

export interface NextExercise {
  id: string;
  tenseId: string;
  level: string;
  sourceText: string;
  /** Why the trainer chose this sentence. */
  reason: PickReason;
  hints: Hints;
}

export interface NextStep {
  exercise: NextExercise | null;
  /** Recurring mistakes the trainer is working on now. */
  focus: Pattern[];
  /** Mistakes that were recurring lately and are gone. */
  fixed: Fixed[];
}

interface BankSentence extends Sentence {
  sourceRu: string;
  sourceUk: string;
  /** First words of the answer, for the last hint. */
  start: string;
}

/** The bank changes only on import: one copy per process, refreshed now and then. */
const BANK_TTL_MS = 5 * 60_000;
const banks = new WeakMap<Db, { at: number; byId: Map<string, BankSentence> }>();

async function loadBank(db: Db): Promise<Map<string, BankSentence>> {
  const cached = banks.get(db);
  if (cached && Date.now() - cached.at < BANK_TTL_MS) return cached.byId;
  const rows = await db
    .select({
      id: exercise.id,
      tenseId: exercise.tenseId,
      level: exercise.level,
      sourceRu: exercise.sourceRu,
      sourceUk: exercise.sourceUk,
      accepted: exercise.acceptedAnswers,
    })
    .from(exercise)
    .where(and(eq(exercise.type, TRAINER_TYPE), eq(exercise.status, "approved")));
  const byId = new Map<string, BankSentence>();
  for (const { accepted, tenseId, ...row } of rows) {
    if (isTenseId(tenseId)) byId.set(row.id, { ...row, tenseId, start: answerStart(accepted), traits: traitsOf(tenseId, accepted[0] ?? "") });
  }
  if (byId.size) banks.set(db, { at: Date.now(), byId });
  return byId;
}

async function loadAnswers(db: Db, userId: string): Promise<AnswerEvent[]> {
  const rows = await db.select(eventColumns).from(attempt).where(eq(attempt.userId, userId)).orderBy(desc(attempt.createdAt)).limit(HISTORY_LIMIT);
  return rows.reverse().map(({ errorTypes, errorWrong, errorRight, hinted, gaveUp, ...row }) => ({
    ...row,
    hinted: hinted ?? false,
    gaveUp: gaveUp ?? false,
    errors: (errorTypes ?? []).map((type, i) => ({ type, wrong: errorWrong?.[i] ?? "", right: errorRight?.[i] ?? "" })),
  }));
}

/** Share of right answers in the latest finished test of every tense. */
async function loadTestShares(db: Db, userId: string): Promise<Map<string, number>> {
  const rows = await db
    .select({ page: topicTest.pageId, results: topicTest.results })
    .from(topicTest)
    .where(and(eq(topicTest.userId, userId), isNotNull(topicTest.finishedAt), inArray(topicTest.pageId, [...TENSE_IDS])))
    .orderBy(asc(topicTest.finishedAt));
  return new Map(rows.filter((r) => r.results.length).map((r) => [r.page, r.results.filter(Boolean).length / r.results.length]));
}

/** The next sentence for this learner, chosen from everything known up to the last answer. */
export async function pickNextExercise(
  db: Db,
  params: {
    userId: string;
    tenseIds: readonly TenseId[];
    locale: Locale;
    /** Sentences just shown, the one on the screen last: not served again while there are others. */
    excludeIds?: readonly string[];
    random?: () => number;
    now?: Date;
  },
): Promise<NextStep> {
  const now = params.now ?? new Date();
  if (params.tenseIds.length === 0) return { exercise: null, focus: [], fixed: [] };

  const [bank, answers, tests, [profile]] = await Promise.all([
    loadBank(db),
    loadAnswers(db, params.userId),
    loadTestShares(db, params.userId),
    db.select({ level: user.englishLevel }).from(user).where(eq(user.id, params.userId)).limit(1),
  ]);
  const model = buildLearner(answers, bank, now, { startLevel: profile?.level, tests });
  const allowed = [...bank.values()].filter((s) => params.tenseIds.includes(s.tenseId));
  const shown = params.excludeIds ?? [];
  const without = (ids: readonly string[]) => allowed.filter((s) => !ids.includes(s.id));
  const sentences = [without(shown), without(shown.slice(-1)), allowed].find((x) => x.length) ?? [];
  const picked = choose(
    scoreSentences({ sentences, byId: bank, model, reviews: replaySchedule(answers), now }),
    params.random ?? Math.random,
  );
  const focus = focusOf(model.patterns, params.tenseIds);
  const fixed = focusOf(model.fixed, params.tenseIds);
  if (!picked) return { exercise: null, focus, fixed };
  const row = bank.get(picked.sentence.id)!;
  const sourceText = params.locale === "uk" ? row.sourceUk : row.sourceRu;
  return {
    exercise: { id: row.id, tenseId: row.tenseId, level: row.level, sourceText, reason: picked.reason, hints: { marker: findMarker(sourceText, params.locale), start: row.start } },
    focus,
    fixed,
  };
}

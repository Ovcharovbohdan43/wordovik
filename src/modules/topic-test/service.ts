import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { exercise, referenceRead, topicTest, userTenseStats } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import type { Locale } from "@/i18n/locales";
import { isGrammarPageId, isTopicId, type GrammarPageId } from "@/modules/grammar/catalog";
import { normalizeAnswer } from "@/modules/translation-tenses/normalize";
import { TRAINER_TYPE } from "@/modules/translation-tenses/service";
import { makeQuestions, PASS_SHARE, type StoredQuestion } from "./questions";
import type { AnswerResult, PublicQuestion, TestState, TopicStatuses } from "./types";

/** An unfinished test can be continued for a day; later it starts anew. */
const RESUME_MS = 24 * 3600 * 1000;
const PAST_RUNS = 5;

export const neededToPass = (questions: number) => Math.ceil(questions * PASS_SHARE);

function toPublic(q: StoredQuestion): PublicQuestion {
  if (q.kind === "build") return { kind: q.kind, prompt: q.prompt, tiles: q.tiles };
  return q.kind === "tense" ? { kind: q.kind, tenseId: q.tenseId, options: q.options } : { kind: q.kind, options: q.options };
}

const toState = (row: { id: string; questions: unknown; results: boolean[] }): TestState => {
  const questions = row.questions as StoredQuestion[];
  return { id: row.id, questions: questions.map(toPublic), results: row.results, needed: neededToPass(questions.length) };
};

/** Continues the open test of this page or makes a new one. What went wrong before comes up again. */
export async function startTest(db: Db, params: { userId: string; page: GrammarPageId; locale: Locale; now?: Date; random?: () => number }): Promise<TestState> {
  const { userId, page, locale } = params;
  const now = params.now ?? new Date();
  const mine = and(eq(topicTest.userId, userId), eq(topicTest.pageId, page));
  const [open] = await db
    .select()
    .from(topicTest)
    .where(and(mine, eq(topicTest.locale, locale), isNull(topicTest.finishedAt), gt(topicTest.createdAt, new Date(now.getTime() - RESUME_MS))))
    .orderBy(desc(topicTest.createdAt))
    .limit(1);
  if (open) return toState(open);

  const [runs, bank] = await Promise.all([
    db.select({ questions: topicTest.questions, results: topicTest.results }).from(topicTest).where(mine).orderBy(desc(topicTest.createdAt)).limit(PAST_RUNS),
    isTopicId(page)
      ? []
      : db
          .select({ tenseId: exercise.tenseId, prompt: locale === "uk" ? exercise.sourceUk : exercise.sourceRu, accepted: exercise.acceptedAnswers })
          .from(exercise)
          .where(and(eq(exercise.type, TRAINER_TYPE), eq(exercise.status, "approved"))),
  ]);
  // Oldest first, so the newest result of a question wins.
  const past = new Map(runs.reverse().flatMap((r) => r.results.map((ok, i) => [(r.questions[i] as StoredQuestion).key, ok] as const)));
  const questions = await makeQuestions({ page, locale, bank, past, random: params.random });
  if (!questions.length) throw new AppError("not_found", "No test for this topic yet");

  const row = { id: randomUUID(), questions: questions as unknown as Record<string, unknown>[], results: [] as boolean[] };
  await db.insert(topicTest).values({ ...row, userId, pageId: page, locale, createdAt: now });
  return toState(row);
}

export function isRight(q: StoredQuestion, answer: string): boolean {
  if (q.kind !== "build") return answer === q.answer;
  const given = normalizeAnswer(answer);
  return q.accepted.some((a) => normalizeAnswer(a) === given);
}

/** Grades one answer. Questions go strictly in order, each can be answered once. */
export async function answerQuestion(db: Db, params: { userId: string; testId: string; index: number; answer: string; now?: Date }): Promise<AnswerResult> {
  const [row] = await db
    .select()
    .from(topicTest)
    .where(and(eq(topicTest.id, params.testId), eq(topicTest.userId, params.userId)))
    .limit(1);
  if (!row) throw new AppError("not_found", "Test not found");
  const questions = row.questions as unknown as StoredQuestion[];
  const q = questions[params.index];
  if (!q || params.index !== row.answered || row.finishedAt) throw new AppError("invalid_input", "Not the current question");

  const correct = isRight(q, params.answer);
  const results = [...row.results, correct];
  const finished = results.length === questions.length;
  const passed = finished && results.filter(Boolean).length >= neededToPass(questions.length);
  // The position is checked again on write: a double click cannot answer twice.
  const saved = await db
    .update(topicTest)
    .set({ results, answered: results.length, passed, finishedAt: finished ? (params.now ?? new Date()) : null })
    .where(and(eq(topicTest.id, row.id), eq(topicTest.answered, params.index)))
    .returning({ id: topicTest.id });
  if (!saved.length) throw new AppError("invalid_input", "Already answered");

  return {
    correct,
    rightAnswer: q.kind === "build" ? q.accepted[0]! : q.answer,
    correction: q.kind === "mistake" ? q.right : null,
    explanation: "explanation" in q ? q.explanation : null,
    finished,
    passed,
  };
}

/** Pages whose test was passed at least once: the only way to count as learned. */
export async function loadLearnedPages(db: Db, userId: string): Promise<Set<string>> {
  const rows = await db
    .selectDistinct({ pageId: topicTest.pageId })
    .from(topicTest)
    .where(and(eq(topicTest.userId, userId), eq(topicTest.passed, true)));
  return new Set(rows.map((r) => r.pageId));
}

/** Learned: test passed. In progress: read, practised in the trainer or tested without passing yet. */
export async function getTopicStatuses(db: Db, userId: string): Promise<TopicStatuses> {
  const [learned, read, tested, practised] = await Promise.all([
    loadLearnedPages(db, userId),
    db.selectDistinct({ id: referenceRead.pageId }).from(referenceRead).where(eq(referenceRead.userId, userId)),
    db.selectDistinct({ id: topicTest.pageId }).from(topicTest).where(eq(topicTest.userId, userId)),
    db.select({ id: userTenseStats.tenseId }).from(userTenseStats).where(and(eq(userTenseStats.userId, userId), sql`${userTenseStats.attempts} > 0`)),
  ]);
  const started = new Set([...read, ...tested, ...practised].map((r) => r.id));
  return {
    learned: [...learned].filter(isGrammarPageId),
    inProgress: [...started].filter((id) => isGrammarPageId(id) && !learned.has(id)),
  };
}

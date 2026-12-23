import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { attempt } from "@/lib/db/schema";
import { TENSE_IDS, type TenseId } from "@/modules/tenses/tenses";
import { INITIAL_SRS, schedule, type SrsState } from "@/modules/words/srs";

/** Newest answers used to rebuild the schedule: months of daily practice, still one cheap indexed read. */
export const HISTORY_LIMIT = 3000;

/** Everything the learner model needs from one answer. */
export const eventColumns = {
  exerciseId: attempt.exerciseId,
  tenseId: attempt.tenseId,
  isCorrect: attempt.isCorrect,
  createdAt: attempt.createdAt,
  // Only the needed fields of every mistake: explanations are long.
  errorTypes: sql<string[] | null>`jsonb_path_query_array(${attempt.feedback}, '$.errors[*].type')`,
  errorWrong: sql<string[] | null>`jsonb_path_query_array(${attempt.feedback}, '$.errors[*].fragment')`,
  errorRight: sql<string[] | null>`jsonb_path_query_array(${attempt.feedback}, '$.errors[*].correct_form')`,
  usedTense: sql<string | null>`${attempt.feedback}->>'used_tense'`,
  guessedTense: sql<string | null>`${attempt.feedback}->>'guessed_tense'`,
  hinted: sql<boolean | null>`(${attempt.feedback}->>'hinted')::boolean`,
  gaveUp: sql<boolean | null>`(${attempt.feedback}->>'gave_up')::boolean`,
};

export interface AnswerRow {
  exerciseId: string;
  tenseId: string;
  isCorrect: boolean;
  createdAt: Date;
}

export interface SentenceReview {
  exerciseId: string;
  tenseId: string;
  dueAt: Date;
}

/**
 * Spaced repetition for sentences, with the same intervals as for words. The schedule is not stored:
 * it follows from the answer history, so old answers count too and there is nothing to keep in sync.
 * `rows` must be oldest first.
 */
export function replaySchedule(rows: readonly AnswerRow[]): Map<string, SentenceReview> {
  const states = new Map<string, SrsState>();
  const reviews = new Map<string, SentenceReview>();
  for (const row of rows) {
    const { dueAt, ...state } = schedule(states.get(row.exerciseId) ?? INITIAL_SRS, row.isCorrect, row.createdAt);
    states.set(row.exerciseId, state);
    reviews.set(row.exerciseId, { exerciseId: row.exerciseId, tenseId: row.tenseId, dueAt });
  }
  return reviews;
}

export async function loadReviews(db: Db, userId: string, tenseIds: readonly TenseId[] = TENSE_IDS): Promise<SentenceReview[]> {
  const rows = await db
    .select({ exerciseId: attempt.exerciseId, tenseId: attempt.tenseId, isCorrect: attempt.isCorrect, createdAt: attempt.createdAt })
    .from(attempt)
    .where(and(eq(attempt.userId, userId), inArray(attempt.tenseId, [...tenseIds])))
    .orderBy(desc(attempt.createdAt))
    .limit(HISTORY_LIMIT);
  return [...replaySchedule(rows.reverse()).values()];
}

export const isDue = (review: SentenceReview, now: Date) => review.dueAt <= now;

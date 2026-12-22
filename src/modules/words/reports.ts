import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { word, wordReport, wordTranslation } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import type { Locale } from "@/i18n/locales";

import { WORD_REPORT_COMMENT_MAX, type WordReportReason } from "./types";

export { WORD_REPORT_COMMENT_MAX, WORD_REPORT_REASONS, type WordReportReason } from "./types";

export interface WordReportInput {
  userId: string;
  wordId: string;
  locale: Locale;
  reason: WordReportReason;
  comment?: string;
}

/**
 * Saves a learner's report about a word card. One report per learner, word and language: reporting the
 * same card again replaces the earlier report and reopens it, so a learner cannot flood the queue.
 */
export async function reportWord(db: Db, input: WordReportInput): Promise<void> {
  const [found] = await db.select({ id: word.id }).from(word).where(eq(word.id, input.wordId));
  if (!found) throw new AppError("not_found", "Word not found");
  const comment = input.comment?.trim().slice(0, WORD_REPORT_COMMENT_MAX) || null;
  await db
    .insert(wordReport)
    .values({ id: randomUUID(), wordId: input.wordId, userId: input.userId, locale: input.locale, reason: input.reason, comment })
    .onConflictDoUpdate({
      target: [wordReport.userId, wordReport.wordId, wordReport.locale],
      set: { reason: input.reason, comment, status: "open", createdAt: sql`now()` },
    });
}

export interface OpenWordReport {
  id: string;
  wordId: string;
  lemma: string;
  pos: string;
  example: string;
  locale: string;
  reason: string;
  comment: string | null;
  translations: string[] | null;
  exampleTranslation: string | null;
  createdAt: Date;
}

/** Open reports with the card as it is now, oldest first: the queue for fixing cards by hand. */
export async function listOpenWordReports(db: Db): Promise<OpenWordReport[]> {
  return db
    .select({
      id: wordReport.id,
      wordId: wordReport.wordId,
      lemma: word.lemma,
      pos: word.pos,
      example: word.example,
      locale: wordReport.locale,
      reason: wordReport.reason,
      comment: wordReport.comment,
      translations: wordTranslation.translations,
      exampleTranslation: wordTranslation.exampleTranslation,
      createdAt: wordReport.createdAt,
    })
    .from(wordReport)
    .innerJoin(word, eq(word.id, wordReport.wordId))
    .leftJoin(wordTranslation, and(eq(wordTranslation.wordId, wordReport.wordId), eq(wordTranslation.locale, wordReport.locale)))
    .where(eq(wordReport.status, "open"))
    .orderBy(asc(wordReport.createdAt));
}

/** Closes reports after the card was fixed (or the report turned out to be wrong). */
export async function closeWordReports(db: Db, ids: readonly string[], status: "fixed" | "dismissed"): Promise<number> {
  if (!ids.length) return 0;
  const rows = await db.update(wordReport).set({ status }).where(inArray(wordReport.id, [...ids])).returning({ id: wordReport.id });
  return rows.length;
}

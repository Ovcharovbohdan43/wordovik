import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { attempt, attemptReport, exercise } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";

/** Saves that the learner disagrees with the verdict. Only their own checked answers; repeating it changes nothing. */
export async function reportAttempt(db: Db, input: { userId: string; attemptId: string }): Promise<void> {
  const [found] = await db
    .select({ id: attempt.id })
    .from(attempt)
    .where(and(eq(attempt.id, input.attemptId), eq(attempt.userId, input.userId)));
  if (!found) throw new AppError("not_found", "Attempt not found");
  await db.insert(attemptReport).values({ attemptId: found.id }).onConflictDoNothing();
}

/** Open reports, oldest first: what the learner wrote, what the checker said and what is accepted now. */
export async function listOpenAttemptReports(db: Db) {
  return db
    .select({
      attemptId: attemptReport.attemptId,
      createdAt: attemptReport.createdAt,
      tenseId: attempt.tenseId,
      locale: attempt.feedbackLocale,
      source: sql<string>`case when ${attempt.feedbackLocale} = 'uk' then ${exercise.sourceUk} else ${exercise.sourceRu} end`,
      answer: attempt.answer,
      feedback: attempt.feedback,
      accepted: exercise.acceptedAnswers,
    })
    .from(attemptReport)
    .innerJoin(attempt, eq(attempt.id, attemptReport.attemptId))
    .innerJoin(exercise, eq(exercise.id, attempt.exerciseId))
    .where(eq(attemptReport.status, "open"))
    .orderBy(asc(attemptReport.createdAt));
}

export async function closeAttemptReports(db: Db, ids: readonly string[], status: "fixed" | "dismissed"): Promise<number> {
  if (!ids.length) return 0;
  const rows = await db.update(attemptReport).set({ status }).where(inArray(attemptReport.attemptId, [...ids])).returning({ id: attemptReport.attemptId });
  return rows.length;
}

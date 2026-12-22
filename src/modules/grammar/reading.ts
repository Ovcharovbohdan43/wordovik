import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { referenceRead } from "@/lib/db/schema";
import { CATALOG, type GrammarPageId } from "./catalog";

/** Daily theory goal: reference pages read to the end per day. */
export const THEORY_GOAL = 1;

const utcDay = (d: Date) => d.toISOString().slice(0, 10);

/** Marks a page as read today. Repeated calls on the same day change nothing. */
export async function markPageRead(db: Db, userId: string, pageId: GrammarPageId, now = new Date()): Promise<void> {
  await db.insert(referenceRead).values({ userId, pageId, day: utcDay(now) }).onConflictDoNothing();
}

export interface TheoryProgress {
  /** Different pages read today. */
  readToday: number;
  goal: number;
  /** Different pages read at least once. */
  readTotal: number;
  /** Pages in the reference. */
  total: number;
  /** First page in reading order that the learner has not read yet; null when all are read. */
  next: GrammarPageId | null;
}

export async function getTheoryProgress(db: Db, userId: string, now = new Date()): Promise<TheoryProgress> {
  const [today, pages] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(referenceRead)
      .where(and(eq(referenceRead.userId, userId), eq(referenceRead.day, utcDay(now)))),
    db.selectDistinct({ pageId: referenceRead.pageId }).from(referenceRead).where(eq(referenceRead.userId, userId)),
  ]);
  const read = new Set(pages.map((p) => p.pageId));
  return {
    readToday: today[0]?.n ?? 0,
    goal: THEORY_GOAL,
    // Only pages still in the catalog count toward the total.
    readTotal: CATALOG.filter((e) => read.has(e.id)).length,
    total: CATALOG.length,
    next: CATALOG.find((e) => !read.has(e.id))?.id ?? null,
  };
}

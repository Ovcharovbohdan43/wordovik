import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { assertWithinBudget, recordAiUsage } from "@/lib/ai/budget";
import type { Db } from "@/lib/db/client";
import { weeklyReport } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import type { KeyValueStore } from "@/lib/kv/types";
import type { Locale } from "@/i18n/locales";
import { canUse, getPlan, type AccessPolicy } from "@/modules/billing/entitlements";
import { collectWeekStats, MIN_WEEK_ACTIVITY, statsActivity, weekActivity } from "./stats";
import type { ReportContent, ReportStatus, ReportSummary, WeekStats, WeeklyReportView } from "./types";
import { addDays, reportWeek } from "./week";
import type { ReportWriter } from "./writer";

export interface ReportsDeps {
  db: Db;
  store: KeyValueStore;
  writer: ReportWriter;
  access: AccessPolicy;
  limits: { dailyBudgetUsd: number };
}

/** Two clicks at once must not pay for two reports. */
const LOCK_TTL_SECONDS = 120;

type Row = typeof weeklyReport.$inferSelect;

const toView = (r: Row): WeeklyReportView => ({
  id: r.id,
  weekStart: r.weekStart,
  weekEnd: addDays(r.weekStart, 6),
  locale: r.locale,
  stats: r.stats as unknown as WeekStats,
  content: r.content as unknown as ReportContent,
  createdAt: r.createdAt.toISOString(),
});

export async function getReport(db: Db, userId: string, weekStart: string): Promise<WeeklyReportView | null> {
  const [row] = await db
    .select()
    .from(weeklyReport)
    .where(and(eq(weeklyReport.userId, userId), eq(weeklyReport.weekStart, weekStart)))
    .limit(1);
  return row ? toView(row) : null;
}

export async function listReports(db: Db, userId: string, limit = 12): Promise<ReportSummary[]> {
  const rows = await db
    .select({ weekStart: weeklyReport.weekStart, content: weeklyReport.content })
    .from(weeklyReport)
    .where(eq(weeklyReport.userId, userId))
    .orderBy(desc(weeklyReport.weekStart))
    .limit(limit);
  return rows.map((r) => ({ weekStart: r.weekStart, headline: String((r.content as { headline?: unknown }).headline ?? "") }));
}

async function hasAccess(deps: ReportsDeps, userId: string) {
  return canUse(await getPlan(deps.db, userId), "weekly_report", deps.access);
}

/** What the notification needs: is there an unread week worth a report? No AI involved. */
export async function getReportStatus(deps: ReportsDeps, userId: string, now = new Date()): Promise<ReportStatus> {
  const week = reportWeek(now);
  const [existing, activity, access] = await Promise.all([
    getReport(deps.db, userId, week.start),
    weekActivity(deps.db, userId, week),
    hasAccess(deps, userId),
  ]);
  return { weekStart: week.start, weekEnd: week.end, available: activity >= MIN_WEEK_ACTIVITY, ready: existing !== null, access };
}

/** Writes last week's report on request. Idempotent: an existing report is returned without a new AI call. */
export async function generateWeeklyReport(
  deps: ReportsDeps,
  input: { userId: string; locale: Locale; now?: Date },
): Promise<WeeklyReportView> {
  const now = input.now ?? new Date();
  const week = reportWeek(now);
  const existing = await getReport(deps.db, input.userId, week.start);
  if (existing) return existing;
  if (!(await hasAccess(deps, input.userId))) throw new AppError("pro_required");

  const stats = await collectWeekStats(deps.db, input.userId, week, input.locale);
  if (statsActivity(stats) < MIN_WEEK_ACTIVITY) throw new AppError("not_eligible", "Not enough activity last week");

  return writeReport(deps, { userId: input.userId, locale: input.locale, stats, now });
}

/**
 * The paid step: one AI request, usage recorded, report stored. `replace` overwrites an existing
 * report of that week (preview script only); otherwise the first stored report wins.
 */
export async function writeReport(
  deps: ReportsDeps,
  input: { userId: string; locale: Locale; stats: WeekStats; now: Date; replace?: boolean },
): Promise<WeeklyReportView> {
  const { stats, now } = input;
  const lockKey = `lock:report:${input.userId}:${stats.weekStart}`;
  if ((await deps.store.incrBy(lockKey, 1, LOCK_TTL_SECONDS)) > 1) throw new AppError("rate_limited", "Report is being written");
  try {
    await assertWithinBudget(deps.store, deps.limits.dailyBudgetUsd, now);
    const outcome = await deps.writer.write(input.locale, stats);
    await recordAiUsage(deps.db, deps.store, input.userId, outcome.model, outcome.usage, now);
    const values = {
      id: randomUUID(),
      userId: input.userId,
      weekStart: stats.weekStart,
      locale: input.locale,
      stats: stats as unknown as Record<string, unknown>,
      content: outcome.content as unknown as Record<string, unknown>,
      model: outcome.model,
    };
    const insert = deps.db.insert(weeklyReport).values(values);
    await (input.replace
      ? insert.onConflictDoUpdate({
          target: [weeklyReport.userId, weeklyReport.weekStart],
          set: { locale: values.locale, stats: values.stats, content: values.content, model: values.model, createdAt: now },
        })
      : insert.onConflictDoNothing());
  } finally {
    await deps.store.set(lockKey, 0, LOCK_TTL_SECONDS);
  }
  const saved = await getReport(deps.db, input.userId, stats.weekStart);
  if (!saved) throw new AppError("ai_unavailable", "Report was not saved");
  return saved;
}

/**
 * Writes a weekly report for one account right now, without waiting for Monday and without the
 * minimum-activity rule. For checking how reports read; costs one AI request.
 *
 *   npm run report:preview -- --email you@example.com              # the current (unfinished) week
 *   npm run report:preview -- --email you@example.com --week last  # the last finished week
 *   npm run report:preview -- --email you@example.com --locale uk
 *   npm run report:preview -- --user <user id>
 *
 * An existing report of that week is replaced. Remove a preview with --delete.
 */
import "dotenv/config";
import { and, eq } from "drizzle-orm";
import { getAnthropic } from "../src/lib/ai/client";
import { createDb } from "../src/lib/db/client";
import { user, weeklyReport } from "../src/lib/db/schema";
import { env } from "../src/lib/env";
import { MemoryKeyValueStore } from "../src/lib/kv/memory";
import { isLocale } from "../src/i18n/locales";
import { collectWeekStats } from "../src/modules/reports/stats";
import { writeReport } from "../src/modules/reports/service";
import { dayString, reportWeek, weekOf } from "../src/modules/reports/week";
import { ClaudeReportWriter } from "../src/modules/reports/writer";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};

async function main() {
  const email = arg("email");
  const userId = arg("user");
  if (!email && !userId) throw new Error("Pass --email or --user <id>");
  const e = env();
  const db = await createDb(e.DATABASE_URL);
  const [u] = await db.select({ id: user.id, uiLocale: user.uiLocale }).from(user).where(email ? eq(user.email, email) : eq(user.id, userId!)).limit(1);
  if (!u) throw new Error("No such account");
  const now = new Date();
  const week = arg("week") === "last" ? reportWeek(now) : weekOf(dayString(now));

  if (process.argv.includes("--delete")) {
    await db.delete(weeklyReport).where(and(eq(weeklyReport.userId, u.id), eq(weeklyReport.weekStart, week.start)));
    console.log(`Deleted the report for ${week.start}`);
    return;
  }

  const requested = arg("locale") ?? u.uiLocale;
  const locale = isLocale(requested) ? requested : "ru";
  const stats = await collectWeekStats(db, u.id, week, locale);
  console.log(`Week ${week.start}..${week.end}: ${stats.answers} answers, ${stats.words.reviews} word reviews`);
  const deps = {
    db,
    // Budget counter lives in KV; a one-off preview only records usage in the table.
    store: new MemoryKeyValueStore(),
    writer: new ClaudeReportWriter(getAnthropic(), e.ANTHROPIC_REPORT_MODEL),
    access: {},
    limits: { dailyBudgetUsd: e.DAILY_AI_BUDGET_USD },
  };
  const report = await writeReport(deps, { userId: u.id, locale, stats, now, replace: true });
  console.log(`Saved: /${locale}/reports/${report.weekStart}\n${report.content.headline}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });

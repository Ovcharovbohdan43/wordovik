import { getAnthropic } from "@/lib/ai/client";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { getKv } from "@/lib/kv";
import type { ReportsDeps } from "./service";
import { ClaudeReportWriter, FakeReportWriter, type ReportWriter } from "./writer";

let writer: ReportWriter | undefined;

/** Production wiring of weekly reports. Tests build ReportsDeps directly. */
export async function getReportsDeps(): Promise<ReportsDeps> {
  const e = env();
  writer ??= e.AI_CHECKER === "fake" ? new FakeReportWriter() : new ClaudeReportWriter(getAnthropic(), e.ANTHROPIC_REPORT_MODEL);
  const [db, kv] = await Promise.all([getDb(), getKv()]);
  return { db, store: kv.store, writer, access: { weekly_report: e.WEEKLY_REPORT_ACCESS }, limits: { dailyBudgetUsd: e.DAILY_AI_BUDGET_USD } };
}

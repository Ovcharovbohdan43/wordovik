import { getAnthropic } from "@/lib/ai/client";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { getKv } from "@/lib/kv";
import { ClaudeAnswerChecker, FakeAnswerChecker, type AnswerChecker } from "./checker";
import type { CheckDeps } from "./service";

let checker: AnswerChecker | undefined;

function getChecker(): AnswerChecker {
  const e = env();
  checker ??= e.AI_CHECKER === "fake" ? new FakeAnswerChecker() : new ClaudeAnswerChecker(getAnthropic(), e.ANTHROPIC_CHECK_MODEL);
  return checker;
}

/** Production wiring of the check service. Tests build CheckDeps directly. */
export async function getCheckDeps(): Promise<CheckDeps> {
  const e = env();
  const [db, kv] = await Promise.all([getDb(), getKv()]);
  return {
    db,
    store: kv.store,
    limiter: kv.checkLimiter,
    checker: getChecker(),
    limits: { dailyChecksPerUser: e.DAILY_AI_CHECKS_PER_USER, dailyBudgetUsd: e.DAILY_AI_BUDGET_USD },
  };
}

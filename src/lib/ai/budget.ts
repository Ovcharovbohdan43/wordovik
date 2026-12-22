import { sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { aiUsageDaily } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import type { KeyValueStore } from "@/lib/kv/types";
import { alertOnBudget } from "./budget-alert";
import { estimateCostUsd, type TokenUsage } from "./pricing";

const DAY_TTL_SECONDS = 2 * 24 * 3600;

export const utcDay = (date: Date) => date.toISOString().slice(0, 10);

/** Global daily AI spend cap shared by every AI feature (micro-USD counter in KV). */
export async function assertWithinBudget(store: KeyValueStore, dailyBudgetUsd: number, now: Date): Promise<void> {
  const spentMicroUsd = (await store.get<number>(`budget:${utcDay(now)}`)) ?? 0;
  if (spentMicroUsd >= dailyBudgetUsd * 1_000_000) throw new AppError("budget_exceeded", "Daily AI budget reached");
}

/** Adds one AI request to the budget counter and the daily usage table. `userId` may be a system id. */
export async function recordAiUsage(
  db: Db,
  store: KeyValueStore,
  userId: string,
  model: string,
  usage: TokenUsage,
  now: Date,
): Promise<void> {
  const day = utcDay(now);
  const cost = model === "fake" ? 0 : estimateCostUsd(model, usage);
  const added = Math.ceil(cost * 1_000_000);
  const total = await store.incrBy(`budget:${day}`, added, DAY_TTL_SECONDS);
  await alertOnBudget((total - added) / 1_000_000, total / 1_000_000, day);
  await db
    .insert(aiUsageDaily)
    .values({
      day,
      userId,
      requests: 1,
      tokensIn: usage.inputTokens + usage.cacheWriteTokens,
      tokensCacheRead: usage.cacheReadTokens,
      tokensOut: usage.outputTokens,
      costUsd: cost.toFixed(6),
    })
    .onConflictDoUpdate({
      target: [aiUsageDaily.day, aiUsageDaily.userId],
      set: {
        requests: sql`${aiUsageDaily.requests} + 1`,
        tokensIn: sql`${aiUsageDaily.tokensIn} + ${usage.inputTokens + usage.cacheWriteTokens}`,
        tokensCacheRead: sql`${aiUsageDaily.tokensCacheRead} + ${usage.cacheReadTokens}`,
        tokensOut: sql`${aiUsageDaily.tokensOut} + ${usage.outputTokens}`,
        costUsd: sql`${aiUsageDaily.costUsd} + ${cost.toFixed(6)}`,
      },
    });
}

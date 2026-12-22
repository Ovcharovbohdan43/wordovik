import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { user } from "@/lib/db/schema";

export const PLANS = ["free", "pro"] as const;
export type Plan = (typeof PLANS)[number];

/** Features that may be limited to paying learners. */
export type Feature = "weekly_report";

/** Which features currently need the Pro plan. Comes from configuration, so a feature can be opened or closed without code changes. */
export type AccessPolicy = Partial<Record<Feature, "all" | "pro">>;

export const toPlan = (value: string | null | undefined): Plan => (value === "pro" ? "pro" : "free");

export function canUse(plan: Plan, feature: Feature, policy: AccessPolicy): boolean {
  return (policy[feature] ?? "all") === "all" || plan === "pro";
}

export async function getPlan(db: Db, userId: string): Promise<Plan> {
  const [row] = await db.select({ plan: user.plan }).from(user).where(eq(user.id, userId)).limit(1);
  return toPlan(row?.plan);
}

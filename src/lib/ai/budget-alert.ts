import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";

const LEVELS = [0.8, 1] as const;

/** The highest alert level this request has just crossed, or null. Each level fires once a day. */
export function crossedLevel(beforeUsd: number, afterUsd: number, budgetUsd: number): number | null {
  return [...LEVELS].reverse().find((l) => beforeUsd < budgetUsd * l && afterUsd >= budgetUsd * l) ?? null;
}

/** Tells the owner about AI spending. A failed letter must not fail the learner's answer. */
export async function alertOnBudget(beforeUsd: number, afterUsd: number, day: string): Promise<void> {
  const e = env();
  const level = crossedLevel(beforeUsd, afterUsd, e.DAILY_AI_BUDGET_USD);
  if (level === null) return;
  const text =
    `Wordovik: ${level * 100}% of the daily AI budget is spent (${afterUsd.toFixed(2)} of ${e.DAILY_AI_BUDGET_USD} USD, ${day} UTC).` +
    (level === 1 ? " AI checks are paused until midnight UTC." : "");
  console.warn(text);
  if (!e.ALERT_EMAIL) return;
  try {
    await sendEmail({ to: e.ALERT_EMAIL, subject: `Wordovik: AI budget ${level * 100}%`, text, html: `<p>${text}</p>` });
  } catch (err) {
    console.error("Budget alert was not sent:", err);
  }
}

import { createHash } from "node:crypto";
import { count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/lib/db/client";
import { exercise } from "@/lib/db/schema";
import { TENSE_IDS } from "@/modules/tenses/tenses";
import { normalizeAnswer } from "./normalize";
import { TRAINER_TYPE } from "./service";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;

export const BankItemSchema = z.object({
  tenseId: z.enum(TENSE_IDS),
  level: z.enum(LEVELS),
  ru: z.string().min(1),
  uk: z.string().min(1),
  accepted: z.array(z.string().min(1)).min(1),
});
export type BankItem = z.infer<typeof BankItemSchema>;

export const BankFileSchema = z.array(BankItemSchema);

/** Deterministic id: re-importing the same sentence updates it instead of duplicating. */
export function bankItemId(item: Pick<BankItem, "tenseId" | "ru">): string {
  const hash = createHash("sha256").update(`${item.tenseId}|${item.ru.trim()}`).digest("hex").slice(0, 20);
  return `tt_${hash}`;
}

export async function importBank(db: Db, items: readonly BankItem[], origin: "ai" | "manual" = "ai"): Promise<number> {
  const rows = items.map((item) => ({
    id: bankItemId(item),
    type: TRAINER_TYPE,
    tenseId: item.tenseId,
    level: item.level,
    sourceRu: item.ru.trim(),
    sourceUk: item.uk.trim(),
    acceptedAnswers: item.accepted.map((a) => a.trim()),
    status: "approved",
    origin,
  }));
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    await db
      .insert(exercise)
      .values(chunk)
      .onConflictDoUpdate({
        target: exercise.id,
        set: {
          sourceUk: sql`excluded.source_uk`,
          acceptedAnswers: sql`excluded.accepted_answers`,
          level: sql`excluded.level`,
        },
      });
  }
  return rows.length;
}

export async function seedDemoBankIfEmpty(db: Db): Promise<void> {
  const [row] = await db.select({ n: count() }).from(exercise).where(eq(exercise.type, TRAINER_TYPE));
  if ((row?.n ?? 0) > 0) return;
  const { default: demo } = await import("@/content/bank/demo.json");
  await importBank(db, BankFileSchema.parse(demo), "manual");
}

/** Drops duplicates and malformed generated items; dedupes equivalent accepted answers. */
export function cleanBankItems(items: readonly BankItem[]): BankItem[] {
  const seen = new Set<string>();
  const out: BankItem[] = [];
  for (const item of items) {
    const key = `${item.tenseId}|${item.ru.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    const accepted = item.accepted
      .map((a) => a.trim())
      .filter((a, i, arr) => a && arr.findIndex((b) => normalizeAnswer(b) === normalizeAnswer(a)) === i);
    const text = item.ru + item.uk + accepted.join("");
    if (!accepted.length || !item.ru.trim() || !item.uk.trim() || /[\u2013\u2014]/.test(text)) continue;
    seen.add(key);
    out.push({ ...item, accepted });
  }
  return out;
}

/** Adds new sentences to a bank file. What is already there stays as it is: learners have history with it. */
export function mergeBankItems(existing: readonly BankItem[], added: readonly BankItem[]): BankItem[] {
  const text = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const seen = new Set(existing.flatMap((i) => [text(i.ru), text(i.uk)]));
  const fresh = cleanBankItems(added).filter((i) => {
    if (seen.has(text(i.ru)) || seen.has(text(i.uk))) return false;
    seen.add(text(i.ru)).add(text(i.uk));
    return true;
  });
  return [...existing, ...fresh];
}

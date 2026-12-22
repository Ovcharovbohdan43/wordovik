import { createHash } from "node:crypto";
import { and, inArray, ne, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/lib/db/client";
import { word, wordTranslation } from "@/lib/db/schema";
import { PARTS_OF_SPEECH, WORD_LEVELS } from "./levels";

export const WORD_SOURCES = ["cefrj", "octanove", "ai"] as const;

export const WordListItemSchema = z.object({
  lemma: z.string().min(1).max(60),
  pos: z.enum(PARTS_OF_SPEECH),
  level: z.enum(WORD_LEVELS),
  /** A short, natural example sentence at the word's level: it also pins the sense to translate. Filled by `words:examples`. */
  example: z.string().min(3).max(200).optional(),
  /** cefrj: CEFR-J Wordlist; octanove: Octanove C1 profile; ai: picked by the content model. */
  source: z.enum(WORD_SOURCES).default("ai"),
});
/** Input shape: `source` may be omitted (treated as "ai"). */
export type WordListItem = z.input<typeof WordListItemSchema>;

export function wordId(lemma: string, pos: string): string {
  return "w_" + createHash("sha256").update(`${lemma.toLowerCase()}|${pos}`).digest("hex").slice(0, 20);
}

/** Drops duplicates (same lemma and part of speech), keeping the first (lowest level) occurrence. */
export function dedupeWords(items: readonly WordListItem[]): WordListItem[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const id = wordId(i.lemma, i.pos);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * Upserts the list; rank is the position inside each level. Words without an example yet are skipped
 * (they cannot be taught). Dictionary data and translations already fetched are kept, except that a
 * changed example drops the word's translations: they were made for the old sentence and are
 * regenerated on the next request.
 */
export async function importWords(db: Db, items: readonly WordListItem[]): Promise<number> {
  const rankByLevel = new Map<string, number>();
  const rows = dedupeWords(items).flatMap((i) => {
    const rank = rankByLevel.get(i.level) ?? 0;
    rankByLevel.set(i.level, rank + 1);
    if (!i.example) return [];
    return [{ id: wordId(i.lemma, i.pos), lemma: i.lemma, pos: i.pos, level: i.level, rank, example: i.example, source: i.source ?? "ai" }];
  });
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    const before = await db
      .select({ id: word.id, example: word.example })
      .from(word)
      .where(inArray(word.id, chunk.map((r) => r.id)));
    const newExample = new Map(chunk.map((r) => [r.id, r.example]));
    const changed = before.filter((b) => newExample.get(b.id) !== b.example).map((b) => b.id);
    if (changed.length) await db.delete(wordTranslation).where(inArray(wordTranslation.wordId, changed));
    await db
      .insert(word)
      .values(chunk)
      .onConflictDoUpdate({
        target: word.id,
        set: { level: sql`excluded.level`, rank: sql`excluded.rank`, example: sql`excluded.example`, source: sql`excluded.source` },
      });
  }
  return rows.length;
}

/**
 * Removes list words that are no longer in `items` (dropped from the sources). Learners' own words are
 * never touched; progress on a removed word goes with it (cascade). With `dryRun` only counts.
 */
export async function pruneWords(db: Db, items: readonly WordListItem[], { dryRun = false } = {}): Promise<string[]> {
  const keep = dedupeWords(items).map((i) => wordId(i.lemma, i.pos));
  const stale = await db
    .select({ id: word.id, lemma: word.lemma })
    .from(word)
    .where(and(ne(word.source, "user"), keep.length ? notInArray(word.id, keep) : undefined));
  if (!dryRun && stale.length) {
    for (let i = 0; i < stale.length; i += 500) {
      await db.delete(word).where(inArray(word.id, stale.slice(i, i + 500).map((w) => w.id)));
    }
  }
  return stale.map((w) => w.lemma);
}

export async function seedDemoWordsIfEmpty(db: Db): Promise<void> {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(word);
  if (row && row.n > 0) return;
  const demo = (await import("@/content/words/demo.json")).default;
  await importWords(db, z.array(WordListItemSchema).parse(demo));
}

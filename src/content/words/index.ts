import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { WORD_LEVELS } from "@/modules/words/levels";
import { dedupeWords, WordListItemSchema, type WordListItem } from "@/modules/words/list";

export const WORDS_DIR = path.join(process.cwd(), "src/content/words");

/** All generated levels in level order, duplicates across levels removed (lowest level wins). */
export async function loadWordLists(dir = WORDS_DIR): Promise<WordListItem[]> {
  const all: WordListItem[] = [];
  for (const level of WORD_LEVELS) {
    const file = path.join(dir, `${level.toLowerCase()}.json`);
    const raw = await fs.readFile(file, "utf-8").catch(() => null);
    if (raw) all.push(...z.array(WordListItemSchema).parse(JSON.parse(raw)));
  }
  return dedupeWords(all);
}

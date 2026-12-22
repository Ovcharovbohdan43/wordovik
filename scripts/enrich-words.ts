/**
 * Prewarms dictionary data (transcription, audio) and AI translations (ru, uk) for every word,
 * so learners never wait for them. Safe to rerun: only missing data is fetched.
 *
 *   npm run words:enrich            # all levels
 *   npm run words:enrich -- A1 A2
 */
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { asc, inArray } from "drizzle-orm";
import { createDb } from "../src/lib/db/client";
import { word } from "../src/lib/db/schema";
import { MemoryKeyValueStore } from "../src/lib/kv/memory";
import { LOCALES } from "../src/i18n/locales";
import { FreeDictionaryClient } from "../src/modules/words/dictionary";
import { isWordLevel, WORD_LEVELS } from "../src/modules/words/levels";
import { enrichWords } from "../src/modules/words/service";
import { ClaudeWordTranslator } from "../src/modules/words/translator";

const levels = process.argv.slice(2).filter(isWordLevel);
const db = await createDb(process.env.DATABASE_URL ?? "pglite://./.data/pglite");
const deps = {
  db,
  store: new MemoryKeyValueStore(),
  dictionary: new FreeDictionaryClient(),
  translator: new ClaudeWordTranslator(new Anthropic(), process.env.ANTHROPIC_WORDS_MODEL ?? "claude-opus-5-5"),
  limits: { dailyBudgetUsd: 5 },
};
const rows = await db
  .select()
  .from(word)
  .where(inArray(word.level, levels.length ? levels : [...WORD_LEVELS]))
  .orderBy(asc(word.level), asc(word.rank));

const CHUNK = 50;
for (let i = 0; i < rows.length; i += CHUNK) {
  await enrichWords(deps, rows.slice(i, i + CHUNK), LOCALES);
  console.log(`${Math.min(i + CHUNK, rows.length)}/${rows.length}`);
}
const missingAudio = rows.filter((r) => !r.audioUrl).length;
const notFound = rows.filter((r) => r.dictStatus === "not_found").length;
console.log(`Done. Without audio: ${missingAudio}, not in dictionary: ${notFound}`);
process.exit(0);

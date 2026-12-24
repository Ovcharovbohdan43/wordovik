import { getAnthropic } from "@/lib/ai/client";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { getKv } from "@/lib/kv";
import { phoneticOf } from "@/modules/library/phonetics";
import { ClaudeWordDescriber, FakeWordDescriber, type WordDescriber } from "./describer";
import { FakeDictionaryClient, FreeDictionaryClient, type DictionaryClient } from "./dictionary";
import type { WordsDeps } from "./service";
import { ClaudeWordTranslator, FakeWordTranslator, type WordTranslator } from "./translator";

let translator: WordTranslator | undefined;
let dictionary: DictionaryClient | undefined;
let describer: WordDescriber | undefined;

/** Production wiring of the words service. Tests build WordsDeps directly. */
export async function getWordsDeps(): Promise<WordsDeps> {
  const e = env();
  translator ??= e.AI_CHECKER === "fake" ? new FakeWordTranslator() : new ClaudeWordTranslator(getAnthropic(), e.ANTHROPIC_WORDS_MODEL);
  describer ??= e.AI_CHECKER === "fake" ? new FakeWordDescriber() : new ClaudeWordDescriber(getAnthropic(), e.ANTHROPIC_WORDS_MODEL);
  dictionary ??= e.DICTIONARY_PROVIDER === "fake" ? new FakeDictionaryClient() : new FreeDictionaryClient();
  const [db, kv] = await Promise.all([getDb(), getKv()]);
  return { db, store: kv.store, translator, dictionary, describer, phoneticFallback: phoneticOf, limits: { dailyBudgetUsd: e.DAILY_AI_BUDGET_USD } };
}

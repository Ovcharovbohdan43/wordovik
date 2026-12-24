import { and, eq, inArray } from "drizzle-orm";
import type { Locale } from "@/i18n/locales";
import type { Db } from "@/lib/db/client";
import { userWord, word, wordTranslation } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { translateText, type TranslatorDeps } from "@/modules/translator/service";
import { WORD_LEVELS, type PartOfSpeech, type WordLevel } from "@/modules/words/levels";
import { lemmaCandidates } from "./lemma";
import { phoneticOf } from "./phonetics";
import { wordKey } from "./text";
import type { LookupEntry, LookupResult } from "./types";

export interface LookupDeps {
  db: Db;
  translator: TranslatorDeps;
}

const MAX_ENTRIES = 4;
const WORD = /^[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'-]{0,58}$/;

const wordsOf = (text: string) => text.toLowerCase().match(/\p{L}+/gu) ?? [];

/** The same word with another ending: "левый" and "левой". */
function sameStem(a: string, b: string): boolean {
  let same = 0;
  while (same < a.length && a[same] === b[same]) same++;
  return same >= 3 && same >= Math.min(a.length, b.length) * 0.6;
}

/** One of the dictionary translations is what the word means in the sentence. */
function agrees(entry: LookupEntry, context: readonly string[]): boolean {
  return entry.translations.some((t) => wordsOf(t).some((w) => context.some((c) => sameStem(w, c))));
}

async function findEntries(db: Db, input: { userId: string; word: string; locale: Locale }) {
  const candidates = lemmaCandidates(input.word);
  // Names of days, months and countries are capitalized in the dictionary.
  const lemmas = [...new Set(candidates.flatMap((c) => [c.lemma, c.lemma.charAt(0).toUpperCase() + c.lemma.slice(1)]))];
  const rows = await db
    .select({
      id: word.id,
      lemma: word.lemma,
      pos: word.pos,
      level: word.level,
      phonetic: word.phonetic,
      audioUrl: word.audioUrl,
      translations: wordTranslation.translations,
      mine: userWord.wordId,
    })
    .from(word)
    .leftJoin(wordTranslation, and(eq(wordTranslation.wordId, word.id), eq(wordTranslation.locale, input.locale)))
    .leftJoin(userWord, and(eq(userWord.wordId, word.id), eq(userWord.userId, input.userId)))
    .where(inArray(word.lemma, lemmas));
  return rows.flatMap((r) => {
    const order = candidates.findIndex((c) => c.lemma.toLowerCase() === r.lemma.toLowerCase() && (!c.pos || c.pos.includes(r.pos as PartOfSpeech)));
    if (order < 0) return [];
    const entry: LookupEntry = { ...r, phonetic: r.phonetic ?? phoneticOf(r.lemma), translations: r.translations ?? [], mine: r.mine !== null };
    return [{ entry, order }];
  });
}

/**
 * Everything about a word tapped in a text or in subtitles: its meaning in this very sentence (DeepL) and
 * the dictionary words it may be a form of. No AI is asked. If the translator fails, the dictionary still answers.
 */
export async function lookupWord(
  deps: LookupDeps,
  input: { userId: string; word: string; sentence: string; locale: Locale },
): Promise<LookupResult> {
  const text = input.word.trim().replace(/\u2019/g, "'");
  if (!WORD.test(text)) throw new AppError("invalid_input", "Not an English word");
  const sentence = input.sentence.trim();
  // A capital letter at the start of a sentence says nothing about the word.
  const starts = wordKey(sentence).replace(/^[^\p{L}]+/u, "").startsWith(text.toLowerCase());
  const asked = starts && !/^I\b/.test(text) ? text.toLowerCase() : text;

  const [found, translated] = await Promise.all([
    findEntries(deps.db, { ...input, word: text }),
    translateText(deps.translator, { userId: input.userId, text: asked, locale: input.locale, context: sentence }).then(
      (r) => ({ text: r.text, error: null }),
      (err: unknown) => {
        if (err instanceof AppError) return { text: null, error: err.code };
        throw err;
      },
    ),
  ]);

  const context = wordsOf(translated.text ?? "");
  const level = (e: LookupEntry) => WORD_LEVELS.indexOf(e.level as WordLevel);
  const entries = found
    .map((f) => ({ ...f, agrees: agrees(f.entry, context) }))
    .sort((a, b) => Number(b.agrees) - Number(a.agrees) || a.order - b.order || level(a.entry) - level(b.entry))
    .slice(0, MAX_ENTRIES)
    .map((f) => f.entry);
  return { translation: translated.text, translationError: translated.error, entries };
}

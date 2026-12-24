import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, lte, ne, notExists, or, sql } from "drizzle-orm";
import { assertWithinBudget, recordAiUsage, utcDay } from "@/lib/ai/budget";
import type { Db } from "@/lib/db/client";
import { timestamptz } from "@/lib/db/sql";
import { user, userWord, word, wordReview, wordTranslation } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import type { KeyValueStore } from "@/lib/kv/types";
import type { Locale } from "@/i18n/locales";
import { computeStreak } from "@/modules/dashboard/queries";
import type { WordDescriber } from "./describer";
import type { DictionaryClient } from "./dictionary";
import { isWordLevel, WORD_LEVELS, type WordLevel } from "./levels";
import { wordId } from "./list";
import {
  INITIAL_SRS,
  isLearned,
  LEARNED_STAGE,
  MAX_REVIEWS_PER_SESSION,
  NEW_WORDS_PER_DAY,
  schedule,
} from "./srs";
import { TRANSLATE_BATCH_SIZE, type WordTranslation, type WordTranslator } from "./translator";
import type { MyWord, QuizDirection, ReviewResult, SessionItem, SessionWord, WordSessionData, WordsOverview } from "./types";

export interface WordsDeps {
  db: Db;
  dictionary: DictionaryClient;
  translator: WordTranslator;
  store: KeyValueStore;
  limits: { dailyBudgetUsd: number; dailyWordAddsPerUser?: number };
  /** Only needed to add a learner's own words. */
  describer?: WordDescriber;
  /** Transcription for words the dictionary has none for. */
  phoneticFallback?: (lemma: string) => string | null;
  now?: () => Date;
}

/** AI usage of shared work (translations serve everyone) is booked to this id, not to a learner. */
export const SYSTEM_USAGE_ID = "system:words";
/** The free dictionary rate-limits bursts: keep parallel lookups low. */
const DICTIONARY_CONCURRENCY = 2;
const DICTIONARY_RETRY_MS = 24 * 3600 * 1000;
const OPTIONS_PER_QUIZ = 4;
const NEW_WORDS_CHUNK = 3;
const DEFAULT_DAILY_WORD_ADDS = 30;
const MY_WORDS_LIMIT = 2000;
const DAY_TTL_SECONDS = 2 * 24 * 3600;

type WordRow = typeof word.$inferSelect;

const startOfUtcDay = (now: Date) => new Date(`${utcDay(now)}T00:00:00.000Z`);
const count = sql<number>`count(*)::int`;

export async function getUserLevel(db: Db, userId: string): Promise<WordLevel | null> {
  const [row] = await db.select({ level: user.englishLevel }).from(user).where(eq(user.id, userId)).limit(1);
  return isWordLevel(row?.level) ? row.level : null;
}

export async function setUserLevel(db: Db, userId: string, level: WordLevel): Promise<void> {
  await db.update(user).set({ englishLevel: level, updatedAt: new Date() }).where(eq(user.id, userId));
}

// ---------------------------------------------------------------------------
// Enrichment: dictionary data and translations are fetched once and stored for everyone.
// ---------------------------------------------------------------------------

export async function ensureDictionary(deps: WordsDeps, rows: WordRow[], options: { retryErrors?: boolean } = {}): Promise<void> {
  const now = deps.now?.() ?? new Date();
  const todo = rows.filter(
    (r) =>
      r.dictStatus === "pending" ||
      (r.dictStatus === "error" &&
        (options.retryErrors || !r.dictCheckedAt || now.getTime() - r.dictCheckedAt.getTime() > DICTIONARY_RETRY_MS)),
  );
  const queue = [...todo];
  await Promise.all(
    Array.from({ length: Math.min(DICTIONARY_CONCURRENCY, queue.length) }, async () => {
      for (let row = queue.shift(); row; row = queue.shift()) {
        let patch: Partial<WordRow>;
        try {
          const entry = await deps.dictionary.lookup(row.lemma, row.pos);
          patch = entry ? { ...entry, dictStatus: "ok" } : { dictStatus: "not_found" };
        } catch {
          patch = { dictStatus: "error" };
        }
        patch.dictCheckedAt = now;
        Object.assign(row, patch);
        await deps.db.update(word).set(patch).where(eq(word.id, row.id));
      }
    }),
  );
}

export async function ensureTranslations(
  deps: WordsDeps,
  rows: readonly WordRow[],
  locale: Locale,
): Promise<Map<string, WordTranslation>> {
  const result = new Map<string, WordTranslation>();
  if (!rows.length) return result;
  const existing = await deps.db
    .select()
    .from(wordTranslation)
    .where(and(eq(wordTranslation.locale, locale), inArray(wordTranslation.wordId, rows.map((r) => r.id))));
  for (const t of existing) result.set(t.wordId, { translations: t.translations, exampleTranslation: t.exampleTranslation });

  const missing = rows.filter((r) => !result.has(r.id));
  let lastError: unknown;
  for (let i = 0; i < missing.length; i += TRANSLATE_BATCH_SIZE) {
    const batch = missing.slice(i, i + TRANSLATE_BATCH_SIZE);
    try {
      const now = deps.now?.() ?? new Date();
      await assertWithinBudget(deps.store, deps.limits.dailyBudgetUsd, now);
      const outcome = await deps.translator.translate(
        locale,
        batch.map((r) => ({ id: r.id, lemma: r.lemma, pos: r.pos, example: r.example, definition: r.definition })),
      );
      await recordAiUsage(deps.db, deps.store, SYSTEM_USAGE_ID, outcome.model, outcome.usage, now);
      const values = [...outcome.results].map(([wordId, t]) => ({
        wordId,
        locale,
        translations: t.translations,
        exampleTranslation: t.exampleTranslation,
        model: outcome.model,
      }));
      // Two learners may translate the same word at once: the first write wins, both get a translation.
      if (values.length) await deps.db.insert(wordTranslation).values(values).onConflictDoNothing();
      for (const [id, t] of outcome.results) result.set(id, t);
    } catch (err) {
      lastError = err;
    }
  }
  if (result.size === 0 && lastError) throw lastError;
  return result;
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

function shuffle<T>(items: T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

interface PoolEntry {
  id: string;
  pos: string;
  lemma: string;
  translation: string;
}

/** Four choices: the right one plus distractors, same part of speech first so the answer is not obvious by form. */
export function buildQuiz(
  target: SessionWord,
  direction: "forward" | "reverse",
  pool: readonly PoolEntry[],
  random: () => number = Math.random,
): Extract<SessionItem, { kind: "quiz" }> {
  const correct = direction === "forward" ? target.translations[0]! : target.lemma;
  const textOf = (p: PoolEntry) => (direction === "forward" ? p.translation : p.lemma);
  const taken = new Set(direction === "forward" ? target.translations : [target.lemma]);
  const candidates = shuffle(
    pool.filter((p) => p.id !== target.id),
    random,
  ).sort((a, b) => Number(b.pos === target.pos) - Number(a.pos === target.pos));
  const distractors: string[] = [];
  for (const c of candidates) {
    const text = textOf(c);
    if (taken.has(text)) continue;
    taken.add(text);
    distractors.push(text);
    if (distractors.length === OPTIONS_PER_QUIZ - 1) break;
  }
  const options = shuffle([correct, ...distractors], random);
  return { kind: "quiz", wordId: target.id, direction, options, answer: options.indexOf(correct) };
}

/** Picks the exercise for a due word: harder formats once the word has survived longer intervals. */
export function reviewFormat(stage: number, random: () => number): "forward" | "reverse" | "typed" {
  if (stage >= 3) {
    const r = random();
    return r < 0.5 ? "typed" : r < 0.75 ? "reverse" : "forward";
  }
  if (stage === 2) return random() < 0.5 ? "reverse" : "forward";
  return "forward";
}

const isListWord = ne(word.source, "user");

/**
 * Unseen list words for a learner from `level` upward, most useful first. When a level runs out the
 * next one continues, so the learner never hits a dead end.
 */
async function pickFreshWords(db: Db, userId: string, level: WordLevel, limit: number) {
  const fresh: Array<{ id: string; level: WordLevel }> = [];
  for (const lv of WORD_LEVELS.slice(WORD_LEVELS.indexOf(level))) {
    if (fresh.length >= limit) break;
    const rows = await db
      .select({ id: word.id })
      .from(word)
      .where(
        and(
          eq(word.level, lv),
          isListWord,
          notExists(
            db
              .select({ one: sql`1` })
              .from(userWord)
              .where(and(eq(userWord.userId, userId), eq(userWord.wordId, word.id))),
          ),
        ),
      )
      .orderBy(asc(word.rank))
      .limit(limit - fresh.length);
    fresh.push(...rows.map((r) => ({ id: r.id, level: lv })));
  }
  return fresh;
}

export async function buildSession(
  deps: WordsDeps,
  input: { userId: string; locale: Locale; level: WordLevel; extra?: boolean },
  random: () => number = Math.random,
): Promise<WordSessionData> {
  const { db } = deps;
  const now = deps.now?.() ?? new Date();

  const due = await db
    .select({ wordId: userWord.wordId, stage: userWord.stage, reps: userWord.reps })
    .from(userWord)
    .where(and(eq(userWord.userId, input.userId), lte(userWord.dueAt, now)))
    .orderBy(asc(userWord.dueAt))
    .limit(MAX_REVIEWS_PER_SESSION);

  const [introduced] = await db
    .select({ n: count })
    .from(userWord)
    .where(
      and(eq(userWord.userId, input.userId), eq(userWord.origin, "level"), gte(userWord.introducedAt, startOfUtcDay(now))),
    );
  // The daily norm is a suggestion: asked for more, the learner gets another batch of the same size.
  const newLimit = input.extra ? NEW_WORDS_PER_DAY : Math.max(0, NEW_WORDS_PER_DAY - (introduced?.n ?? 0));
  const fresh = newLimit ? await pickFreshWords(db, input.userId, input.level, newLimit) : [];

  // The level ran out: new words continue from the next one. The saved level moves up once the
  // learner answers such a word (recordReview), so words skipped in an abandoned session are not lost.
  const levelUp = fresh.find((f) => f.level !== input.level)?.level ?? null;

  const ids = [...due.map((d) => d.wordId), ...fresh.map((f) => f.id)];
  if (!ids.length) return { words: {}, items: [], newCount: 0, reviewCount: 0, levelUp };

  const rows = await db.select().from(word).where(inArray(word.id, ids));
  await ensureDictionary(deps, rows);
  const translated = await ensureTranslations(deps, rows, input.locale);

  const words: Record<string, SessionWord> = {};
  for (const r of rows) {
    const t = translated.get(r.id);
    if (!t) continue;
    words[r.id] = {
      id: r.id,
      lemma: r.lemma,
      pos: r.pos,
      level: r.level,
      phonetic: r.phonetic,
      audioUrl: r.audioUrl,
      audioLicense: r.audioLicense,
      audioSourceUrl: r.audioSourceUrl,
      example: r.example,
      translations: t.translations,
      exampleTranslation: t.exampleTranslation,
    };
  }

  const pool = await distractorPool(db, input.locale, input.level, Object.values(words));

  // Words the learner added but never practised are taught like new words (intro first).
  const reviews = due.filter((d) => d.reps > 0 && words[d.wordId]);
  const reviewItems: SessionItem[] = shuffle(reviews, random).map((d) => {
    const format = reviewFormat(d.stage, random);
    return format === "typed" ? { kind: "typed", wordId: d.wordId } : buildQuiz(words[d.wordId]!, format, pool, random);
  });

  const newIds = [...due.filter((d) => d.reps === 0).map((d) => d.wordId), ...fresh.map((f) => f.id)].filter(
    (id, i, all) => words[id] && all.indexOf(id) === i,
  );
  const newItems: SessionItem[] = [];
  for (let i = 0; i < newIds.length; i += NEW_WORDS_CHUNK) {
    const chunk = newIds.slice(i, i + NEW_WORDS_CHUNK);
    newItems.push(...chunk.map((wordId) => ({ kind: "intro" as const, wordId })));
    newItems.push(...chunk.map((id) => buildQuiz(words[id]!, "forward", pool, random)));
  }

  return { words, items: [...reviewItems, ...newItems], newCount: newIds.length, reviewCount: reviewItems.length, levelUp };
}

async function distractorPool(db: Db, locale: Locale, level: WordLevel, sessionWords: SessionWord[]): Promise<PoolEntry[]> {
  const rows = await db
    .select({ id: word.id, pos: word.pos, lemma: word.lemma, translations: wordTranslation.translations })
    .from(wordTranslation)
    .innerJoin(word, eq(word.id, wordTranslation.wordId))
    .where(and(eq(wordTranslation.locale, locale), or(eq(word.level, level), inArray(word.id, sessionWords.map((w) => w.id)))))
    .orderBy(sql`random()`)
    .limit(200);
  const pool = rows.flatMap((r) => (r.translations[0] ? [{ id: r.id, pos: r.pos, lemma: r.lemma, translation: r.translations[0] }] : []));
  for (const w of sessionWords) {
    if (!pool.some((p) => p.id === w.id)) pool.push({ id: w.id, pos: w.pos, lemma: w.lemma, translation: w.translations[0]! });
  }
  return pool;
}

// ---------------------------------------------------------------------------
// Answers and stats
// ---------------------------------------------------------------------------

export async function recordReview(
  deps: Pick<WordsDeps, "db" | "now">,
  input: { userId: string; wordId: string; correct: boolean; direction: QuizDirection },
): Promise<ReviewResult> {
  const { db } = deps;
  const now = deps.now?.() ?? new Date();
  const [w] = await db.select({ id: word.id, level: word.level, source: word.source }).from(word).where(eq(word.id, input.wordId)).limit(1);
  if (!w) throw new AppError("not_found", "Word not found");

  const [current] = await db
    .select()
    .from(userWord)
    .where(and(eq(userWord.userId, input.userId), eq(userWord.wordId, input.wordId)))
    .limit(1);
  const next = schedule(current ?? INITIAL_SRS, input.correct, now);
  const values = { stage: next.stage, dueAt: next.dueAt, reps: next.reps, lapses: next.lapses, streak: next.streak, lastReviewedAt: now };

  await db
    .insert(userWord)
    .values({ userId: input.userId, wordId: input.wordId, introducedAt: now, ...values })
    .onConflictDoUpdate({ target: [userWord.userId, userWord.wordId], set: values });
  // The first answer to a list word above the learner's level means their level ran out: move up.
  if (!current && w.source !== "user" && isWordLevel(w.level)) {
    const level = await getUserLevel(db, input.userId);
    if (level && WORD_LEVELS.indexOf(w.level) > WORD_LEVELS.indexOf(level)) await setUserLevel(db, input.userId, w.level);
  }
  await db.insert(wordReview).values({
    id: randomUUID(),
    userId: input.userId,
    wordId: input.wordId,
    correct: input.correct,
    direction: input.direction,
    createdAt: now,
  });
  return { stage: next.stage, dueAt: next.dueAt.toISOString(), learned: isLearned(next.stage) };
}

export async function getWordsOverview(db: Db, userId: string, level: WordLevel, now = new Date()): Promise<WordsOverview> {
  const dayStart = startOfUtcDay(now);
  const mine = eq(userWord.userId, userId);
  const levelsFromHere = WORD_LEVELS.slice(WORD_LEVELS.indexOf(level));
  const [[stats], [levelStats], [remaining], [today], days, byLevel] = await Promise.all([
    db
      .select({
        total: count,
        due: sql<number>`count(*) filter (where ${userWord.dueAt} <= ${timestamptz(now)})::int`,
        learned: sql<number>`count(*) filter (where ${userWord.stage} >= ${LEARNED_STAGE})::int`,
        introducedToday: sql<number>`count(*) filter (where ${userWord.origin} = 'level' and ${userWord.introducedAt} >= ${timestamptz(dayStart)})::int`,
      })
      .from(userWord)
      .where(mine),
    db
      .select({ total: count, seen: sql<number>`count(${userWord.wordId})::int` })
      .from(word)
      .leftJoin(userWord, and(eq(userWord.wordId, word.id), mine))
      .where(and(eq(word.level, level), isListWord)),
    db
      .select({ n: count })
      .from(word)
      .leftJoin(userWord, and(eq(userWord.wordId, word.id), mine))
      .where(and(inArray(word.level, levelsFromHere), isListWord, sql`${userWord.wordId} is null`)),
    db
      .select({ n: count })
      .from(wordReview)
      .where(and(eq(wordReview.userId, userId), gte(wordReview.createdAt, dayStart))),
    db
      .selectDistinct({ day: sql<string>`to_char(${wordReview.createdAt} at time zone 'UTC', 'YYYY-MM-DD')` })
      .from(wordReview)
      .where(and(eq(wordReview.userId, userId), gte(wordReview.createdAt, new Date(now.getTime() - 366 * 86_400_000)))),
    // Counted live, so imported dictionaries show up without code changes. Learners' own words are not part of it.
    db.select({ level: word.level, n: count }).from(word).where(isListWord).groupBy(word.level),
  ]);
  const wordsByLevel = Object.fromEntries(WORD_LEVELS.map((lv) => [lv, 0])) as Record<WordLevel, number>;
  for (const row of byLevel) if (isWordLevel(row.level)) wordsByLevel[row.level] = row.n;
  const levelTotal = levelStats?.total ?? 0;
  const levelSeen = levelStats?.seen ?? 0;
  const levelComplete = levelTotal > 0 && levelSeen >= levelTotal;
  return {
    level,
    dueCount: stats?.due ?? 0,
    newLeftToday: Math.min(Math.max(0, NEW_WORDS_PER_DAY - (stats?.introducedToday ?? 0)), remaining?.n ?? 0),
    newPerDay: NEW_WORDS_PER_DAY,
    moreAvailable: (remaining?.n ?? 0) > 0,
    learnedCount: stats?.learned ?? 0,
    learningCount: (stats?.total ?? 0) - (stats?.learned ?? 0),
    levelTotal,
    levelSeen,
    reviewedToday: today?.n ?? 0,
    streak: computeStreak(new Set(days.map((d) => d.day)), utcDay(now)),
    levelComplete,
    nextLevel: levelComplete ? (WORD_LEVELS[WORD_LEVELS.indexOf(level) + 1] ?? null) : null,
    myWordsCount: stats?.total ?? 0,
    totalWords: Object.values(wordsByLevel).reduce((a, b) => a + b, 0),
    wordsByLevel,
  };
}

// ---------------------------------------------------------------------------
// The learner's own dictionary
// ---------------------------------------------------------------------------

function statusOf(reps: number, stage: number): MyWord["status"] {
  if (reps === 0) return "new";
  return isLearned(stage) ? "learned" : "learning";
}

export async function listMyWords(db: Db, userId: string, locale: Locale): Promise<MyWord[]> {
  const rows = await db
    .select({
      id: word.id,
      lemma: word.lemma,
      pos: word.pos,
      level: word.level,
      phonetic: word.phonetic,
      audioUrl: word.audioUrl,
      translations: wordTranslation.translations,
      stage: userWord.stage,
      reps: userWord.reps,
      dueAt: userWord.dueAt,
      origin: userWord.origin,
    })
    .from(userWord)
    .innerJoin(word, eq(word.id, userWord.wordId))
    .leftJoin(wordTranslation, and(eq(wordTranslation.wordId, word.id), eq(wordTranslation.locale, locale)))
    .where(eq(userWord.userId, userId))
    .orderBy(desc(userWord.introducedAt))
    .limit(MY_WORDS_LIMIT);
  return rows.map((r) => ({
    id: r.id,
    lemma: r.lemma,
    pos: r.pos,
    level: r.level,
    phonetic: r.phonetic,
    audioUrl: r.audioUrl,
    translations: r.translations ?? [],
    status: statusOf(r.reps, r.stage),
    stage: r.stage,
    dueAt: r.dueAt.toISOString(),
    origin: r.origin === "user" ? "user" : "level",
  }));
}

export async function removeMyWord(db: Db, userId: string, id: string): Promise<void> {
  await db.delete(userWord).where(and(eq(userWord.userId, userId), eq(userWord.wordId, id)));
}

export const normalizeTypedWord = (text: string) => text.trim().replace(/\s+/g, " ");

/**
 * Adds a word the learner typed. A word from the lists is reused as is; anything else is checked and
 * described by the AI (base form, part of speech, level, example), enriched like list words and kept
 * private to learners who add it. The word is due at once and is taught like a new word.
 * `wordId` adds exactly that word, without guessing by its spelling.
 */
export async function addMyWord(deps: WordsDeps, input: { userId: string; locale: Locale } & ({ text: string } | { wordId: string })): Promise<MyWord> {
  const { db } = deps;
  const now = deps.now?.() ?? new Date();
  const text = "text" in input ? normalizeTypedWord(input.text) : null;
  if (text !== null && !/^[A-Za-z][A-Za-z' -]{0,58}$/.test(text)) throw new AppError("invalid_input", "Type an English word");

  const used = await deps.store.incrBy(`quota:words:add:${input.userId}:${utcDay(now)}`, 1, DAY_TTL_SECONDS);
  if (used > (deps.limits.dailyWordAddsPerUser ?? DEFAULT_DAILY_WORD_ADDS)) {
    throw new AppError("quota_exceeded", "Daily word limit reached");
  }

  let target = "wordId" in input ? await findWordById(db, input.wordId) : await findWordByLemma(db, normalizeTypedWord(input.text));
  if (!target && text === null) throw new AppError("not_found", "Word not found");
  if (!target && text !== null) {
    if (!deps.describer) throw new AppError("ai_unavailable", "No describer configured");
    await assertWithinBudget(deps.store, deps.limits.dailyBudgetUsd, now);
    const dict = await deps.dictionary.lookup(text, "").catch(() => null);
    const outcome = await deps.describer.describe(text, dict?.definition ?? null);
    await recordAiUsage(db, deps.store, SYSTEM_USAGE_ID, outcome.model, outcome.usage, now);
    const d = outcome.description;
    if (!d) throw new AppError("unknown_word", "Not an English word");
    target = await findWordByLemma(db, d.lemma);
    if (!target) {
      const id = wordId(d.lemma, d.pos);
      await db
        .insert(word)
        .values({ id, lemma: d.lemma, pos: d.pos, level: d.level, rank: 0, example: d.example, source: "user" })
        .onConflictDoNothing();
      [target] = await db.select().from(word).where(eq(word.id, id)).limit(1);
    }
  }
  if (!target) throw new AppError("unknown_word", "Not an English word");

  await ensureDictionary(deps, [target]);
  const phonetic = target.phonetic ? null : deps.phoneticFallback?.(target.lemma);
  if (phonetic) await db.update(word).set({ phonetic }).where(eq(word.id, target.id));
  await ensureTranslations(deps, [target], input.locale);
  await db
    .insert(userWord)
    .values({ userId: input.userId, wordId: target.id, stage: 0, dueAt: now, introducedAt: now, origin: "user" })
    .onConflictDoNothing();

  const mine = await listMyWords(db, input.userId, input.locale);
  return mine.find((w) => w.id === target.id)!;
}

async function findWordById(db: Db, id: string): Promise<WordRow | undefined> {
  const [row] = await db.select().from(word).where(eq(word.id, id)).limit(1);
  return row;
}

/** Case-insensitive lemma match; with several parts of speech the most basic (lowest level, list first) wins. */
async function findWordByLemma(db: Db, lemma: string): Promise<WordRow | undefined> {
  const rows = await db
    .select()
    .from(word)
    .where(sql`lower(${word.lemma}) = ${lemma.toLowerCase()}`)
    .limit(20);
  return rows.sort(
    (a, b) =>
      Number(a.source === "user") - Number(b.source === "user") ||
      WORD_LEVELS.indexOf(a.level as WordLevel) - WORD_LEVELS.indexOf(b.level as WordLevel) ||
      a.rank - b.rank,
  )[0];
}

/** Prewarms dictionary data and translations for a set of words (offline script). */
export async function enrichWords(deps: WordsDeps, rows: WordRow[], locales: readonly Locale[]): Promise<void> {
  await ensureDictionary(deps, rows, { retryErrors: true });
  for (const locale of locales) await ensureTranslations(deps, rows, locale);
}

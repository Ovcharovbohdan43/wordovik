import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Auth tables (better-auth core schema)
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  uiLocale: text("ui_locale").notNull().default("ru"),
  /** CEFR level chosen by the learner (A1..C1); new words are drawn only from it. */
  englishLevel: text("english_level"),
  /** free | pro. Paid features check it through modules/billing/entitlements. */
  plan: text("plan").notNull().default("free"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Learning domain
// ---------------------------------------------------------------------------

/**
 * One exercise of any trainer type. `payload` holds type-specific data so new
 * trainers can be added without schema changes; hot columns stay typed.
 */
export const exercise = pgTable(
  "exercise",
  {
    id: text("id").primaryKey(),
    type: text("type").notNull(), // e.g. "translation_tenses"
    tenseId: text("tense_id").notNull(),
    level: text("level").notNull(), // A1..C1
    sourceRu: text("source_ru").notNull(),
    sourceUk: text("source_uk").notNull(),
    acceptedAnswers: jsonb("accepted_answers").$type<string[]>().notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").notNull().default("approved"), // draft | approved | retired
    origin: text("origin").notNull().default("ai"), // ai | manual
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("exercise_pick_idx").on(t.type, t.status, t.tenseId, t.level)],
);

export const attempt = pgTable(
  "attempt",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    exerciseId: text("exercise_id")
      .notNull()
      .references(() => exercise.id),
    tenseId: text("tense_id").notNull(),
    answer: text("answer").notNull(),
    normalizedAnswer: text("normalized_answer").notNull(),
    isCorrect: boolean("is_correct").notNull(),
    errorTypes: jsonb("error_types").$type<string[]>().notNull().default([]),
    feedback: jsonb("feedback").$type<Record<string, unknown>>(),
    feedbackLocale: text("feedback_locale").notNull(),
    checkedBy: text("checked_by").notNull(), // exact | cache | ai
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("attempt_user_time_idx").on(t.userId, t.createdAt),
    index("attempt_user_exercise_idx").on(t.userId, t.exerciseId),
  ],
);

export const userTenseStats = pgTable(
  "user_tense_stats",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tenseId: text("tense_id").notNull(),
    attempts: integer("attempts").notNull().default(0),
    correct: integer("correct").notNull().default(0),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.tenseId] })],
);

export const aiUsageDaily = pgTable(
  "ai_usage_daily",
  {
    day: date("day").notNull(),
    userId: text("user_id").notNull(),
    requests: integer("requests").notNull().default(0),
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensCacheRead: integer("tokens_cache_read").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    costUsd: numeric("cost_usd", { precision: 12, scale: 6 }).notNull().default("0"),
  },
  (t) => [uniqueIndex("ai_usage_day_user_uq").on(t.day, t.userId), index("ai_usage_day_idx").on(t.day)],
);

// ---------------------------------------------------------------------------
// Vocabulary trainer
// ---------------------------------------------------------------------------

/** Word list (generated offline, tagged by CEFR level). Dictionary data is fetched lazily and stored. */
export const word = pgTable(
  "word",
  {
    id: text("id").primaryKey(),
    lemma: text("lemma").notNull(),
    pos: text("pos").notNull(),
    level: text("level").notNull(),
    /** Order of usefulness inside the level: new words are introduced by rank. */
    rank: integer("rank").notNull(),
    example: text("example").notNull(),
    /** cefrj | octanove | ai: curated lists (served as new words by level); user: added by a learner (never served to others). */
    source: text("source").notNull().default("cefrj"),
    phonetic: text("phonetic"),
    audioUrl: text("audio_url"),
    audioLicense: text("audio_license"),
    audioSourceUrl: text("audio_source_url"),
    definition: text("definition"),
    /** pending | ok | not_found | error */
    dictStatus: text("dict_status").notNull().default("pending"),
    dictCheckedAt: timestamp("dict_checked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("word_lemma_pos_uq").on(t.lemma, t.pos), index("word_level_rank_idx").on(t.level, t.rank)],
);

/** AI translation of a word, made once per locale and shared by all learners. */
export const wordTranslation = pgTable(
  "word_translation",
  {
    wordId: text("word_id")
      .notNull()
      .references(() => word.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    translations: jsonb("translations").$type<string[]>().notNull(),
    exampleTranslation: text("example_translation").notNull(),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.wordId, t.locale] })],
);

/** Spaced-repetition state of one word for one learner. */
export const userWord = pgTable(
  "user_word",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    wordId: text("word_id")
      .notNull()
      .references(() => word.id, { onDelete: "cascade" }),
    stage: integer("stage").notNull().default(0),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    /** Correct answers in a row for this word. */
    streak: integer("streak").notNull().default(0),
    introducedAt: timestamp("introduced_at", { withTimezone: true }).notNull().defaultNow(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    /** level: a new word of the learner's level (counts toward the daily limit); user: added by the learner. */
    origin: text("origin").notNull().default("level"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.wordId] }), index("user_word_due_idx").on(t.userId, t.dueAt)],
);

/** Every answer, for daily stats and the streak. */
export const wordReview = pgTable(
  "word_review",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    wordId: text("word_id")
      .notNull()
      .references(() => word.id, { onDelete: "cascade" }),
    correct: boolean("correct").notNull(),
    direction: text("direction").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("word_review_user_time_idx").on(t.userId, t.createdAt)],
);

// ---------------------------------------------------------------------------
// Weekly reports
// ---------------------------------------------------------------------------

/** A written review of one learner's week (Monday to Sunday, UTC). Made only when the learner asks for it. */
export const weeklyReport = pgTable(
  "weekly_report",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Monday of the reported week, YYYY-MM-DD. */
    weekStart: date("week_start", { mode: "string" }).notNull(),
    locale: text("locale").notNull(),
    /** The numbers the text was written from, shown next to it. */
    stats: jsonb("stats").$type<Record<string, unknown>>().notNull(),
    content: jsonb("content").$type<Record<string, unknown>>().notNull(),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("weekly_report_user_week_uq").on(t.userId, t.weekStart)],
);

/** A learner's note that a word card is wrong. One open report per learner, word and language; reviewed by hand. */
export const wordReport = pgTable(
  "word_report",
  {
    id: text("id").primaryKey(),
    wordId: text("word_id")
      .notNull()
      .references(() => word.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Language of the card the learner saw. */
    locale: text("locale").notNull(),
    /** translation | example | audio | other */
    reason: text("reason").notNull(),
    comment: text("comment"),
    /** open | fixed | dismissed */
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("word_report_user_word_locale_uq").on(t.userId, t.wordId, t.locale), index("word_report_status_idx").on(t.status)],
);

/** A learner disagrees with a verdict of the checker. One per answer; reviewed by hand (npm run trainer:reports). */
export const attemptReport = pgTable(
  "attempt_report",
  {
    attemptId: text("attempt_id")
      .primaryKey()
      .references(() => attempt.id, { onDelete: "cascade" }),
    /** open | fixed | dismissed */
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("attempt_report_status_idx").on(t.status)],
);

/** A reference page a learner read to the end, at most once per page and UTC day (daily theory goal, total read). */
export const referenceRead = pgTable(
  "reference_read",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Tense or topic id from the grammar catalog. */
    pageId: text("page_id").notNull(),
    day: date("day", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.pageId, t.day] }), index("reference_read_user_day_idx").on(t.userId, t.day)],
);

/**
 * One run of a reference topic's test. Questions are stored with their answers, so grading never trusts
 * the browser. A topic counts as learned once a run is passed.
 */
export const topicTest = pgTable(
  "topic_test",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Tense or topic id from the grammar catalog. */
    pageId: text("page_id").notNull(),
    locale: text("locale").notNull(),
    questions: jsonb("questions").$type<Record<string, unknown>[]>().notNull(),
    /** Right or wrong for every question answered so far, in order. */
    results: jsonb("results").$type<boolean[]>().notNull().default([]),
    answered: integer("answered").notNull().default(0),
    passed: boolean("passed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("topic_test_user_page_idx").on(t.userId, t.pageId, t.createdAt)],
);

/** Runs of the English level test. The learner's level is the one of the latest finished run. */
export const levelTest = pgTable(
  "level_test",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Tasks shown so far, each with the answer and its score (0..1) once answered. `correct` is from older runs. */
    items: jsonb("items").$type<Array<{ id: string; options: string[]; given?: string | null; score?: number; skipped?: boolean; correct?: boolean }>>().notNull(),
    answered: integer("answered").notNull().default(0),
    /** CEFR level (A1..C2), set when finished. */
    level: text("level"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("level_test_user_idx").on(t.userId, t.createdAt)],
);

export const schema = {
  user,
  session,
  account,
  verification,
  exercise,
  attempt,
  userTenseStats,
  aiUsageDaily,
  word,
  wordTranslation,
  userWord,
  wordReview,
  weeklyReport,
  wordReport,
  attemptReport,
  referenceRead,
  topicTest,
  levelTest,
};

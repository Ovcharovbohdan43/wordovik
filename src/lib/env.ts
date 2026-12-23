import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** Deployment stage. Strict production checks apply only to APP_ENV=production (not to local `next build`). */
  APP_ENV: z.enum(["development", "staging", "production"]).default("development"),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_CHECK_MODEL: z.string().default("claude-haiku-5-5"),
  ANTHROPIC_CONTENT_MODEL: z.string().default("claude-opus-5-5"),
  /** Translates words and describes learners' own words: an audit found too many errors from a small model. */
  ANTHROPIC_WORDS_MODEL: z.string().default("claude-opus-5-5"),
  /** Writes weekly progress reports (one request per report, made only when the learner asks). */
  ANTHROPIC_REPORT_MODEL: z.string().default("claude-haiku-5-5"),
  /** Who may open weekly reports: everyone for now, "pro" once payments exist. */
  WEEKLY_REPORT_ACCESS: z.enum(["all", "pro"]).default("all"),
  /** "fake" replaces every AI call (answer checks, word translations) with a free deterministic stub. */
  AI_CHECKER: z.enum(["claude", "fake"]).default("claude"),
  /** Word pronunciation and transcription source. "fake" works offline (tests, e2e). */
  DICTIONARY_PROVIDER: z.enum(["free", "fake"]).default("free"),
  /** DeepL key for the built-in translator. Without it the translator answers "unavailable". */
  DEEPL_API_KEY: z.string().optional(),
  /** "fake" translates offline (tests, e2e) and is refused in production. */
  TRANSLATOR_PROVIDER: z.enum(["deepl", "fake"]).default("deepl"),
  RATE_LIMIT_TRANSLATIONS_PER_MINUTE: z.coerce.number().int().positive().default(30),
  /** Characters a learner may send to DeepL per day (cached repeats are free). */
  DAILY_TRANSLATE_CHARS_PER_USER: z.coerce.number().int().positive().default(20000),
  DATABASE_URL: z.string().default("pglite://./.data/pglite"),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
  UPSTASH_REDIS_REST_URL: z.string().url().optional().or(z.literal("")),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  RATE_LIMIT_CHECKS_PER_MINUTE: z.coerce.number().int().positive().default(10),
  DAILY_AI_CHECKS_PER_USER: z.coerce.number().int().positive().default(200),
  DAILY_AI_BUDGET_USD: z.coerce.number().positive().default(20),
  /** Password reset and email confirmation. "log" prints letters to the dev console and sends nothing. */
  EMAIL_PROVIDER: z.enum(["log", "resend"]).default("log"),
  RESEND_API_KEY: z.string().optional(),
  /** Sender, e.g. "Wordovik <hello@example.com>" on a domain verified in Resend. */
  EMAIL_FROM: z.string().optional(),
  /** Where to send operational alerts (AI budget). Optional. */
  ALERT_EMAIL: z.string().email().optional().or(z.literal("")),
  /** Shown on the privacy page: learners write here to export or delete their data. */
  CONTACT_EMAIL: z.string().email().optional().or(z.literal("")),
  /** Error monitoring, off when empty. */
  SENTRY_DSN: z.string().optional(),
  SEED_DEMO_BANK: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  // A production deploy on Vercel is checked strictly even if APP_ENV was forgotten: a build that fails with a
  // clear reason is better than a site where nobody can sign in.
  const env = EnvSchema.parse({
    ...source,
    APP_ENV: source.APP_ENV || (source.VERCEL_ENV === "production" ? "production" : undefined),
    // Vercel names the variables of a connected Upstash database its own way.
    UPSTASH_REDIS_REST_URL: source.UPSTASH_REDIS_REST_URL || source.KV_REST_API_URL,
    UPSTASH_REDIS_REST_TOKEN: source.UPSTASH_REDIS_REST_TOKEN || source.KV_REST_API_TOKEN,
  });
  if (env.EMAIL_PROVIDER === "resend" && (!env.RESEND_API_KEY || !env.EMAIL_FROM)) {
    throw new Error("EMAIL_PROVIDER=resend needs RESEND_API_KEY and EMAIL_FROM");
  }
  if (env.APP_ENV === "production") {
    if (env.AI_CHECKER === "fake") throw new Error("AI_CHECKER=fake is not allowed in production");
    if (env.DICTIONARY_PROVIDER === "fake") throw new Error("DICTIONARY_PROVIDER=fake is not allowed in production");
    if (env.TRANSLATOR_PROVIDER === "fake") throw new Error("TRANSLATOR_PROVIDER=fake is not allowed in production");
    if (!env.BETTER_AUTH_SECRET) throw new Error("BETTER_AUTH_SECRET is required in production");
    if (env.DATABASE_URL.startsWith("pglite://")) throw new Error("Use a real Postgres DATABASE_URL in production");
    if (/\/\/(?:localhost|127\.0\.0\.1)\b/.test(env.BETTER_AUTH_URL)) throw new Error("BETTER_AUTH_URL must be the public address of the site in production");
  }
  return env;
}

let cached: Env | undefined;

/** Server-side configuration, validated once per process. */
export function env(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}

/** Signs sessions and the runs of guests. The fallback is for development: production refuses to start without a secret. */
export const authSecret = () => env().BETTER_AUTH_SECRET ?? "dev-only-secret-dev-only-secret-dev-only";

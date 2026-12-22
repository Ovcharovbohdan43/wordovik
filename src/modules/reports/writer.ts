import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { toTokenUsage, ZERO_USAGE, type TokenUsage } from "@/lib/ai/pricing";
import { AppError } from "@/lib/errors";
import type { Locale } from "@/i18n/locales";
import { isWrittenIn } from "@/i18n/written-in";
import type { ReportContent, WeekStats } from "./types";

export interface WriteOutcome {
  content: ReportContent;
  usage: TokenUsage;
  model: string;
}

/** Port: turns a week of numbers into a short written review (Claude in production, a fake in tests). */
export interface ReportWriter {
  write(locale: Locale, stats: WeekStats): Promise<WriteOutcome>;
}

const LANGUAGE: Record<Locale, string> = { ru: "Russian (address the student as «вы»)", uk: "Ukrainian (address the student as «ви»)" };

const ERROR_MEANING: Record<string, string> = {
  wrong_tense: "chose the wrong tense",
  auxiliary: "wrong or missing auxiliary verb (do/does/did/have/will/be)",
  verb_form: "wrong verb form (ending, participle, -ing)",
  word_order: "word order",
  agreement: "subject and verb agreement",
  article: "articles a/an/the",
  preposition: "prepositions",
  vocabulary: "word choice",
  spelling: "spelling",
  missing_word: "a word is missing",
  extra_word: "an extra word",
  other: "other small issues",
};

export const REPORT_SYSTEM_PROMPT = `You are the student's personal English tutor at Wordovik, a grammar trainer for Russian and Ukrainian speakers. Its main trainer teaches the grammar of all 12 English tenses: the student translates short everyday sentences into English, and every answer is checked for grammar (the right tense, auxiliary verbs, verb forms, word order, agreement, articles, prepositions), not only for meaning. Translation is just the exercise format; the goal is correct grammar. The app also teaches words with spaced repetition. Once a week you write the student a short, warm, honest review of their week.

Talk about grammar skills (which tenses and grammar points are solid, which are not), never about "translation skills".

You get the week's numbers as JSON:
- answers/correct: grammar exercises (sentences to put into English) and how many were right; "previous" is the week before.
- tenses: per English tense, answers and correct answers this week.
- mistakes: how many wrong answers had each kind of mistake (one answer can have several); "meanings" explains the codes.
- mistake_examples: a few recent wrong answers (the sentence to translate and what the student wrote).
- words: word reviews and correct ones, new words started, words that are now well remembered.
- days: activity per day; active_days and best_run (longest run of days in a row).

Write:
- headline: one short line (at most 9 words) that captures the week.
- summary: 2 or 3 sentences on the week as a whole, with one or two concrete numbers.
- strengths: 1 to 3 real strengths backed by the numbers (accuracy in a tense, steady practice, progress against the previous week, words). If the week was weak, praise what is honestly good, such as showing up.
- weaknesses: 1 to 3 things to improve, from the mistakes and the weakest tenses, each with a concrete "tip" the student can do in the app next week (practise a named tense, reread its rule, review words). Use the mistake examples to make the advice specific, but do not quote whole sentences.
- next_week: 2 or 3 short, concrete steps for next week.

Rules:
- Write in the language given in the request. Keep tense names in English (Present Perfect) and English examples in English.
- Every claim must follow from the numbers. Never invent activity, scores or habits. Accuracy is correct divided by answers; call a tense strong only with at least 5 answers.
- Write as a person: no greetings, no signature, never mention artificial intelligence, models, algorithms, automation or that the text was generated.
- Each "detail" and "tip" at most 35 words. Plain text, no markdown, no emoji, no em dash or en dash characters.`;

const OutputSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  strengths: z.array(z.object({ title: z.string(), detail: z.string() })),
  weaknesses: z.array(z.object({ title: z.string(), detail: z.string(), tip: z.string() })),
  next_week: z.array(z.string()),
});

const clean = (text: string) => text.replace(/\s*[\u2013\u2014]\s*/g, ", ").replace(/\s+/g, " ").trim();

/** Compact input: only what the text is written from, field names the prompt explains. */
export function reportInput(locale: Locale, s: WeekStats) {
  return {
    language: LANGUAGE[locale],
    week: `${s.weekStart}..${s.weekEnd}`,
    level: s.level,
    answers: s.answers,
    correct: s.correct,
    previous: s.previous,
    tenses: s.tenses.map((t) => ({ tense: t.name, answers: t.attempts, correct: t.correct })),
    mistakes: Object.fromEntries(s.mistakes.map((m) => [m.type, m.count])),
    meanings: Object.fromEntries(s.mistakes.map((m) => [m.type, ERROR_MEANING[m.type] ?? m.type])),
    mistake_examples: s.mistakeExamples.map((e) => ({ tense: e.tenseId, sentence: e.source, student: e.answer, kinds: e.errorTypes })),
    words: s.words,
    days: s.days.map((d) => ({ day: d.day, answers: d.answers, word_reviews: d.reviews })),
    active_days: s.activeDays,
    best_run: s.bestRun,
  };
}

export class ClaudeReportWriter implements ReportWriter {
  constructor(
    private readonly client: Anthropic,
    private readonly model: string,
  ) {}

  async write(locale: Locale, stats: WeekStats): Promise<WriteOutcome> {
    let response;
    try {
      response = await this.client.messages.parse({
        model: this.model,
        max_tokens: 4000,
        output_config: { effort: "medium", format: zodOutputFormat(OutputSchema) },
        system: [{ type: "text", text: REPORT_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: JSON.stringify(reportInput(locale, stats)) }],
      });
    } catch (err) {
      throw new AppError("ai_unavailable", err instanceof Error ? err.message : "Report request failed");
    }
    const out = response.parsed_output;
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens" || !out || !out.headline.trim()) {
      throw new AppError("ai_unavailable", `Report writer returned no result (stop_reason=${response.stop_reason})`);
    }
    const texts = [out.headline, out.summary, ...out.next_week, ...[...out.strengths, ...out.weaknesses].flatMap((p) => Object.values(p))];
    if (!isWrittenIn(texts.join(" "), locale)) throw new AppError("ai_unavailable", `Report is not written in ${locale}`);
    return {
      model: this.model,
      usage: toTokenUsage(response.usage),
      content: {
        headline: clean(out.headline),
        summary: clean(out.summary),
        strengths: out.strengths.slice(0, 3).map((p) => ({ title: clean(p.title), detail: clean(p.detail) })),
        weaknesses: out.weaknesses.slice(0, 3).map((p) => ({ title: clean(p.title), detail: clean(p.detail), tip: clean(p.tip) })),
        nextWeek: out.next_week.slice(0, 3).map(clean).filter(Boolean),
      },
    };
  }
}

/** Deterministic writer for tests and e2e. */
export class FakeReportWriter implements ReportWriter {
  public calls = 0;

  async write(_locale: Locale, stats: WeekStats): Promise<WriteOutcome> {
    this.calls++;
    const weakest = [...stats.tenses].sort((a, b) => a.correct / a.attempts - b.correct / b.attempts)[0];
    return {
      model: "fake",
      usage: { ...ZERO_USAGE, inputTokens: 900, outputTokens: 400 },
      content: {
        headline: `Неделя: ${stats.answers} ответов`,
        summary: `Вы занимались ${stats.activeDays} дн. и ответили верно на ${stats.correct} из ${stats.answers}.`,
        strengths: [{ title: "Регулярность", detail: `Активных дней: ${stats.activeDays}.` }],
        weaknesses: weakest
          ? [{ title: weakest.name, detail: `Верно ${weakest.correct} из ${weakest.attempts}.`, tip: `Потренируйте ${weakest.name}.` }]
          : [],
        nextWeek: ["Заниматься каждый день."],
      },
    };
  }
}

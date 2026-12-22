import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { toTokenUsage, ZERO_USAGE, type TokenUsage } from "@/lib/ai/pricing";
import { AppError } from "@/lib/errors";
import type { Locale } from "@/i18n/locales";
import { matchesAccepted } from "./normalize";
import { buildCheckerUserMessage, CHECKER_SYSTEM_PROMPT, type CheckerTask } from "./prompt";
import { CheckResultSchema, type CheckResult } from "./schema";

export interface CheckOutcome {
  result: CheckResult;
  usage: TokenUsage;
  model: string;
}

/** Port for answer checking: Claude in production, a deterministic fake in tests/e2e. */
export interface AnswerChecker {
  check(task: CheckerTask): Promise<CheckOutcome>;
}

export class ClaudeAnswerChecker implements AnswerChecker {
  constructor(
    private readonly client: Anthropic,
    private readonly model: string,
  ) {}

  async check(task: CheckerTask): Promise<CheckOutcome> {
    let response;
    try {
      response = await this.client.messages.parse({
        model: this.model,
        max_tokens: 4000,
        // Simple judgement task: low effort keeps (billed) thinking tokens small.
        output_config: { effort: "low", format: zodOutputFormat(CheckResultSchema) },
        system: [{ type: "text", text: CHECKER_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: buildCheckerUserMessage(task) }],
      });
    } catch (err) {
      throw new AppError("ai_unavailable", err instanceof Error ? err.message : "AI request failed");
    }
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens" || !response.parsed_output) {
      throw new AppError("ai_unavailable", `Checker returned no result (stop_reason=${response.stop_reason})`);
    }
    return { result: response.parsed_output, usage: toTokenUsage(response.usage), model: this.model };
  }
}

const FAKE_TEXT: Record<Locale, { explanation: string; summary: string; ok: string }> = {
  ru: { explanation: "Ответ не совпадает с ожидаемым переводом.", summary: "Есть ошибки.", ok: "Верно." },
  uk: { explanation: "Відповідь не збігається з очікуваним перекладом.", summary: "Є помилки.", ok: "Правильно." },
};

/** Deterministic, free checker for tests and local UI work. Never used in production. */
export class FakeAnswerChecker implements AnswerChecker {
  public calls: CheckerTask[] = [];

  async check(task: CheckerTask): Promise<CheckOutcome> {
    this.calls.push(task);
    const text = FAKE_TEXT[task.feedbackLocale];
    const correct = matchesAccepted(task.answer, task.acceptedAnswers);
    const expected = task.acceptedAnswers[0] ?? "";
    return {
      model: "fake",
      usage: { ...ZERO_USAGE, inputTokens: 100, outputTokens: 50 },
      result: correct
        ? { is_correct: true, used_tense: task.targetTense, corrected_answer: task.answer, errors: [], summary: text.ok }
        : {
            is_correct: false,
            used_tense: null,
            corrected_answer: expected,
            errors: [
              {
                type: "wrong_tense",
                fragment: task.answer,
                explanation: text.explanation,
                correct_form: expected,
                rule_tense: task.targetTense,
                rule_section: "formula",
              },
            ],
            summary: text.summary,
          },
    };
  }
}

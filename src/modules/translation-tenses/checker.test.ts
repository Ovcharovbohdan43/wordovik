import type Anthropic from "@anthropic-ai/sdk";
import { AppError } from "@/lib/errors";
import { ClaudeAnswerChecker, FakeAnswerChecker } from "./checker";
import { CHECKER_SYSTEM_PROMPT } from "./prompt";
import type { CheckResult } from "./schema";

const task = {
  feedbackLocale: "ru" as const,
  targetTense: "present_perfect" as const,
  sourceText: "Я уже прочитал эту книгу.",
  acceptedAnswers: ["I have already read this book."],
  answer: "I already read this book",
};

const result: CheckResult = {
  is_correct: false,
  used_tense: "past_simple",
  corrected_answer: "I have already read this book.",
  errors: [],
  summary: "Нужен Present Perfect.",
};

function fakeClient(parse: (...args: unknown[]) => unknown) {
  return { messages: { parse } } as unknown as Anthropic;
}

describe("ClaudeAnswerChecker", () => {
  it("sends a cached system prompt, low effort and structured output; maps usage", async () => {
    const parse = vi.fn().mockResolvedValue({
      stop_reason: "end_turn",
      parsed_output: result,
      usage: { input_tokens: 150, output_tokens: 300, cache_read_input_tokens: 1200, cache_creation_input_tokens: 0 },
    });
    const outcome = await new ClaudeAnswerChecker(fakeClient(parse), "claude-haiku-5-5").check(task);

    const params = parse.mock.calls[0]![0] as Record<string, any>;
    expect(params.model).toBe("claude-haiku-5-5");
    expect(params.system[0]).toMatchObject({ text: CHECKER_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } });
    expect(params.output_config.effort).toBe("low");
    expect(params.output_config.format.type).toBe("json_schema");
    expect(params).not.toHaveProperty("temperature");
    expect(outcome.result).toEqual(result);
    expect(outcome.usage).toEqual({ inputTokens: 150, outputTokens: 300, cacheReadTokens: 1200, cacheWriteTokens: 0 });
  });

  it.each(["refusal", "max_tokens"])("fails with ai_unavailable on stop_reason=%s", async (stop_reason) => {
    const parse = vi.fn().mockResolvedValue({ stop_reason, parsed_output: null, usage: {} });
    await expect(new ClaudeAnswerChecker(fakeClient(parse), "m").check(task)).rejects.toMatchObject({
      code: "ai_unavailable",
    });
  });

  it("wraps transport errors", async () => {
    const parse = vi.fn().mockRejectedValue(new Error("network down"));
    const err = await new ClaudeAnswerChecker(fakeClient(parse), "m").check(task).catch((e) => e);
    expect(err).toBeInstanceOf(AppError);
    expect(err.code).toBe("ai_unavailable");
  });
});

describe("FakeAnswerChecker", () => {
  it("accepts reference answers and rejects others with localized text", async () => {
    const fake = new FakeAnswerChecker();
    expect((await fake.check({ ...task, answer: "I've already read this book" })).result.is_correct).toBe(true);
    const wrong = await fake.check({ ...task, feedbackLocale: "uk" });
    expect(wrong.result.is_correct).toBe(false);
    expect(wrong.result.errors[0]!.explanation).toMatch(/Відповідь/);
    expect(fake.calls).toHaveLength(2);
  });
});

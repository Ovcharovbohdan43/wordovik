import type Anthropic from "@anthropic-ai/sdk";
import { stats } from "./fixtures";
import { ClaudeReportWriter, FakeReportWriter, REPORT_SYSTEM_PROMPT, reportInput } from "./writer";

const usage = { input_tokens: 900, output_tokens: 300, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const calls: unknown[] = [];
const client = (response: unknown, fail = false) =>
  ({
    messages: {
      parse: async (req: unknown) => {
        calls.push(req);
        if (fail) throw new Error("boom");
        return response;
      },
    },
  }) as unknown as Anthropic;

const out = {
  headline: "Хорошая неделя \u2014 стабильно",
  summary: "Вы ответили на 12 заданий.",
  strengths: [1, 2, 3, 4].map((i) => ({ title: `S${i}`, detail: "d" })),
  weaknesses: [{ title: "Present Perfect", detail: "2 из 4", tip: "Повторите правило \u2013 и потренируйтесь." }],
  next_week: ["a", "b", "c", "d"],
};

it("sends compact numbers with the language and caches the instructions", async () => {
  const w = new ClaudeReportWriter(client({ stop_reason: "end_turn", usage, parsed_output: out }), "m");
  const res = await w.write("ru", stats);
  const req = calls.at(-1) as { model: string; system: { cache_control: unknown; text: string }[]; messages: { content: string }[] };
  expect(req.model).toBe("m");
  expect(req.system[0]).toMatchObject({ text: REPORT_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } });
  const input = JSON.parse(req.messages[0]!.content);
  expect(input.language).toMatch(/Russian/);
  expect(input.mistakes).toEqual({ auxiliary: 2 });
  expect(input.meanings.auxiliary).toMatch(/auxiliary/);

  expect(res.content.headline).toBe("Хорошая неделя, стабильно");
  expect(res.content.weaknesses[0]!.tip).toBe("Повторите правило, и потренируйтесь.");
  expect(res.content.strengths).toHaveLength(3);
  expect(res.content.nextWeek).toHaveLength(3);
  expect(res.usage.inputTokens).toBe(900);
});

it("does not show a Ukrainian learner a report in Russian", async () => {
  const w = new ClaudeReportWriter(client({ stop_reason: "end_turn", usage, parsed_output: out }), "m");
  await expect(w.write("uk", stats)).rejects.toMatchObject({ code: "ai_unavailable" });
  expect(reportInput("uk", stats).language).toMatch(/Ukrainian/);
});

it("never tells the learner it is generated", () => {
  expect(REPORT_SYSTEM_PROMPT).toMatch(/never mention artificial intelligence/);
});

it("maps failures to ai_unavailable", async () => {
  await expect(new ClaudeReportWriter(client(null, true), "m").write("ru", stats)).rejects.toMatchObject({ code: "ai_unavailable" });
  for (const response of [
    { stop_reason: "refusal", usage, parsed_output: null },
    { stop_reason: "max_tokens", usage, parsed_output: out },
    { stop_reason: "end_turn", usage, parsed_output: { ...out, headline: " " } },
  ]) {
    await expect(new ClaudeReportWriter(client(response), "m").write("ru", stats)).rejects.toMatchObject({ code: "ai_unavailable" });
  }
});

it("builds input with days and tenses, and the fake writer names the weakest tense", async () => {
  const input = reportInput("ru", stats);
  expect(input.days[0]).toEqual({ day: "2026-12-07", answers: 4, word_reviews: 5 });
  expect(input.tenses[1]).toEqual({ tense: "Present Perfect", answers: 4, correct: 2 });
  const fake = new FakeReportWriter();
  const res = await fake.write("ru", stats);
  expect(res.content.weaknesses[0]!.title).toBe("Present Perfect");
  expect(fake.calls).toBe(1);
  expect((await fake.write("ru", { ...stats, tenses: [] })).content.weaknesses).toEqual([]);
});

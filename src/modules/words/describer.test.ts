import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { ClaudeWordDescriber, FakeWordDescriber } from "./describer";

const usage = { input_tokens: 100, output_tokens: 40, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const client = (response: unknown, fail = false) =>
  ({ messages: { parse: async () => { if (fail) throw new Error("boom"); return response; } } }) as unknown as Anthropic;

describe("ClaudeWordDescriber", () => {
  it("returns the base form, part of speech, level and a cleaned example", async () => {
    const d = new ClaudeWordDescriber(
      client({
        stop_reason: "end_turn",
        usage,
        parsed_output: { is_english: true, lemma: " go ", part_of_speech: "verb", level: "A1", example: "We go home \u2014 now." },
      }),
      "m",
    );
    const out = await d.describe("went", null);
    expect(out.description).toEqual({ lemma: "go", pos: "verb", level: "A1", example: "We go home , now." });
    expect(out.usage.inputTokens).toBe(100);
  });

  it("returns null for words that are not English", async () => {
    const d = new ClaudeWordDescriber(
      client({ stop_reason: "end_turn", usage, parsed_output: { is_english: false, lemma: "privet", part_of_speech: "noun", level: "A1", example: "x." } }),
      "m",
    );
    expect((await d.describe("privet", "def")).description).toBeNull();
  });

  it("maps failures to ai_unavailable", async () => {
    await expect(new ClaudeWordDescriber(client(null, true), "m").describe("x", null)).rejects.toMatchObject({ code: "ai_unavailable" });
    await expect(
      new ClaudeWordDescriber(client({ stop_reason: "refusal", usage, parsed_output: null }), "m").describe("x", null),
    ).rejects.toMatchObject({ code: "ai_unavailable" });
  });
});

it("fake describer rejects words starting with zz", async () => {
  const f = new FakeWordDescriber();
  expect((await f.describe("zzx")).description).toBeNull();
  expect((await f.describe("Kettle")).description?.lemma).toBe("kettle");
});

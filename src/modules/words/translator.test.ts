import type Anthropic from "@anthropic-ai/sdk";
import { AppError } from "@/lib/errors";
import { buildTranslatorUserMessage, ClaudeWordTranslator, cleanTranslations, FakeWordTranslator, isExampleInLanguage, isInLanguage, translatorSystemPrompt } from "./translator";

const items = [
  { id: "w_cat", lemma: "cat", pos: "noun", example: "The cat sleeps.", definition: "An animal." },
  { id: "w_run", lemma: "run", pos: "verb", example: "I run every day.", definition: null },
];
const usage = { input_tokens: 100, output_tokens: 40, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

function client(response: unknown) {
  const parse = vi.fn(async () => response);
  return { parse, client: { messages: { parse } } as unknown as Anthropic };
}

it("sends short ids, the target language and a cached system prompt, and maps results back", async () => {
  const { parse, client: c } = client({
    stop_reason: "end_turn",
    usage,
    parsed_output: {
      items: [
        { id: "1", translations: [" кошка ", "кот", "кошка"], example_translation: "Кошка спит." },
        { id: "2", translations: ["бегать — бежать", "run", "бігати"], example_translation: "Я бегаю каждый день." },
        { id: "9", translations: ["лишнее"], example_translation: "x" },
      ],
    },
  });
  const out = await new ClaudeWordTranslator(c, "claude-haiku-5-5").translate("ru", items);
  expect(out.results.get("w_cat")).toEqual({ translations: ["кошка", "кот"], exampleTranslation: "Кошка спит." });
  expect(out.results.get("w_run")?.translations).toEqual(["бегать - бежать"]);
  expect(out.results.size).toBe(2);
  expect(out.usage.inputTokens).toBe(100);

  const req = (parse.mock.calls[0] as unknown[])[0] as { system: { text: string; cache_control: unknown }[]; messages: { content: string }[] };
  expect(req.system[0]!.text).toBe(translatorSystemPrompt("ru"));
  expect(req.system[0]!.text).toContain("Target language: Russian");
  expect(req.system[0]!.cache_control).toEqual({ type: "ephemeral" });
  expect(req.messages[0]!.content).toContain("Target language: Russian");
  expect(req.messages[0]!.content).toContain('"id":"1","word":"cat"');
});

it("drops an example translation with Latin letters or letters of the other language", async () => {
  const { client: c } = client({
    stop_reason: "end_turn",
    usage,
    parsed_output: {
      items: [
        { id: "1", translations: ["кіт"], example_translation: "Кіт спить на ліжку." },
        { id: "2", translations: ["бігати"], example_translation: "У її каблučці є діамант." },
      ],
    },
  });
  const out = await new ClaudeWordTranslator(c, "m").translate("uk", items);
  expect(out.results.get("w_cat")?.exampleTranslation).toBe("Кіт спить на ліжку.");
  expect(out.results.has("w_run")).toBe(false);

  const { client: ru } = client({
    stop_reason: "end_turn",
    usage,
    parsed_output: { items: [{ id: "1", translations: ["кошка"], example_translation: "Кішка спить." }] },
  });
  expect((await new ClaudeWordTranslator(ru, "m").translate("ru", items)).results.size).toBe(0);
});

it("allows English words in an example translation only when they are quoted from the English sentence", () => {
  const en = 'English has many irregular verbs, like "go" and "went".';
  expect(isExampleInLanguage("В английском много неправильных глаголов, например go и went.", "ru", en)).toBe(true);
  expect(isExampleInLanguage("Мой старый CD-плеер всё ещё работает.", "ru", "My old CD player still works.")).toBe(true);
  expect(isExampleInLanguage("В английском много irregular глаголов.", "ru", "English has many verbs.")).toBe(false);
  expect(isExampleInLanguage("У її каблučці є діамант.", "uk", "Her ring has a diamond.")).toBe(false);
});

it("maps refusals and API failures to ai_unavailable", async () => {
  await expect(
    new ClaudeWordTranslator(client({ stop_reason: "refusal", usage, parsed_output: null }).client, "m").translate("uk", items),
  ).rejects.toBeInstanceOf(AppError);
  const failing = { messages: { parse: vi.fn(async () => Promise.reject(new Error("boom"))) } } as unknown as Anthropic;
  await expect(new ClaudeWordTranslator(failing, "m").translate("uk", items)).rejects.toMatchObject({ code: "ai_unavailable" });
});

it("cleans translation lists and drops entries in the wrong language", () => {
  expect(cleanTranslations(["а", " а ", "", "б", "в", "г"], "ru")).toEqual(["а", "б", "в"]);
  expect(cleanTranslations(["también", "объект", "теж", "також"], "uk")).toEqual(["теж", "також"]);
  expect(isInLanguage("привіт", "ru")).toBe(false);
  expect(isInLanguage("будь ласка", "uk")).toBe(true);
});

it("leaves a word untranslated when nothing usable comes back", async () => {
  const { client: c } = client({
    stop_reason: "end_turn",
    usage,
    parsed_output: { items: [{ id: "1", translations: ["gato"], example_translation: "El gato." }] },
  });
  const out = await new ClaudeWordTranslator(c, "m").translate("uk", items);
  expect(out.results.size).toBe(0);
});

it("uses a Ukrainian-specific system prompt", () => {
  expect(translatorSystemPrompt("uk")).toContain('hello = "привіт"');
});

it("builds a Ukrainian request", () => {
  expect(buildTranslatorUserMessage("uk", items)).toContain("Target language: Ukrainian");
});

it("fake translator is deterministic", async () => {
  const fake = new FakeWordTranslator();
  const out = await fake.translate("uk", items);
  expect(out.results.get("w_cat")).toEqual({ translations: ["uk:cat"], exampleTranslation: "uk: The cat sleeps." });
  expect(fake.calls).toEqual([{ locale: "uk", ids: ["w_cat", "w_run"] }]);
});

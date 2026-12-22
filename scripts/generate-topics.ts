/**
 * Generates grammar topic articles (ru + uk) with Claude and writes them to
 * src/content/reference/{locale}/topics/{id}.json. Output must be reviewed by a human.
 *
 * Two requests per article: the Russian article, then its Ukrainian version from the same JSON, so both
 * have the same structure and English examples (a schema with both locales is too large for structured outputs).
 *
 *   npm run content:topics                    # missing articles only
 *   npm run content:topics -- --force         # regenerate all
 *   npm run content:topics -- to_be inversion # only these
 */
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { TopicReferenceSchema } from "../src/content/reference/topic-schema";
import {
  CATALOG,
  getCatalogEntry,
  isTopicId,
  TOPIC_IDS,
  type GrammarLevel,
  type TopicId,
} from "../src/modules/grammar/catalog";

const OUT = path.join(process.cwd(), "src/content/reference");
const model = process.env.ANTHROPIC_CONTENT_MODEL ?? "claude-opus-5-5";
const client = new Anthropic({ maxRetries: 3, timeout: 15 * 60_000 });

const SYSTEM = `You are an experienced English teacher who writes a grammar reference for adults
whose native language is Russian or Ukrainian. Each article is a page of a website, read on screen.

Language:
- Write the article in Russian. English examples, formulas and grammar terms like "Present Simple" stay in English.
- Accuracy first: every English example must be correct, natural modern English. Translations must be natural, not word for word.
- Never use the em dash or en dash characters anywhere, not even in examples; use commas, colons or parentheses. No emoji.
- The only arrow allowed is "→". In the Russian text do not quote Ukrainian words.
- Use **double asterisks** sparingly to mark the key word or form in a text block.

Building blocks (choose what helps understanding, vary them, do not use every type in every article):
- "text": short explanation. Keep paragraphs short.
- "formulas": sentence patterns with symbols S (subject), V (base verb), V-ing, V2 (past form), V3 (past participle), O (object). Use for any structure that can be shown as a pattern.
- "table": forms, comparisons, overviews (e.g. pronoun tables, spelling rules, all conditional types).
- "examples": a set of illustrative sentences.
- "callout": tip (memory trick), warning (typical trap), note (detail).
- "timeline": a time-axis scheme; use only where time relations matter (tenses, sequence of events, conditionals about past/present).
- "steps": a decision chart "if this, use that"; use when the learner must choose between forms.
- "transform": before/after pairs; use for conversions (active to passive, direct to reported speech, neutral to inverted).

Depth follows the CEFR level of the article: A1-A2 very simple explanations and everyday examples;
B1-B2 more nuance and contrast; C1-C2 precise, with register notes and authentic-sounding formal examples.
In "mistakes", focus on errors caused by Russian/Ukrainian interference.`;

const UK_SYSTEM = `You translate a Russian grammar article for an English-learning website into Ukrainian.
- Keep the JSON structure exactly: the same sections, blocks, order and number of items.
- Translate every Russian text into natural literary Ukrainian (no Russianisms, no surzhyk), using standard Ukrainian grammar terminology.
- Keep all English text unchanged: examples, formulas, "result", "from", "to", "wrong", "right", "exampleEn", English words inside explanations.
- Translations of English examples must be natural Ukrainian, made from the English sentence, not word for word from the Russian.
- If an explanation compares English with Russian, compare with Ukrainian instead and adjust the point if the languages differ.
- Keep "related", "type", "tone" and all numbers unchanged.
- Never use the em dash or en dash characters; no emoji. Keep **double asterisks** where they are.`;

const LEVEL_HINT: Record<GrammarLevel, string> = {
  A1: "absolute beginner: short sentences, everyday vocabulary",
  A2: "elementary: everyday situations, simple contrasts",
  B1: "intermediate: connected speech, clear contrasts between similar forms",
  B2: "upper-intermediate: nuance, natural usage, precise contrasts",
  C1: "advanced: style, emphasis, formal and academic writing",
  C2: "proficiency: fine distinctions, register, rare structures",
};

async function generate(id: TopicId, force: boolean) {
  const entry = getCatalogEntry(id);
  const others = CATALOG.filter((e) => e.id !== id)
    .map((e) => `${e.id} (${e.level}, ${e.name})`)
    .join("; ");
  // A Russian article left by an interrupted run is reused: only its Ukrainian version is missing.
  const ruFile = path.join(OUT, "ru", "topics", `${id}.json`);
  const existing =
    !force && (await exists(ruFile))
      ? TopicReferenceSchema.parse(
          JSON.parse(await fs.readFile(ruFile, "utf-8")),
        )
      : null;
  const ruUsage = { input_tokens: 0, output_tokens: 0 };
  const ru = existing ?? (await generateRu());

  async function generateRu() {
    const ruStream = client.messages.stream({
      model,
      max_tokens: 32000,
      output_config: {
        effort: "medium",
        format: zodOutputFormat(TopicReferenceSchema),
      },
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: `Write the article "${entry.name}" (id: ${id}), level ${entry.level} (${LEVEL_HINT[entry.level]}).
Scope: ${entry.scope}
The site has separate pages for each of the 12 tenses, so explain tense forms here only as far as this topic needs.
For "related", choose 2-4 ids from: ${others}.`,
        },
      ],
    });
    const ruResponse = await ruStream.finalMessage();
    const out = ruResponse.parsed_output;
    if (!out)
      throw new Error(
        `${id}: no ru output (stop_reason=${ruResponse.stop_reason})`,
      );
    await write("ru", id, out);
    ruUsage.input_tokens = ruResponse.usage.input_tokens;
    ruUsage.output_tokens = ruResponse.usage.output_tokens;
    return out;
  }

  const ukStream = client.messages.stream({
    model,
    max_tokens: 32000,
    output_config: {
      effort: "low",
      format: zodOutputFormat(TopicReferenceSchema),
    },
    system: UK_SYSTEM,
    messages: [{ role: "user", content: JSON.stringify(ru) }],
  });
  const ukResponse = await ukStream.finalMessage();
  if (!ukResponse.parsed_output)
    throw new Error(
      `${id}: no uk output (stop_reason=${ukResponse.stop_reason})`,
    );
  await write("uk", id, ukResponse.parsed_output);

  const usage = {
    input_tokens: ruUsage.input_tokens + ukResponse.usage.input_tokens,
    output_tokens: ruUsage.output_tokens + ukResponse.usage.output_tokens,
  };
  console.log(
    `${id}: ok (in ${usage.input_tokens}, out ${usage.output_tokens})`,
  );
  return usage;
}

async function write(locale: "ru" | "uk", id: TopicId, data: unknown) {
  const file = path.join(OUT, locale, "topics", `${id}.json`);
  await fs.writeFile(file, JSON.stringify(data, null, 2) + "\n", "utf-8");
}

async function exists(file: string) {
  return fs.access(file).then(
    () => true,
    () => false,
  );
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const requested = args.filter(isTopicId);
  const targets: TopicId[] = [];
  for (const id of requested.length ? requested : TOPIC_IDS) {
    const done =
      (await exists(path.join(OUT, "ru", "topics", `${id}.json`))) &&
      (await exists(path.join(OUT, "uk", "topics", `${id}.json`)));
    if (force || !done) targets.push(id);
  }
  console.log(`Generating ${targets.length} article(s) with ${model}`);
  const queue = [...targets];
  const failures: string[] = [];
  let input = 0;
  let output = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let id = queue.shift(); id; id = queue.shift()) {
        await generate(id, force)
          .then((u) => {
            input += u.input_tokens;
            output += u.output_tokens;
          })
          .catch((err) => {
            failures.push(id);
            console.error(
              `${id}: failed`,
              err instanceof Error ? err.message : err,
            );
          });
      }
    }),
  );
  console.log(`Tokens: in ${input}, out ${output}`);
  if (failures.length) {
    console.error(`Failed: ${failures.join(", ")}`);
    process.exit(1);
  }
}

main();

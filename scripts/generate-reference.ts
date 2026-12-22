/**
 * Generates tense reference pages (ru + uk) with Claude and writes them to
 * src/content/reference/{locale}/{tense}.json. Output must be reviewed by a human.
 *
 *   npm run content:reference                 # missing pages only
 *   npm run content:reference -- --force      # regenerate all
 *   npm run content:reference -- present_simple past_simple
 */
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { TenseReferenceSchema } from "../src/content/reference/schema";
import { getTense, isTenseId, TENSE_IDS, type TenseId } from "../src/modules/tenses/tenses";

const OUT = path.join(process.cwd(), "src/content/reference");
const model = process.env.ANTHROPIC_CONTENT_MODEL ?? "claude-opus-5-5";
const client = new Anthropic();

const PairSchema = z.object({ ru: TenseReferenceSchema, uk: TenseReferenceSchema });

const SYSTEM = `You are an experienced English teacher who writes a grammar reference for adult beginners
whose native language is Russian or Ukrainian. Write clearly and simply, as for someone who has forgotten school grammar.
Requirements:
- Produce two versions of the same page: "ru" fully in Russian, "uk" fully in natural literary Ukrainian (no Russianisms, no surzhyk).
  English examples, formulas and tense names stay in English.
- Accuracy first: every English example must be correct, natural modern English.
- Use symbols in formulas: S (subject), V (base verb), V-ing, V2 (past form), V3 (past participle).
- In "mistakes", focus on errors caused by Russian/Ukrainian interference.
- Never use the em dash or en dash characters; use commas, colons or parentheses instead. No emoji.`;

async function generate(tenseId: TenseId) {
  const tense = getTense(tenseId);
  const response = await client.messages.parse({
    model,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(PairSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Write the reference page for the English tense "${tense.name}" (id: ${tenseId}).
For "comparison", choose from these ids: ${TENSE_IDS.filter((t) => t !== tenseId).join(", ")}.`,
      },
    ],
  });
  if (!response.parsed_output) throw new Error(`${tenseId}: no output (stop_reason=${response.stop_reason})`);
  for (const locale of ["ru", "uk"] as const) {
    const file = path.join(OUT, locale, `${tenseId}.json`);
    await fs.writeFile(file, JSON.stringify(response.parsed_output[locale], null, 2) + "\n", "utf-8");
  }
  const u = response.usage;
  console.log(`${tenseId}: ok (in ${u.input_tokens}, out ${u.output_tokens})`);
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
  const requested = args.filter(isTenseId);
  const targets: TenseId[] = [];
  for (const t of requested.length ? requested : TENSE_IDS) {
    const done = (await exists(path.join(OUT, "ru", `${t}.json`))) && (await exists(path.join(OUT, "uk", `${t}.json`)));
    if (force || !done) targets.push(t);
  }
  console.log(`Generating ${targets.length} page(s) with ${model}`);
  const queue = [...targets];
  const failures: string[] = [];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let t = queue.shift(); t; t = queue.shift()) {
        await generate(t).catch((err) => {
          failures.push(t);
          console.error(`${t}: failed`, err instanceof Error ? err.message : err);
        });
      }
    }),
  );
  if (failures.length) {
    console.error(`Failed: ${failures.join(", ")}`);
    process.exit(1);
  }
}

main();

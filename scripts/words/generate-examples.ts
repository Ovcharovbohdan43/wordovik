/**
 * Writes an example sentence for every word in src/content/words/*.json that has none, using the
 * Message Batches API (50% cheaper, async). The example pins the sense that gets translated.
 *
 *   npm run words:examples                    # submit, wait, collect
 *   npm run words:examples -- submit          # only submit (prints batch id)
 *   npm run words:examples -- collect <id>    # collect a finished batch
 */
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { WORD_LEVELS, type WordLevel } from "../../src/modules/words/levels";

const DIR = path.join(process.cwd(), "src/content/words");
const model = process.env.ANTHROPIC_CONTENT_MODEL ?? "claude-opus-5-5";
const PER_REQUEST = 60;
const client = new Anthropic();

interface ListItem {
  lemma: string;
  pos: string;
  level: WordLevel;
  example?: string;
  source?: string;
}

const OutputSchema = z.object({ items: z.array(z.object({ id: z.string(), example: z.string() })) });

const SYSTEM = `You write example sentences for an English vocabulary trainer used by adult native speakers of Russian and Ukrainian.

For each item you get a word, its part of speech and its CEFR level. Write ONE example sentence that:
- uses the word in exactly that part of speech, in the sense in which learners meet it at that level
  (for a word that is also a common word in another part of speech, the sentence must make this sense unmistakable,
  e.g. "can" noun: "She opened a can of beans.");
- is short, natural, modern English that a native speaker would say; A1 and A2 at most 10 words, other levels at most 16;
- uses vocabulary no harder than the level, apart from the word itself;
- contains the word itself (inflected forms are fine), is a complete sentence and ends with punctuation;
- is neutral in content: no politics, religion, violence or brand names.

Never use the em dash or en dash characters. Return one result per item with the same "id".`;

async function readLists(): Promise<Map<WordLevel, ListItem[]>> {
  const lists = new Map<WordLevel, ListItem[]>();
  for (const level of WORD_LEVELS) {
    lists.set(level, JSON.parse(await fs.readFile(path.join(DIR, `${level.toLowerCase()}.json`), "utf-8")));
  }
  return lists;
}

function chunkKey(level: WordLevel, index: number) {
  return `${level}__${index}`;
}

async function submit(): Promise<string | null> {
  const lists = await readLists();
  const format = zodOutputFormat(OutputSchema);
  const requests = [];
  for (const [level, items] of lists) {
    const missing = items.filter((i) => !i.example);
    for (let c = 0; c * PER_REQUEST < missing.length; c++) {
      const chunk = missing.slice(c * PER_REQUEST, (c + 1) * PER_REQUEST);
      const lines = chunk.map((i, n) => JSON.stringify({ id: String(n + 1), word: i.lemma, part_of_speech: i.pos, level }));
      requests.push({
        custom_id: chunkKey(level, c),
        params: {
          model,
          max_tokens: 12000,
          output_config: { effort: "low" as const, format: { type: format.type, schema: format.schema } },
          system: SYSTEM,
          messages: [{ role: "user" as const, content: lines.join("\n") }],
        },
      });
    }
  }
  if (!requests.length) {
    console.log("Every word already has an example");
    return null;
  }
  const batch = await client.messages.batches.create({ requests });
  console.log(`Submitted batch ${batch.id}: ${requests.length} requests (model ${model})`);
  return batch.id;
}

async function waitFor(batchId: string) {
  for (;;) {
    const batch = await client.messages.batches.retrieve(batchId);
    if (batch.processing_status === "ended") return;
    console.log(`  ${batch.processing_status}: ${batch.request_counts.processing} processing, ${batch.request_counts.succeeded} done`);
    await new Promise((r) => setTimeout(r, 30_000));
  }
}

async function collect(batchId: string) {
  await waitFor(batchId);
  // Chunks were cut from the list of words missing examples at submit time; rebuild the same view.
  const lists = await readLists();
  const missingByLevel = new Map([...lists].map(([level, items]) => [level, items.filter((i) => !i.example)]));
  let filled = 0;
  let failed = 0;
  let outputTokens = 0;
  for await (const entry of await client.messages.batches.results(batchId)) {
    const [level, index] = entry.custom_id.split("__") as [WordLevel, string];
    if (entry.result.type !== "succeeded") {
      failed++;
      console.error(`${entry.custom_id}: ${entry.result.type}`);
      continue;
    }
    outputTokens += entry.result.message.usage.output_tokens;
    const text = entry.result.message.content.find((b) => b.type === "text");
    const parsed = text ? OutputSchema.safeParse(JSON.parse(text.text)) : null;
    if (!parsed?.success) {
      failed++;
      console.error(`${entry.custom_id}: unparseable output`);
      continue;
    }
    const chunk = missingByLevel.get(level)!.slice(Number(index) * PER_REQUEST, (Number(index) + 1) * PER_REQUEST);
    for (const r of parsed.data.items) {
      const item = chunk[Number(r.id) - 1];
       
      const example = r.example.replace(/[\u0000-\u001f]/g, "").trim().replace(/[\u2013\u2014]/g, ",");
      if (item && !item.example && example.length >= 3 && example.length <= 200) {
        item.example = example;
        filled++;
      }
    }
  }
  for (const [level, items] of lists) {
    await fs.writeFile(path.join(DIR, `${level.toLowerCase()}.json`), JSON.stringify(items, null, 2) + "\n", "utf-8");
  }
  console.log(`Filled ${filled} examples, ${failed} failed request(s), ${outputTokens} output tokens`);
}

async function main() {
  const [cmd, id] = process.argv.slice(2);
  if (cmd === "collect" && id) return collect(id);
  const batchId = await submit();
  if (batchId && cmd !== "submit") await collect(batchId);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

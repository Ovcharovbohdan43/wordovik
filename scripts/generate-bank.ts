/**
 * Generates the exercise bank with the Message Batches API (50% cheaper, async).
 *
 *   npm run bank:generate                # submit a batch, wait, collect
 *   npm run bank:generate -- submit      # only submit (prints batch id)
 *   npm run bank:generate -- collect <batch_id>
 *
 * Output: src/content/bank/generated/<tense>.json (review before importing).
 */
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { BankFileSchema, cleanBankItems, LEVELS, type BankItem } from "../src/modules/translation-tenses/bank";
import { getTense, TENSE_IDS, type TenseId } from "../src/modules/tenses/tenses";

const OUT = path.join(process.cwd(), "src/content/bank/generated");
const model = process.env.ANTHROPIC_CONTENT_MODEL ?? "claude-opus-5-5";
const PER_REQUEST = Number(process.env.BANK_ITEMS_PER_REQUEST ?? 15);
const client = new Anthropic();

/** Levels at which each tense is usually taught. */
const LEVELS_BY_TENSE: Record<TenseId, (typeof LEVELS)[number][]> = {
  present_simple: ["A1", "A2"],
  present_continuous: ["A1", "A2"],
  past_simple: ["A1", "A2", "B1"],
  future_simple: ["A1", "A2"],
  present_perfect: ["A2", "B1", "B2"],
  past_continuous: ["A2", "B1"],
  future_continuous: ["B1", "B2"],
  past_perfect: ["B1", "B2"],
  present_perfect_continuous: ["B1", "B2"],
  future_perfect: ["B1", "B2"],
  past_perfect_continuous: ["B2", "C1"],
  future_perfect_continuous: ["B2", "C1"],
};

const ItemsSchema = z.object({
  items: z.array(
    z.object({
      ru: z.string().describe("Sentence in Russian"),
      uk: z.string().describe("The same sentence in natural Ukrainian"),
      accepted: z.array(z.string()).describe("2-5 correct English translations, all in the target tense"),
    }),
  ),
});

const SYSTEM = `You create translation exercises for Russian and Ukrainian speakers learning English tenses.
Rules for every item:
- The Russian sentence and its Ukrainian version mean exactly the same; Ukrainian is natural literary Ukrainian.
- The correct English translation must clearly require the target tense: include context or time markers that rule out
  other tenses. Avoid sentences where several tenses are equally natural.
- "accepted" lists 2-5 different correct, natural English translations, all in the target tense (contractions,
  synonyms, word order variants). The first one is the most typical.
- Everyday topics, varied vocabulary and subjects (I, you, he, she, we, they, names). No repeated sentence patterns.
- Length matches the level: A1-A2 short and simple, B1-B2 one clause plus context, C1 may have two clauses.
- Never use the em dash or en dash characters.`;

function requestsFor(tenseId: TenseId) {
  return LEVELS_BY_TENSE[tenseId].map((level) => {
    const format = zodOutputFormat(ItemsSchema);
    return {
      custom_id: `${tenseId}__${level}`,
      params: {
        model,
        max_tokens: 16000,
        output_config: { effort: "medium" as const, format: { type: format.type, schema: format.schema } },
        system: SYSTEM,
        messages: [
          {
            role: "user" as const,
            content: `Target tense: ${getTense(tenseId).name}. Level: ${level}. Create ${PER_REQUEST} items.`,
          },
        ],
      },
    };
  });
}

async function submit(): Promise<string> {
  const requests = TENSE_IDS.flatMap(requestsFor);
  const batch = await client.messages.batches.create({ requests });
  console.log(`Submitted batch ${batch.id} with ${requests.length} requests (model ${model})`);
  return batch.id;
}

async function waitFor(batchId: string) {
  for (;;) {
    const batch = await client.messages.batches.retrieve(batchId);
    if (batch.processing_status === "ended") return batch;
    console.log(`  ${batch.processing_status}: ${batch.request_counts.processing} processing`);
    await new Promise((r) => setTimeout(r, 30_000));
  }
}

async function collect(batchId: string) {
  await waitFor(batchId);
  const byTense = new Map<TenseId, BankItem[]>();
  let failed = 0;
  for await (const entry of await client.messages.batches.results(batchId)) {
    const [tenseId, level] = entry.custom_id.split("__") as [TenseId, (typeof LEVELS)[number]];
    if (entry.result.type !== "succeeded") {
      failed++;
      console.error(`${entry.custom_id}: ${entry.result.type}`);
      continue;
    }
    const text = entry.result.message.content.find((b) => b.type === "text");
    const parsed = text ? ItemsSchema.safeParse(JSON.parse(text.text)) : null;
    if (!parsed?.success) {
      failed++;
      console.error(`${entry.custom_id}: unparseable output`);
      continue;
    }
    const list = byTense.get(tenseId) ?? [];
    list.push(...parsed.data.items.map((i) => ({ ...i, tenseId, level })));
    byTense.set(tenseId, list);
  }
  await fs.mkdir(OUT, { recursive: true });
  for (const [tenseId, items] of byTense) {
    const clean = BankFileSchema.parse(cleanBankItems(items));
    await fs.writeFile(path.join(OUT, `${tenseId}.json`), JSON.stringify(clean, null, 2) + "\n", "utf-8");
    console.log(`${tenseId}: ${clean.length} items`);
  }
  if (failed) console.error(`${failed} request(s) failed; rerun for missing tenses`);
}

async function main() {
  const [cmd, id] = process.argv.slice(2);
  if (cmd === "submit") await submit();
  else if (cmd === "collect" && id) await collect(id);
  else await collect(await submit());
}

if (process.argv[1]?.endsWith("generate-bank.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

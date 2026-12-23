/**
 * Adds sentences to the exercise bank with the Message Batches API (50% cheaper, async). PAID.
 *
 *   npm run bank:generate -- plan                      # free: what would be sent and the most it can cost
 *   npm run bank:generate -- run --round 3            # generate, check, review, add to the bank files
 *   ... --only past_perfect,future_perfect            # some tenses only
 *
 * Two passes: one writes the sentences, the other judges them, and only what passes both the judge and the free
 * audit is added. Every round asks for new sentences on other topics. Existing sentences are never changed. Everything paid for is kept in .data/bank, so a run that
 * was interrupted goes on from there, and the total never goes over BANK_BUDGET_USD (10 by default).
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { estimateCostUsd, toTokenUsage } from "../src/lib/ai/pricing";
import { BankFileSchema, BankItemSchema, cleanBankItems, LEVELS, mergeBankItems, type BankItem } from "../src/modules/translation-tenses/bank";
import { auditBank } from "../src/modules/translation-tenses/bank-audit";
import { getTense, TENSE_IDS, type TenseId } from "../src/modules/tenses/tenses";
import { Budget } from "./lib-budget";

type Level = (typeof LEVELS)[number];
type Params = Anthropic.MessageCreateParamsNonStreaming;
interface Request {
  custom_id: string;
  params: Params;
}

const BANK = path.join("src", "content", "bank");
const OUT = path.join(BANK, "generated");
const WORK = path.join(".data", "bank");
const model = process.env.ANTHROPIC_CONTENT_MODEL ?? "claude-opus-5-5";
const PER_REQUEST = 15;
const MAX_TOKENS = { generate: 12000, review: 10000 };
const BATCH_DISCOUNT = 0.5;
const budget = new Budget(path.join(WORK, "ledger.json"), Number(process.env.BANK_BUDGET_USD ?? 10));
const client = new Anthropic();

/** Levels at which each tense is usually taught. */
const LEVELS_BY_TENSE: Record<TenseId, Level[]> = {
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

/** Every request gets its own topics, so that parallel requests do not write the same sentences. */
const TOPICS = [
  "home and repairs", "cooking and food", "shopping and money", "family", "friends and parties", "pets and animals", "weather and nature", "health and doctors",
  "sport and fitness", "school and exams", "university", "office work", "job search", "business and customers", "computers and phones", "internet and social media",
  "city transport", "driving and cars", "flights and airports", "hotels and holidays", "music and concerts", "films and series", "books and writing", "art and photography",
  "garden and village", "neighbours and flats", "clothes", "news and events", "science and space", "history and museums", "hobbies and crafts", "restaurants and cafes",
];
const TOPICS_PER_REQUEST = 5;

const ItemsSchema = z.object({
  items: z.array(
    z.object({
      ru: z.string().describe("Sentence in Russian only"),
      uk: z.string().describe("The same sentence in Ukrainian only"),
      accepted: z.array(z.string()).describe("2-5 correct English translations, all in the target tense"),
    }),
  ),
});

const GENERATE = `You create translation exercises for people learning English tenses. A learner sees the sentence either in Russian or in Ukrainian, never both, and translates it into English.
Rules for every item:
- "ru" is pure standard Russian and "uk" is pure standard Ukrainian. Never put a word, spelling or phrase of one language into the other. "uk" must read as if written by a native speaker, not translated word by word from Russian: no calques or Russianisms (not "приймати участь" but "брати участь", not "на протязі дня" but "протягом дня", not "самий кращий" but "найкращий"), Ukrainian forms of names and cities (Олена, Микола, Київ, Харків, Одеса).
- Both sentences mean exactly the same and require the same English tense.
- The sentence must clearly require the target tense: include context or time markers that rule out other tenses. Avoid sentences where several tenses are equally natural.
- "accepted" lists 2-5 different correct, natural English translations, all in the target tense (contractions, synonyms, word order variants). The first one is the most typical. No notes, brackets or alternatives with a slash inside a translation. Every translation covers the whole source: if it has two sentences, translate both.
- Varied vocabulary and subjects (I, you, he, she, we, they, names). No repeated sentence patterns. About a fifth of the items are questions and a fifth are negative.
- Length matches the level: A1-A2 short and simple, B1-B2 one clause plus context, C1 may have two clauses.
- No Latin letters in "ru" and "uk": write brand names in Cyrillic or leave them out.
- Only sentences that a person would really say. No contrived negatives such as "will not have been working for even a week".
- A point in time with a duration ("by July he will have been working for ten years") is in Ukrainian "у липні", "наступної весни", "на кінець року" or "на момент відкриття", never "до липня", which means "until July".
- Not "going to", and not "was in a coat" for "was wearing a coat".
- Never use the em dash or en dash characters.`;

const ReviewSchema = z.object({
  verdicts: z.array(
    z.object({
      n: z.number().describe("Number of the item"),
      russian_ok: z.boolean().describe("The Russian sentence is natural, correct and purely Russian"),
      ukrainian_ok: z.boolean().describe("The Ukrainian sentence is natural, correct and purely Ukrainian"),
      same_meaning: z.boolean().describe("Both sentences and every English translation mean the same"),
      only_target_tense: z.boolean().describe("From either sentence alone, a good translator would have to use the target tense"),
      english_ok: z.boolean().describe("Every English translation is correct, natural and in the target tense"),
      problem: z.string().describe("If anything is false: the reason in a few words. Otherwise empty"),
    }),
  ),
});

const REVIEW = `You are a strict editor of translation exercises for people learning English tenses. You are a native speaker of both Russian and Ukrainian and an English teacher. Judge every item. A learner sees only one of the two source sentences and must be able to tell that the target tense is needed.
- ukrainian_ok is false for Russianisms, calques from Russian, a Russian word or spelling, wrong government or case, or a sentence that a native speaker would not say. russian_ok is false for the same faults the other way round.
- only_target_tense is false when another tense is an equally natural translation, because a learner's right answer would then be marked wrong. A tense that is possible but clearly less natural is fine.
- Do not reject for style when the sentence is correct and natural.
Return one verdict for every item, with its number.`;

const readBank = (file: string) => BankFileSchema.parse(JSON.parse(fs.readFileSync(file, "utf8")));
const bankFile = (tenseId: TenseId) => path.join(OUT, `${tenseId}.json`);
const wholeBank = () => [path.join(BANK, "demo.json"), ...TENSE_IDS.map(bankFile).filter((f) => fs.existsSync(f))].flatMap(readBank);

function params(kind: keyof typeof MAX_TOKENS, system: string, schema: z.ZodType, content: string): Params {
  const format = zodOutputFormat(schema);
  return {
    model,
    max_tokens: MAX_TOKENS[kind],
    output_config: { effort: "medium", format: { type: format.type, schema: format.schema } },
    system,
    messages: [{ role: "user", content }],
  };
}

function generateRequests(only: readonly TenseId[], round: number): Request[] {
  const bank = wholeBank();
  let place = 0;
  return TENSE_IDS.flatMap((tenseId) =>
    LEVELS_BY_TENSE[tenseId].map((level) => {
      const start = (2 * place++ + round) * TOPICS_PER_REQUEST;
      const topics = Array.from({ length: TOPICS_PER_REQUEST }, (_, i) => TOPICS[(start + i) % TOPICS.length]);
      const known = bank.filter((i) => i.tenseId === tenseId && i.level === level).map((i) => `- ${i.ru}`);
      return {
        tenseId,
        custom_id: `${tenseId}__${level}__${round}`,
        params: params(
          "generate",
          GENERATE,
          ItemsSchema,
          `Target tense: ${getTense(tenseId).name}. Level: ${level}. Topics: ${topics.join(", ")}. Create ${PER_REQUEST} items.\n\nThese sentences already exist. Do not repeat them or their close variants:\n${known.join("\n")}`,
        ),
      };
    }),
  )
    .filter((r) => only.includes(r.tenseId))
    .map(({ custom_id, params }) => ({ custom_id, params }));
}

/** The most a request can cost: every output token used, and two bytes for a token of input, which is more than it takes. */
function worstUsd(r: Request): number {
  const inputTokens = Math.ceil(Buffer.byteLength(JSON.stringify(r.params)) / 2);
  return BATCH_DISCOUNT * estimateCostUsd(model, { inputTokens, outputTokens: r.params.max_tokens, cacheReadTokens: 0, cacheWriteTokens: 0 });
}

const resultFile = (id: string) => path.join(WORK, "results", `${id}.json`);

async function collect(batchId: string) {
  for (;;) {
    const batch = await client.messages.batches.retrieve(batchId);
    if (batch.processing_status === "ended") break;
    await new Promise((r) => setTimeout(r, 20_000));
  }
  let usd = 0;
  fs.mkdirSync(path.join(WORK, "results"), { recursive: true });
  for await (const { custom_id, result } of await client.messages.batches.results(batchId)) {
    if (result.type !== "succeeded") {
      console.error(`${custom_id}: ${result.type}${result.type === "errored" ? ` ${result.error.error.message}` : ""}`);
      continue;
    }
    const { message } = result;
    const cost = BATCH_DISCOUNT * estimateCostUsd(model, toTokenUsage(message.usage));
    usd += cost;
    const text = message.content.find((b) => b.type === "text")?.text;
    console.log(`  ${custom_id}: ${message.usage.output_tokens} tokens, $${cost.toFixed(3)}, ${message.stop_reason}`);
    if (message.stop_reason === "end_turn" && text) fs.writeFileSync(resultFile(custom_id), text);
  }
  budget.settle(batchId, usd);
  console.log(`Batch ${batchId}: $${usd.toFixed(2)}. Total so far: $${budget.committed.toFixed(2)} of $${budget.limitUsd}`);
}

/** Sends what has no result yet, in as many batches as the limit needs. */
async function runPaid(kind: keyof typeof MAX_TOKENS, requests: Request[]) {
  // A batch sent by an interrupted run is waited for, not sent again.
  for (const e of budget.entries.filter((e) => e.usd === undefined)) await collect(e.id);
  let open = requests.filter((r) => !fs.existsSync(resultFile(r.custom_id)));
  while (open.length) {
    const costs = open.map(worstUsd);
    const fit = budget.fitting(costs);
    if (!fit) {
      console.error(`Stopped by the limit: ${open.length} ${kind} request(s) not sent, $${budget.left.toFixed(2)} left`);
      return;
    }
    const now = open.slice(0, fit);
    // No automatic retries here: a retry after a lost reply could pay for the same batch twice.
    const batch = await client.messages.batches.create({ requests: now }, { maxRetries: 0 });
    budget.add({ id: batch.id, kind, worstUsd: costs.slice(0, fit).reduce((a, b) => a + b, 0) });
    console.log(`Sent ${now.length} ${kind} request(s) as ${batch.id}`);
    await collect(batch.id);
    open = open.slice(fit);
  }
}

function readResult<T>(id: string, schema: z.ZodType<T>): T | null {
  if (!fs.existsSync(resultFile(id))) return null;
  try {
    return schema.parse(JSON.parse(fs.readFileSync(resultFile(id), "utf8")));
  } catch {
    console.error(`${id}: unreadable result, skipped`);
    return null;
  }
}

/** Written sentences without the ones the free checks reject. The order is stable: the reviewer refers to it. */
function candidates(id: string): BankItem[] {
  const [tenseId, level] = id.split("__") as [TenseId, Level];
  const items = (readResult(id, ItemsSchema)?.items ?? []).map((i) => ({ ...i, tenseId, level }));
  return cleanBankItems(items.filter((i) => BankItemSchema.safeParse(i).success)).filter((i) => {
    const issues = auditBank([i]);
    for (const x of issues) console.log(`  audit ${id}: ${x.problem}: ${x.detail}`);
    return !issues.length;
  });
}

async function run(only: readonly TenseId[], round: number) {
  const requests = generateRequests(only, round);
  await runPaid("generate", requests);
  const written = requests.map((r) => ({ id: r.custom_id, items: candidates(r.custom_id) })).filter((w) => w.items.length);
  await runPaid(
    "review",
    written.map(({ id, items }) => ({
      custom_id: `${id}__review`,
      params: params(
        "review",
        REVIEW,
        ReviewSchema,
        `Target tense: ${getTense(items[0]!.tenseId).name}.\n\n${items.map((i, n) => `${n + 1}.\nRussian: ${i.ru}\nUkrainian: ${i.uk}\nEnglish: ${i.accepted.join(" | ")}`).join("\n\n")}`,
      ),
    })),
  );

  const passed: BankItem[] = [];
  const rejected: string[] = [];
  for (const { id, items } of written) {
    const verdicts = new Map(readResult(`${id}__review`, ReviewSchema)?.verdicts.map((v) => [v.n, v]));
    items.forEach((item, i) => {
      const v = verdicts.get(i + 1);
      // No verdict is not a pass.
      if (v && v.russian_ok && v.ukrainian_ok && v.same_meaning && v.only_target_tense && v.english_ok) passed.push(item);
      else rejected.push(`${item.tenseId} ${item.level} | ${item.ru} | ${item.uk} | ${item.accepted[0]} | ${v?.problem ?? "no verdict"}`);
    });
  }
  const rejectedFile = path.join(WORK, `rejected-${round}.txt`);
  fs.writeFileSync(rejectedFile, rejected.join("\n") + "\n");

  // The same sentence for two tenses would mark a right answer as wrong: the later one is left out.
  const sources = new Map(wholeBank().flatMap((i) => [i.ru, i.uk].map((s) => [s.trim().toLowerCase(), i.tenseId] as const)));
  let added = 0;
  for (const tenseId of only) {
    const fresh = passed.filter((i) => i.tenseId === tenseId && [i.ru, i.uk].every((s) => (sources.get(s.trim().toLowerCase()) ?? tenseId) === tenseId));
    for (const i of fresh) for (const s of [i.ru, i.uk]) sources.set(s.trim().toLowerCase(), tenseId);
    const before = fs.existsSync(bankFile(tenseId)) ? readBank(bankFile(tenseId)) : [];
    const after = mergeBankItems(before, fresh);
    if (after.length > before.length) fs.writeFileSync(bankFile(tenseId), JSON.stringify(after, null, 2) + "\n");
    added += after.length - before.length;
    console.log(`${tenseId}: ${before.length} -> ${after.length}`);
  }
  console.log(`Added ${added}, rejected by the reviewer ${rejected.length} (see ${rejectedFile}). Spent $${budget.committed.toFixed(2)} of $${budget.limitUsd}`);
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  const { values } = parseArgs({ args, options: { round: { type: "string" }, only: { type: "string" } } });
  const only = values.only ? TENSE_IDS.filter((id) => values.only!.split(",").includes(id)) : TENSE_IDS;
  const round = Number(values.round);
  // A finished round is not run again by default: it would bring back sentences removed by hand.
  if (!["plan", "run"].includes(cmd ?? "") || !only.length || !values.round || !Number.isInteger(round)) {
    return console.log("Usage: npm run bank:generate -- plan|run --round <next number> [--only tense,tense]");
  }
  if (cmd === "run") return run(only, round);
  const open = generateRequests(only, round).filter((r) => !fs.existsSync(resultFile(r.custom_id)));
  const worst = open.map(worstUsd).reduce((a, b) => a + b, 0);
  console.log(`${model}: ${open.length} requests, ${open.length * PER_REQUEST} sentences, at most $${worst.toFixed(2)} for writing. Spent $${budget.committed.toFixed(2)} of $${budget.limitUsd}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

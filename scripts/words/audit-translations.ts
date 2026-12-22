/**
 * Reviews every word's Russian and Ukrainian translation (word and example sentence) with the content
 * model through the Message Batches API, and fixes what is wrong in the database. Missing translations
 * are filled in. A report of every change is written next to the batch file in .data/translation-audit/.
 *
 *   npm run words:audit                         # submit, wait, collect and apply
 *   npm run words:audit -- submit               # only submit (prints batch id)
 *   npm run words:audit -- collect <id>         # collect a finished batch and apply
 *   npm run words:audit -- collect <id> --dry-run
 *   npm run words:audit -- try former,get,diamond   # review a few words now, print the verdicts, change nothing
 */
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { asc, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { createDb } from "../../src/lib/db/client";
import { word, wordTranslation } from "../../src/lib/db/schema";
import { cleanTranslations, isExampleInLanguage, MAX_TRANSLATIONS } from "../../src/modules/words/translator";
import type { Locale } from "../../src/i18n/locales";

const DIR = path.join(process.cwd(), ".data/translation-audit");
const model = process.env.ANTHROPIC_CONTENT_MODEL ?? "claude-opus-5-5";
const PER_REQUEST = 40;
const LOCALES: Locale[] = ["ru", "uk"];
const client = new Anthropic();
const db = await createDb(process.env.DATABASE_URL ?? "pglite://./.data/pglite");

const Entry = z.object({ ok: z.boolean(), translations: z.array(z.string()), example_translation: z.string() });
const OutputSchema = z.object({ items: z.array(z.object({ id: z.string(), ru: Entry, uk: Entry })) });

const SYSTEM = `You are a strict reviewer of a flashcard app for native speakers of Russian and Ukrainian who learn English.

Each item has an English word, its part of speech, an English example sentence (it fixes the sense) and the current
Russian ("ru") and Ukrainian ("uk") data: "translations" (1 to ${MAX_TRANSLATIONS} equivalents of the word) and
"example_translation" (a translation of the example sentence). Data may be missing.

For each language decide whether the data is correct. It is WRONG when any of these is true:
- the translations do not fit the sense of the word in the example and its part of speech
  (e.g. "get" in "I get up at seven" is not "получать"; a phrasal or set use must get the matching equivalent);
- the example translation does not translate THIS English sentence: different people, objects, places, tense or meaning,
  or parts are missing or added;
- the text is not in the right language: Ukrainian must be natural literary Ukrainian (no Russian words or spelling,
  no surzhyk), Russian must be Russian; any Latin letters inside words; garbled words;
- translations are not in dictionary form (nouns nominative singular, verbs infinitive, adjectives masculine
  nominative singular), unless the natural equivalent for this use is a different form;
- clear grammar or spelling errors.
Do not mark data wrong for a matter of taste: a correct, natural translation stays as it is.

Output for each language:
- correct: {"ok": true, "translations": [], "example_translation": ""};
- wrong or missing: {"ok": false, ...} with the complete corrected data: 1 to ${MAX_TRANSLATIONS} translations, most
  common first, lowercase, one variant per string, no notes or brackets; and a natural, faithful translation of the
  whole example sentence. Keep the parts that were already right.

Never use the em dash or en dash characters. Return exactly one result per item with the same "id".`;

type Row = { id: string; lemma: string; pos: string; example: string };
type Current = Map<string, Map<Locale, { translations: string[]; exampleTranslation: string }>>;

async function loadAll(): Promise<{ rows: Row[]; current: Current }> {
  const rows = await db
    .select({ id: word.id, lemma: word.lemma, pos: word.pos, example: word.example })
    .from(word)
    .where(ne(word.example, ""))
    .orderBy(asc(word.level), asc(word.rank));
  const current: Current = new Map();
  for (const t of await db.select().from(wordTranslation)) {
    if (!current.has(t.wordId)) current.set(t.wordId, new Map());
    current.get(t.wordId)!.set(t.locale as Locale, { translations: t.translations, exampleTranslation: t.exampleTranslation });
  }
  return { rows, current };
}

function itemLine(n: number, r: Row, current: Current): string {
  const data = (l: Locale) => {
    const c = current.get(r.id)?.get(l);
    return c ? { translations: c.translations, example_translation: c.exampleTranslation } : "missing";
  };
  return JSON.stringify({ id: String(n + 1), word: r.lemma, part_of_speech: r.pos, example: r.example, ru: data("ru"), uk: data("uk") });
}

async function submit(): Promise<string | null> {
  const { rows, current } = await loadAll();
  const format = zodOutputFormat(OutputSchema);
  const chunks: string[][] = [];
  const requests = [];
  for (let c = 0; c * PER_REQUEST < rows.length; c++) {
    const chunk = rows.slice(c * PER_REQUEST, (c + 1) * PER_REQUEST);
    chunks.push(chunk.map((r) => r.id));
    requests.push({
      custom_id: `audit__${c}`,
      params: {
        model,
        max_tokens: 16000,
        output_config: { effort: "medium" as const, format: { type: format.type, schema: format.schema } },
        system: SYSTEM,
        messages: [{ role: "user" as const, content: chunk.map((r, n) => itemLine(n, r, current)).join("\n") }],
      },
    });
  }
  if (!requests.length) return null;
  const batch = await client.messages.batches.create({ requests });
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, `${batch.id}.json`), JSON.stringify({ model, chunks }), "utf-8");
  console.log(`Submitted batch ${batch.id}: ${requests.length} requests, ${rows.length} words (model ${model})`);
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

async function collect(batchId: string, dryRun: boolean) {
  await waitFor(batchId);
  const { chunks, model: usedModel } = JSON.parse(await fs.readFile(path.join(DIR, `${batchId}.json`), "utf-8")) as {
    chunks: string[][];
    model: string;
  };
  const { rows, current } = await loadAll();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const changes: Array<{ word: string; pos: string; example: string; locale: Locale; before: unknown; after: unknown }> = [];
  const rejected: string[] = [];
  const failedChunks: string[] = [];
  let reviewed = 0;
  let input = 0;
  let output = 0;
  for await (const entry of await client.messages.batches.results(batchId)) {
    const index = Number(entry.custom_id.split("__")[1]);
    if (entry.result.type !== "succeeded" || entry.result.message.stop_reason !== "end_turn") {
      failedChunks.push(entry.custom_id);
      continue;
    }
    input += entry.result.message.usage.input_tokens;
    output += entry.result.message.usage.output_tokens;
    const text = entry.result.message.content.find((b) => b.type === "text");
    const parsed = text ? OutputSchema.safeParse(JSON.parse(text.text)) : null;
    if (!parsed?.success) {
      failedChunks.push(entry.custom_id);
      continue;
    }
    for (const r of parsed.data.items) {
      const w = byId.get(chunks[index]?.[Number(r.id) - 1] ?? "");
      if (!w) continue;
      reviewed++;
      for (const locale of LOCALES) {
        const e = r[locale];
        if (e.ok && current.get(w.id)?.has(locale)) continue;
        const translations = cleanTranslations(e.translations, locale);
        const exampleTranslation = e.example_translation.trim().replace(/[\u2013\u2014]/g, ",");
        if (!translations.length || !isExampleInLanguage(exampleTranslation, locale, w.example)) {
          rejected.push(`${locale}:${w.lemma}`);
          continue;
        }
        const before = current.get(w.id)?.get(locale);
        // "Wrong" with the same data back is not a fix.
        if (before && before.exampleTranslation === exampleTranslation && before.translations.join("|") === translations.join("|")) continue;
        changes.push({ word: w.lemma, pos: w.pos, example: w.example, locale, before: current.get(w.id)?.get(locale) ?? null, after: { translations, exampleTranslation } });
        if (!dryRun) {
          await db
            .insert(wordTranslation)
            .values({ wordId: w.id, locale, translations, exampleTranslation, model: usedModel })
            .onConflictDoUpdate({
              target: [wordTranslation.wordId, wordTranslation.locale],
              set: { translations, exampleTranslation, model: usedModel, createdAt: sql`now()` },
            });
        }
      }
    }
  }
  await fs.writeFile(
    path.join(DIR, `${batchId}-report.json`),
    JSON.stringify({ reviewed, changes, rejected, failedChunks }, null, 2) + "\n",
    "utf-8",
  );
  const perLocale = (l: Locale) => changes.filter((c) => c.locale === l).length;
  console.log(
    `${dryRun ? "[dry run] " : ""}Reviewed ${reviewed} words. Fixed ru: ${perLocale("ru")}, uk: ${perLocale("uk")}. ` +
      `Rejected fixes: ${rejected.length}. Failed requests: ${failedChunks.length}. Tokens in/out: ${input}/${output}`,
  );
  console.log(`Report: ${path.join(DIR, `${batchId}-report.json`)}`);
}

/** Reviews a few words synchronously and prints what would change: for checking the prompt. */
async function tryWords(lemmas: string[]) {
  const { rows, current } = await loadAll();
  const picked = rows.filter((r) => lemmas.includes(r.lemma));
  const response = await client.messages.parse({
    model,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(OutputSchema) },
    system: SYSTEM,
    messages: [{ role: "user", content: picked.map((r, n) => itemLine(n, r, current)).join("\n") }],
  });
  for (const r of response.parsed_output?.items ?? []) {
    const w = picked[Number(r.id) - 1]!;
    for (const locale of LOCALES) {
      const e = r[locale];
      const c = current.get(w.id)?.get(locale);
      console.log(`${e.ok ? "ok   " : "FIX  "} ${locale} ${w.lemma} | ${w.example}`);
      if (!e.ok) console.log(`      was: ${c?.translations.join(", ")} | ${c?.exampleTranslation}\n      now: ${e.translations.join(", ")} | ${e.example_translation}`);
    }
  }
  console.log(`tokens in/out: ${response.usage.input_tokens}/${response.usage.output_tokens}`);
}

const [cmd, id] = process.argv.slice(2);
const dryRun = process.argv.includes("--dry-run");
try {
  if (cmd === "try" && id) await tryWords(id.split(","));
  else if (cmd === "collect" && id) await collect(id, dryRun);
  else {
    const batchId = await submit();
    if (batchId && cmd !== "submit") await collect(batchId, dryRun);
  }
  process.exit(0);
} catch (err) {
  console.error(err);
  process.exit(1);
}

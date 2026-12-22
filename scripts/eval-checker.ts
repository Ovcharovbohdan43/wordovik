/**
 * Runs the real AI checker against labeled cases (tests/eval/checker-cases.json).
 * Costs real money (cents). Run after every prompt or model change:
 *   npm run eval:checker               # ru feedback
 *   npm run eval:checker -- uk
 */
import "dotenv/config";
import fs from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";
import { estimateCostUsd, ZERO_USAGE, type TokenUsage } from "../src/lib/ai/pricing";
import { isLocale } from "../src/i18n/locales";
import type { TenseId } from "../src/modules/tenses/tenses";
import { ClaudeAnswerChecker } from "../src/modules/translation-tenses/checker";
import type { CheckResult } from "../src/modules/translation-tenses/schema";

interface Case {
  id: string;
  tenseId: TenseId;
  source: string;
  accepted: string[];
  answer: string;
  expectCorrect: boolean;
  expectErrorType?: string[];
}

const MIN_ACCURACY = 0.95;

/** Feedback text must be in the learner's language (English quotes inside are fine). */
function languageOk(locale: "ru" | "uk", r: CheckResult): boolean {
  const texts = [r.summary, ...r.errors.map((e) => e.explanation)].filter(Boolean);
  return texts.every((t) => {
    const cyr = (t.match(/[\u0400-\u04FF]/g) ?? []).length;
    const lat = (t.match(/[A-Za-z]/g) ?? []).length;
    if (cyr < lat * 0.5) return false;
    return locale === "uk" ? !/[ыэъё]/i.test(t) : !/[іїєґ]/i.test(t);
  });
}

async function main() {
  const arg = process.argv[2];
  const locale = isLocale(arg) ? arg : "ru";
  const model = process.env.ANTHROPIC_CHECK_MODEL ?? "claude-haiku-5-5";
  const checker = new ClaudeAnswerChecker(new Anthropic(), model);
  const cases: Case[] = JSON.parse(await fs.readFile("tests/eval/checker-cases.json", "utf-8"));

  const total: TokenUsage = { ...ZERO_USAGE };
  const rows: Array<{ c: Case; r: CheckResult; verdictOk: boolean; typeOk: boolean; langOk: boolean }> = [];
  const queue = [...cases];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        const { result, usage } = await checker.check({
          feedbackLocale: locale,
          targetTense: c.tenseId,
          sourceText: c.source,
          acceptedAnswers: c.accepted,
          answer: c.answer,
        });
        for (const k of Object.keys(total) as (keyof TokenUsage)[]) total[k] += usage[k];
        const verdictOk = result.is_correct === c.expectCorrect;
        const typeOk = !c.expectErrorType || result.errors.some((e) => c.expectErrorType!.includes(e.type));
        rows.push({ c, r: result, verdictOk, typeOk, langOk: languageOk(locale, result) });
      }
    }),
  );

  rows.sort((a, b) => a.c.id.localeCompare(b.c.id));
  for (const { c, r, verdictOk, typeOk, langOk } of rows) {
    const mark = verdictOk && typeOk && langOk ? "PASS" : "FAIL";
    console.log(`${mark} ${c.id}: correct=${r.is_correct} errors=[${r.errors.map((e) => e.type).join(",")}]`);
    if (mark === "FAIL") {
      console.log(`     answer: ${c.answer}${langOk ? "" : "  [wrong feedback language]"}\n     summary: ${r.summary}`);
      for (const e of r.errors) console.log(`     - ${e.explanation}`);
    }
  }
  const accuracy = rows.filter((x) => x.verdictOk).length / rows.length;
  const typeAccuracy = rows.filter((x) => x.typeOk).length / rows.length;
  const langAccuracy = rows.filter((x) => x.langOk).length / rows.length;
  const falseErrors = rows.filter((x) => x.c.expectCorrect && !x.r.is_correct).length;
  const cost = estimateCostUsd(model, total);
  console.log(`\nModel ${model}, feedback ${locale}, ${rows.length} cases`);
  console.log(`Verdict accuracy ${(accuracy * 100).toFixed(1)}%, error type match ${(typeAccuracy * 100).toFixed(1)}%`);
  console.log(`Feedback in the right language: ${(langAccuracy * 100).toFixed(1)}%`);
  console.log(`Correct answers wrongly rejected: ${falseErrors}`);
  console.log(`Tokens in ${total.inputTokens}, cache read ${total.cacheReadTokens}, cache write ${total.cacheWriteTokens}, out ${total.outputTokens}`);
  console.log(`Cost $${cost.toFixed(4)} total, $${(cost / rows.length).toFixed(5)} per check`);
  if (accuracy < MIN_ACCURACY || langAccuracy < MIN_ACCURACY) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

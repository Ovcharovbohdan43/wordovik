import { TENSE_IDS, type TenseId } from "@/modules/tenses/tenses";
import type { BankItem } from "./bank";
import { normalizeAnswer } from "./normalize";

const GAP = "(?: [a-z'-]+){0,4}?"; // subject in questions, adverbs, not
const BE_NOW = "(?:am|is|are|isn't|aren't|[a-z]+'(?:m|s|re))";
const HAVE = "(?:have|has|haven't|hasn't|[a-z]+'(?:ve|s))";
const HAD = "(?:had|hadn't|[a-z]+'d)";
const WILL = "(?:will|won't|[a-z]+'ll)";
const ING = "[a-z]{2,}ing";
const re = (s: string) => new RegExp(`(?:^| )${s}(?: |$)`);

/** Shape of the verb phrase each tense must contain. Simple tenses are checked by exclusion below. */
const FORM: Partial<Record<TenseId, RegExp>> = {
  present_continuous: re(`${BE_NOW}${GAP} ${ING}`),
  present_perfect: re(`${HAVE}${GAP} [a-z]+`),
  present_perfect_continuous: re(`${HAVE}${GAP} been ${ING}`),
  past_continuous: re(`(?:was|were|wasn't|weren't)${GAP} ${ING}`),
  past_perfect: re(`${HAD}${GAP} [a-z]+`),
  past_perfect_continuous: re(`${HAD}${GAP} been(?: [a-z]+)? ${ING}|(?:^| )${HAD}${GAP} been going`),
  future_simple: re(`${WILL}${GAP} [a-z]+`),
  future_continuous: re(`${WILL}${GAP} be ${ING}`),
  future_perfect: re(`${WILL}${GAP} have${GAP} [a-z]+`),
  future_perfect_continuous: re(`${WILL}${GAP} have been ${ING}`),
};

/** Forms that must not be in an answer of the tense: they belong to a more specific one. */
const FOREIGN: Partial<Record<TenseId, RegExp>> = {
  present_perfect: re(`${HAVE}${GAP} been ${ING}`),
  past_perfect: re(`${HAD}${GAP} been ${ING}`),
  future_perfect: re(`have been ${ING}`),
  present_simple: re(`(?:will|won't|did|didn't|was|were|had|can|could|would)`),
  past_simple: re(`(?:will|won't|(?<!did not |didn't |did (?:i|you|he|she|it|we|they) )have|has|haven't|hasn't|had been)`),
};

const plain = (s: string) => s.toLowerCase().replace(/[\u2019]/g, "'").replace(/[^a-z0-9' -]+/g, " ").replace(/\s+/g, " ").trim();

export interface BankIssue {
  tenseId: TenseId;
  source: string;
  problem: "wrong_tense_form" | "leftover_text" | "foreign_letters" | "duplicate_source" | "duplicate_answer" | "untranslated";
  detail: string;
}

/** Free, offline check of the exercise bank. It finds mechanical defects; meaning still needs a reader. */
export function auditBank(items: readonly BankItem[]): BankIssue[] {
  const issues: BankIssue[] = [];
  const sources = new Map<string, string>();
  for (const item of items) {
    const add = (problem: BankIssue["problem"], detail: string) => issues.push({ tenseId: item.tenseId, source: item.ru, problem, detail });

    if (/[a-z]{3,}/i.test(item.ru + item.uk) || /[іїєґ]/i.test(item.ru) || /[ыэъё]/i.test(item.uk)) add("untranslated", `${item.ru} | ${item.uk}`);
    // Within one tense a repeat is merged on import (same id).
    // The same sentence for two tenses would mark a right answer as wrong.
    for (const [locale, text] of [["ru", item.ru], ["uk", item.uk]] as const) {
      const key = `${locale}|${text.trim().toLowerCase()}`;
      if (sources.has(key) && sources.get(key) !== item.tenseId) add("duplicate_source", `${text} (also in ${sources.get(key)})`);
      sources.set(key, item.tenseId);
    }

    const seen = new Set<string>();
    for (const answer of item.accepted) {
      if (/\.\.|\u2026|[()[\]{}/*_]|\bor something else\b/i.test(answer)) add("leftover_text", answer);
      if (/[^\p{Script=Latin}\p{N}\p{P}\p{S}\s]/u.test(answer)) add("foreign_letters", answer);
      const normalized = normalizeAnswer(answer);
      if (seen.has(normalized)) add("duplicate_answer", answer);
      seen.add(normalized);
      const text = plain(answer);
      if ((FORM[item.tenseId] && !FORM[item.tenseId]!.test(text)) || FOREIGN[item.tenseId]?.test(text)) add("wrong_tense_form", answer);
    }
  }
  return issues;
}

export function bankCounts(items: readonly BankItem[]): Record<TenseId, number> {
  const counts = Object.fromEntries(TENSE_IDS.map((id) => [id, 0])) as Record<TenseId, number>;
  for (const item of items) counts[item.tenseId]++;
  return counts;
}

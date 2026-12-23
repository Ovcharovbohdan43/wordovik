"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getTense, type TenseId } from "@/modules/tenses/tenses";
import { normalizeAnswer } from "../normalize";

const FORMULA: Record<TenseId, string> = {
  present_simple: "V / V-s, do / does (not) + V",
  present_continuous: "am / is / are + V-ing",
  present_perfect: "have / has + V3",
  present_perfect_continuous: "have / has been + V-ing",
  past_simple: "V2 / V-ed, did (not) + V",
  past_continuous: "was / were + V-ing",
  past_perfect: "had + V3",
  past_perfect_continuous: "had been + V-ing",
  future_simple: "will + V",
  future_continuous: "will be + V-ing",
  future_perfect: "will have + V3",
  future_perfect_continuous: "will have been + V-ing",
};
const MAX_OTHERS = 2;

/** Why this tense, and how else the sentence may be said: something to learn from a right answer too. */
export function AboutAnswer({ tenseId, answer, accepted }: { tenseId: TenseId; answer: string; accepted: readonly string[] }) {
  const t = useTranslations("train.about");
  const others = accepted.filter((a) => normalizeAnswer(a) !== normalizeAnswer(answer)).slice(0, MAX_OTHERS);
  return (
    <div data-testid="about-answer" className="mt-4 grid gap-3 border-t border-foreground/10 pt-4 text-sm">
      <p>
        <Link href={`/reference/${tenseId}`} target="_blank" lang="en" className="font-bold underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground">
          {getTense(tenseId).name}
        </Link>
        <span lang="en" className="ml-2 text-muted-foreground">{FORMULA[tenseId]}</span>
        <span className="mt-1 block">{t(`why.${tenseId}`)}</span>
      </p>
      {others.length > 0 && (
        <div>
          <p className="text-muted-foreground">{t("others")}</p>
          <ul lang="en" className="mt-1 grid gap-1 font-medium">
            {others.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

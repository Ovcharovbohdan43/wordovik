"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getTense, type TenseId, type TenseMeta } from "@/modules/tenses/tenses";

/** First step of the mixed mode: name the tense, see whether it is right, then translate. */
export function TenseQuiz({
  options,
  target,
  guess,
  score,
  onPick,
}: {
  options: TenseMeta[];
  target: TenseId;
  guess: TenseId | null;
  score: { right: number; total: number };
  onPick: (id: TenseId) => void;
}) {
  const t = useTranslations("train");
  if (!guess) {
    return (
      <div role="group" aria-label={t("whichTense")} data-testid="tense-quiz">
        <p className="mb-3 font-semibold">{t("whichTense")}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((o) => (
            <Button key={o.id} type="button" variant="outline" size="lg" className="h-12 rounded-2xl" lang="en" onClick={() => onPick(o.id)}>
              {o.name}
            </Button>
          ))}
        </div>
      </div>
    );
  }
  const right = guess === target;
  const Icon = right ? CircleCheck : CircleX;
  return (
    <div role="status" className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" data-testid="tense-verdict">
      <span className={`flex items-center gap-1.5 font-semibold ${right ? "text-success" : "text-destructive"}`}>
        <Icon className="size-4" aria-hidden="true" />
        {right ? t("guessRight", { tense: getTense(target).name }) : t("guessWrong", { tense: getTense(target).name, guess: getTense(guess).name })}
      </span>
      {!right && (
        <Link href={`/reference/${target}#usage`} target="_blank" className="font-semibold text-primary hover:underline">
          {t("guessRule")}
        </Link>
      )}
      <span className="text-muted-foreground">{t("guessScore", score)}</span>
    </div>
  );
}

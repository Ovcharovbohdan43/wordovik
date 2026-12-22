"use client";

import { motion } from "motion/react";
import { BookOpen, CircleCheck, CircleX } from "lucide-react";
import { useTranslations } from "next-intl";
import { SpeakButton } from "@/components/SpeakButton";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { CheckResult } from "../schema";

/** What was right or wrong. `hideAnswer`: the learner corrects the sentence first, the answer comes after. */
export function FeedbackCard({ feedback, answer, hideAnswer = false }: { feedback: CheckResult; answer: string; hideAnswer?: boolean }) {
  const t = useTranslations("train");
  const te = useTranslations("errorTypes");
  const ok = feedback.is_correct;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn("rounded-2xl border p-4 sm:p-5", ok ? "border-success/40 bg-success-soft/60" : "border-destructive/30 bg-destructive/5")}
      data-testid="feedback"
    >
      <h2 role="status" className={cn("flex items-center gap-2 text-lg font-bold", ok ? "text-success" : "text-destructive")}>
        {ok ? <CircleCheck className="size-6" aria-hidden="true" /> : <CircleX className="size-6" aria-hidden="true" />}
        {ok ? t("correct") : t("incorrect")}
      </h2>
      {ok && (
        <div className="mt-1 flex items-center gap-1">
          <p lang="en" className="font-semibold">{answer}</p>
          <SpeakButton text={answer} />
        </div>
      )}
      {feedback.summary && <p className="mt-2">{feedback.summary}</p>}
      {!ok && (
        <dl className="mt-3 grid gap-x-6 gap-y-1 rounded-2xl bg-card p-4 text-sm sm:grid-cols-[auto_1fr] sm:items-center sm:gap-y-2">
          <dt className="text-muted-foreground">{t("yourAnswer")}</dt>
          <dd lang="en" className="line-through decoration-destructive/60">
            {answer}
          </dd>
          {!hideAnswer && (
            <>
              <dt className="text-muted-foreground">{t("correctAnswer")}</dt>
              <dd className="flex items-center gap-1 font-semibold text-success" data-testid="right-answer">
                <span lang="en">{feedback.corrected_answer}</span>
                <SpeakButton text={feedback.corrected_answer} />
              </dd>
            </>
          )}
        </dl>
      )}
      {feedback.errors.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3">
          {feedback.errors.map((e, i) => (
            <li key={i} className="rounded-2xl bg-card p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="outline" className="border-warning/50">
                  {te(e.type)}
                </Badge>
                <s lang="en" className="text-muted-foreground">
                  {e.fragment}
                </s>
                <span aria-hidden="true" className="text-muted-foreground">
                  /
                </span>
                <span lang="en" className="font-semibold text-success">
                  {e.correct_form}
                </span>
              </div>
              <p className="mt-2 text-sm">{e.explanation}</p>
              {e.rule_tense && (
                <Link
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                  href={`/reference/${e.rule_tense}${e.rule_section ? `#${e.rule_section}` : ""}`}
                  target="_blank"
                >
                  <BookOpen className="size-4" aria-hidden="true" />
                  {t("openRule")}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </motion.div>
  );
}

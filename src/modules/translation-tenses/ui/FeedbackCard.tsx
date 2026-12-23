"use client";

import { motion } from "motion/react";
import { ArrowRight, Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { SpeakButton } from "@/components/SpeakButton";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { TenseId } from "@/modules/tenses/tenses";
import type { CheckResult } from "../schema";
import { AboutAnswer } from "./AboutAnswer";
import { hideWords, markWrong } from "./hide-answer";

/**
 * What was right or wrong. `hideAnswer`: the learner corrects the sentence first, the answer comes after.
 * `answerBelow`: the answer was asked for and stands in the field under the card, so it is not repeated here.
 */
export function FeedbackCard({
  feedback,
  answer,
  hideAnswer = false,
  answerBelow = false,
  gaveUp = false,
  about,
}: {
  feedback: CheckResult;
  answer: string;
  hideAnswer?: boolean;
  answerBelow?: boolean;
  /** The learner asked for the answer: nothing was wrong, there is just something to learn. */
  gaveUp?: boolean;
  about?: { tenseId: TenseId; accepted: readonly string[] };
}) {
  const t = useTranslations("train");
  const te = useTranslations("errorTypes");
  const ok = feedback.is_correct;
  const compact = hideAnswer || answerBelow;
  const right = [feedback.corrected_answer, ...feedback.errors.map((e) => e.correct_form)];
  const text = (s: string) => (hideAnswer ? hideWords(s, right) : s);
  // Another tense that fits as well was used: the rule of the target tense would not explain it.
  const explained = about && (gaveUp || (ok && (!feedback.used_tense || feedback.used_tense === about.tenseId)));
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn("rounded-2xl border p-4 sm:p-5", ok ? "border-success/40 bg-success-soft/60" : gaveUp ? "border-brand-blue/40 bg-brand-blue/10" : "border-destructive/30 bg-destructive/5")}
      data-testid="feedback"
    >
      <h2 role="status" className={cn("flex items-center gap-2 text-lg font-bold", ok ? "text-success" : !gaveUp && "text-destructive")}>
        {ok ? <Check className="size-6" aria-hidden="true" /> : !gaveUp && <X className="size-6" aria-hidden="true" />}
        {t(ok ? "correct" : gaveUp ? "gaveUpTitle" : "incorrect")}
      </h2>
      {ok && (
        <div className="mt-1 flex items-center gap-1">
          <p lang="en" className="font-semibold">{answer}</p>
          <SpeakButton text={answer} />
        </div>
      )}
      {feedback.summary && <p className="mt-2">{text(feedback.summary)}</p>}
      {gaveUp && (
        <p className="mt-2 flex items-center gap-1 text-lg font-semibold" data-testid="right-answer">
          <span lang="en">{feedback.corrected_answer}</span>
          <SpeakButton text={feedback.corrected_answer} />
        </p>
      )}
      {!ok && compact && (
        <p lang="en" className="mt-3 text-lg font-semibold" data-testid="marked-answer">
          {markWrong(answer, feedback.errors.map((e) => e.fragment)).map((p, i) =>
            p.wrong ? (
              <mark key={i} className="rounded-md bg-destructive/15 px-1 text-inherit underline decoration-destructive decoration-2 underline-offset-4">{p.text}</mark>
            ) : (
              <span key={i}>{p.text}</span>
            ),
          )}
        </p>
      )}
      {!ok && !gaveUp && !compact && (
        <dl className="mt-3 grid gap-x-6 gap-y-1 rounded-2xl bg-card p-4 text-sm sm:grid-cols-[auto_1fr] sm:items-center sm:gap-y-2">
          <dt className="text-muted-foreground">{t("yourAnswer")}</dt>
          <dd lang="en" className="line-through decoration-destructive/60">
            {answer}
          </dd>
          <dt className="text-muted-foreground">{t("correctAnswer")}</dt>
          <dd className="flex items-center gap-1 font-semibold text-success" data-testid="right-answer">
            <span lang="en">{feedback.corrected_answer}</span>
            <SpeakButton text={feedback.corrected_answer} />
          </dd>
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
                {/* A single mistake is marked in the answer right above. */}
                {!(hideAnswer && feedback.errors.length === 1) && (
                  <s lang="en" className="text-muted-foreground">
                    {e.fragment}
                  </s>
                )}
                {!hideAnswer && (
                  <>
                    <span aria-hidden="true" className="text-muted-foreground">
                      /
                    </span>
                    <span lang="en" className="font-semibold text-success">
                      {e.correct_form}
                    </span>
                  </>
                )}
              </div>
              <p className="mt-2 text-sm">{text(e.explanation)}</p>
              {e.rule_tense && (
                <Link
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                  href={`/reference/${e.rule_tense}${e.rule_section ? `#${e.rule_section}` : ""}`}
                  target="_blank"
                >
                  {t("openRule")}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
      {explained && <AboutAnswer tenseId={about.tenseId} answer={gaveUp ? feedback.corrected_answer : answer} accepted={about.accepted} />}
    </motion.div>
  );
}

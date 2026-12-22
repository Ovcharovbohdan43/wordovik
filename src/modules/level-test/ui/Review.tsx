"use client";

import { ArrowRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { SKILLS } from "../skills";
import type { LevelResult, ReviewItem } from "../types";
import { ClipPlayer } from "./ClipPlayer";
import { Sentence } from "./Sentence";

/** Every mistake of the test: what was asked, what was answered, what is right and why. */
export function Review({ result }: { result: LevelResult }) {
  const t = useTranslations("level");
  const { review } = result;
  return (
    <section aria-labelledby="review-title" data-testid="level-review">
      <h3 id="review-title" className="text-xl font-extrabold">
        {t("mistakes")}
      </h3>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">
        {t("score", { right: result.right, total: result.total })} {review.length === 0 && t("noMistakes")}
      </p>
      {SKILLS.map((skill) => {
        const items = review.filter((r) => r.skill === skill);
        if (!items.length) return null;
        return (
          <div key={skill} className="mb-6">
            <h4 className="mb-2 font-bold">
              {t(`skills.${skill}`)} <span className="font-normal text-muted-foreground">{t("mistakesCount", { count: items.length })}</span>
            </h4>
            <ul className="grid gap-3">
              {items.map((item) => (
                <Mistake key={item.id} item={item} />
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

function Mistake({ item }: { item: ReviewItem }) {
  const t = useTranslations("level");
  const locale = useLocale() as Locale;
  // A question stays a question; in a sentence with a gap the right words are put in place.
  const sentence = item.skill === "language" || item.kind === "cloze" || item.kind === "rewrite";
  return (
    <li className="rounded-2xl border bg-card p-4" data-testid="mistake">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {item.given && (
            <p lang="en" className="mb-1 text-sm text-muted-foreground">
              {item.given}
            </p>
          )}
          <p lang={item.text ? "en" : undefined} className="font-medium">
            {item.text ? <Sentence text={item.text} filled={item.answer} /> : t("dictation")}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">{item.level}</span>
      </div>

      <dl className="mt-3 grid gap-1.5 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-3">
        {item.yours !== undefined && (
          <>
            <dt className="text-muted-foreground">{t("yourAnswer")}</dt>
            <dd lang={item.yours ? "en" : undefined} className={item.yours ? "font-medium text-destructive" : "text-muted-foreground"}>
              {item.yours || t("dontKnow")}
            </dd>
          </>
        )}
        {!sentence && (
          <>
            <dt className="text-muted-foreground">{t("rightAnswer")}</dt>
            <dd lang="en" className="font-medium">
              {item.marks ? <Dictation text={item.answer} marks={item.marks} /> : <span className="text-success">{item.answer}</span>}
            </dd>
          </>
        )}
        {item.proof && (
          <>
            <dt className="text-muted-foreground">{t(item.talk ? "transcript" : "inText")}</dt>
            <dd lang="en" className="italic">
              {item.proof}
            </dd>
          </>
        )}
        {item.transcript && !item.marks && !item.talk && (
          <>
            <dt className="text-muted-foreground">{t("transcript")}</dt>
            <dd lang="en" className="italic">
              {item.transcript}
            </dd>
          </>
        )}
        {item.gloss && (
          <>
            <dt className="text-muted-foreground">{t("meaning")}</dt>
            <dd>{item.gloss[locale]}</dd>
          </>
        )}
      </dl>

      {item.audio && (
        <div className="mt-3">
          <ClipPlayer src={item.audio} />
        </div>
      )}
      {item.talk && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium">{t("showTalk", { title: item.talk })}</summary>
          <p lang="en" className="mt-2 whitespace-pre-line rounded-xl bg-muted/60 p-3 leading-relaxed">
            {item.transcript}
          </p>
        </details>
      )}
      {item.passage && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium">{t("showPassage", { title: item.passage.title })}</summary>
          <p lang="en" className="mt-2 whitespace-pre-line rounded-xl bg-muted/60 p-3 leading-relaxed">
            {item.passage.text}
          </p>
        </details>
      )}
      {item.topic && (
        <Link href={`/reference/${item.topic.id}`} className="group mt-3 inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
          {t("rule", { topic: item.topic.name })}
          <ArrowRight className="size-4 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      )}
    </li>
  );
}

/** Words that were missed are underlined, so colour is not the only sign. */
function Dictation({ text, marks }: { text: string; marks: boolean[] }) {
  const t = useTranslations("level");
  // A hyphenated word was compared as two.
  const parts = text.split(/(\s+|-)/);
  let i = 0;
  return (
    <>
      {parts.map((p, n) => {
        if (!/[a-z0-9]/i.test(p)) return p;
        const ok = marks[i++];
        return (
          <span key={n} className={cn(!ok && "font-bold text-destructive underline decoration-2 underline-offset-4")}>
            {p}
            {!ok && <span className="sr-only"> ({t("missed")})</span>}
          </span>
        );
      })}
    </>
  );
}

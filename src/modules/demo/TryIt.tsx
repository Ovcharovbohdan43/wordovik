"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Mascot } from "@/components/Mascot";
import { SpeakButton } from "@/components/SpeakButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { getTense } from "@/modules/tenses/tenses";
import { BuildSentence } from "@/modules/topic-test/ui/BuildSentence";
import { matchesAccepted } from "@/modules/translation-tenses/normalize";
import { DEMO_SENTENCES } from "./sentences";

/** Three sentences to try right on the landing page, before signing up. */
export function TryIt() {
  const t = useTranslations("landing.try");
  const locale = useLocale() as Locale;
  const [results, setResults] = useState<boolean[]>([]);
  const [answered, setAnswered] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  const index = answered ? results.length - 1 : results.length;
  const s = DEMO_SENTENCES[index];
  const ok = answered && results[index];

  useEffect(() => {
    if (answered) nextRef.current?.focus({ preventScroll: true });
  }, [answered]);

  return (
    <section id="try" aria-labelledby="try-title" className="grid scroll-mt-20 items-center gap-8 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
      <div>
        <h2 id="try-title" data-reveal="title" className="text-balance text-[2rem] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-4xl lg:text-[2.875rem]">{t("title")}</h2>
        <p className="mt-4 text-pretty text-lg text-muted-foreground">{t("text")}</p>
      </div>
      <Card className="panel rounded-3xl sm:p-4" data-testid="try-it">
        <CardContent>
          {s ? (
            <>
              <div className="mb-5 flex items-center gap-4">
                <p className="shrink-0 text-sm font-semibold tabular-nums">{t("progress", { n: index + 1, total: DEMO_SENTENCES.length })}</p>
                <div aria-hidden="true" className="flex flex-1 gap-1.5">
                  {DEMO_SENTENCES.map((x, i) => (
                    <span key={x.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <span className={cn("block h-full origin-left rounded-full transition-transform duration-500 motion-reduce:transition-none", results[i] ? "bg-success" : "bg-primary", i < results.length ? "scale-x-100" : "scale-x-0")} />
                    </span>
                  ))}
                </div>
              </div>
              <BuildSentence
                key={s.id}
                question={{ prompt: s[locale], tiles: s.tiles }}
                locked={answered}
                busy={false}
                onSubmit={(answer) => {
                  setResults((r) => [...r, matchesAccepted(answer, s.accepted)]);
                  setAnswered(true);
                }}
              />
              {answered && (
                <div className="mt-5 border-t pt-4">
                  <div role="status" data-testid="try-verdict">
                    <p className={cn("flex items-center gap-2 text-lg font-bold", ok ? "text-success" : "text-destructive")}>
                      {ok ? <Check className="size-5" aria-hidden="true" /> : <X className="size-5" aria-hidden="true" />}
                      {t(ok ? "right" : "wrong")}
                    </p>
                    <p className="mt-1 flex items-center gap-1 font-semibold">
                      <span lang="en">{s.accepted[0]}</span>
                      <SpeakButton text={s.accepted[0]} />
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      <span lang="en" className="font-semibold text-foreground">{getTense(s.tenseId).name}.</span> {t(`why.${s.id}`)}
                    </p>
                  </div>
                  <Button ref={nextRef} size="lg" className="mt-4 rounded-full px-8" onClick={() => setAnswered(false)}>
                    {t(results.length === DEMO_SENTENCES.length ? "finish" : "next")}
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div role="status" className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left" data-testid="try-done">
              <Mascot state="success" className="h-36" />
              <div>
                <h3 className="text-xl font-extrabold">{t("doneTitle", { right: results.filter(Boolean).length, total: DEMO_SENTENCES.length })}</h3>
                <p className="mt-1 text-muted-foreground">{t("doneText")}</p>
                <Button asChild size="lg" className="mt-4 rounded-full px-7">
                  <Link href="/level">
                    {t("cta")} <ArrowRight />
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

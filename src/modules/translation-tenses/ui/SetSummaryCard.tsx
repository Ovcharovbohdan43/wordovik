"use client";

import { useEffect, useRef } from "react";
import { BookOpen, Repeat } from "lucide-react";
import { useTranslations } from "next-intl";
import { Mascot } from "@/components/Mascot";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getTense, type TenseId } from "@/modules/tenses/tenses";
import { summarize, type SetAnswer } from "../training-set";

/** The end of a set of ten: what worked, which mistake came back and what will return. */
export function SetSummaryCard({ answers, busy, onMore }: { answers: readonly SetAnswer[]; busy: boolean; onMore: () => void }) {
  const t = useTranslations("train.set");
  const te = useTranslations("errorTypes");
  const s = summarize(answers);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), []);
  return (
    <div data-testid="set-summary" className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <Mascot state={s.right * 2 >= s.total ? "success" : "waiting"} className="mx-auto h-36 sm:order-2 sm:h-48" />
      <div className="min-w-0 flex-1">
        <h2 ref={titleRef} tabIndex={-1} className="text-2xl font-extrabold outline-none">{t("title")}</h2>
        <p className="mt-1 text-lg">
          {t("right", { right: s.right, total: s.total })}
          {s.fixed > 0 && ` ${t("fixed", { count: s.fixed })}`}
        </p>
        <dl className="mt-4 flex flex-col gap-3 text-sm">
          {s.strong.length > 0 && (
            <div>
              <dt className="text-muted-foreground">{t("strong")}</dt>
              <dd className="font-semibold">{s.strong.map((id) => getTense(id).name).join(", ")}</dd>
            </div>
          )}
          {s.repeated && (
            <div>
              <dt className="text-muted-foreground">{t("repeated")}</dt>
              <dd className="font-semibold">{t("repeatedValue", { type: te(s.repeated.type), count: s.repeated.count })}</dd>
            </div>
          )}
          {s.weak.length > 0 && (
            <div>
              <dt className="text-muted-foreground">{t("weak")}</dt>
              <dd className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                {s.weak.map((id) => (
                  <TenseLink key={id} id={id} />
                ))}
              </dd>
            </div>
          )}
        </dl>
        {s.right < s.total && (
          <p className="mt-4 flex gap-2 text-sm text-muted-foreground">
            <Repeat className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {t("later", { count: s.total - s.right })}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button size="lg" className="rounded-full px-6" disabled={busy} onClick={onMore}>
            {t("more")}
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-full px-6">
            <Link href="/dashboard">{t("finish")}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function TenseLink({ id }: { id: TenseId }) {
  return (
    <Link href={`/reference/${id}`} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
      <BookOpen className="size-4" aria-hidden="true" /> {getTense(id).name}
    </Link>
  );
}

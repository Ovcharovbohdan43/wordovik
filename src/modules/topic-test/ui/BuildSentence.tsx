"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Word tiles: a tap moves a word into the sentence, another tap returns it. */
export function BuildSentence({
  question,
  locked,
  busy,
  onSubmit,
}: {
  question: { prompt: string; tiles: readonly string[] };
  locked: boolean;
  busy: boolean;
  onSubmit: (answer: string) => void;
}) {
  const t = useTranslations("reference.test");
  const [used, setUsed] = useState<number[]>([]);
  const tile = "rounded-xl border px-3.5 py-2 font-medium bg-popover shadow-[0_2px_0_var(--border)] transition-[translate,box-shadow,border-color,color] duration-150 enabled:hover:-translate-y-0.5 enabled:hover:border-primary enabled:hover:shadow-[0_4px_0_var(--border)] enabled:active:translate-y-0.5 enabled:active:shadow-none dark:bg-secondary disabled:opacity-100";
  return (
    <div role="group" aria-label={t("askBuild")}>
      <p className="text-sm font-medium text-muted-foreground">{t("askBuild")}</p>
      <h2 className="mb-4 mt-1 text-xl font-bold">{question.prompt}</h2>
      <div lang="en" aria-label={t("yourSentence")} role="group" data-testid="built" className="flex min-h-15 flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed p-2.5">
        {used.map((i) => (
          <button key={i} type="button" className={`${tile} animate-in zoom-in-75 fade-in motion-reduce:animate-none`} disabled={locked || busy} onClick={() => setUsed((u) => u.filter((x) => x !== i))}>
            {question.tiles[i]}
          </button>
        ))}
        {!used.length && <span lang={undefined} className="px-2 text-sm text-muted-foreground">{t("tapWords")}</span>}
      </div>
      {!locked && (
        <>
          <div lang="en" role="group" aria-label={t("words")} data-testid="tiles" className="mt-4 flex flex-wrap gap-2">
            {question.tiles.map((w, i) =>
              used.includes(i) ? null : (
                <button key={i} type="button" className={tile} disabled={busy} onClick={() => setUsed((u) => [...u, i])}>
                  {w}
                </button>
              ),
            )}
          </div>
          <Button size="lg" className="mt-5 h-11 rounded-full px-8" disabled={busy || !used.length} onClick={() => onSubmit(used.map((i) => question.tiles[i]).join(" "))}>
            {busy && <Loader2 className="animate-spin" />}
            {t("check")}
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">{t("extraWords")}</p>
        </>
      )}
    </div>
  );
}

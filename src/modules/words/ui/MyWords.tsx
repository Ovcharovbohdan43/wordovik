"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Loader2, Plus, Search, Trash2, Volume2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { Mascot } from "@/components/Mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/i18n/locales";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { MyWord, MyWordStatus } from "../types";
import { addMyWord, removeMyWord } from "./api";
import { pronounce } from "./speech";

const FILTERS = ["all", "new", "learning", "learned"] as const;
type Filter = (typeof FILTERS)[number];

const STATUS_TONE: Record<MyWordStatus, string> = {
  new: "bg-warning/20 text-foreground",
  learning: "bg-brand-blue/15 text-[#084a7a] dark:text-sky-300",
  learned: "bg-success-soft text-success",
};

export function MyWords({ initial }: { initial: MyWord[] }) {
  const t = useTranslations("words.my");
  const tWords = useTranslations("words");
  const tErr = useTranslations("errors");
  const locale = useLocale() as Locale;
  const [words, setWords] = useState(initial);
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: words.length, new: 0, learning: 0, learned: 0 };
    for (const w of words) c[w.status]++;
    return c;
  }, [words]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return words.filter(
      (w) =>
        (filter === "all" || w.status === filter) &&
        (!q || w.lemma.toLowerCase().includes(q) || w.translations.some((tr) => tr.toLowerCase().includes(q))),
    );
  }, [words, query, filter]);

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    setAdded(null);
    try {
      const w = await addMyWord(text.trim(), locale);
      setWords((list) => [w, ...list.filter((x) => x.id !== w.id)]);
      setAdded(w.lemma);
      setText("");
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "unknown";
      setError(tErr.has(code) ? tErr(code) : tErr("unknown"));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    const before = words;
    setWords((list) => list.filter((w) => w.id !== id));
    try {
      await removeMyWord(id);
    } catch {
      setWords(before);
      setError(tErr("unknown"));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="rounded-3xl">
        <CardContent className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">{t("addTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("addText")}</p>
          <form onSubmit={add} className="flex gap-2">
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={60}
              lang="en"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={t("addPlaceholder")}
              aria-label={t("addTitle")}
              className="h-11 rounded-2xl"
            />
            <Button type="submit" className="h-11 rounded-2xl px-5" disabled={!text.trim() || busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Plus />} {t("add")}
            </Button>
          </form>
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {added && (
            <p className="text-sm font-medium text-success" role="status">
              {t("added", { word: added })}
            </p>
          )}
        </CardContent>
      </Card>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("filter")}>
            {FILTERS.map((f) => (
              <Button
                key={f}
                variant={filter === f ? "default" : "outline"}
                size="sm"
                className="rounded-full"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {t(`filters.${f}`)} <span className="tabular-nums opacity-70">{counts[f]}</span>
              </Button>
            ))}
          </div>
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("search")}
              aria-label={t("search")}
              className="rounded-full pl-9"
            />
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed p-8 text-center text-muted-foreground">
            <Mascot state="searching" />
            <p>{words.length === 0 ? t("empty") : t("nothingFound")}</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2" data-testid="my-words">
            <AnimatePresence initial={false}>
              {visible.map((w) => (
                <motion.li
                  key={w.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3"
                >
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 rounded-full"
                    aria-label={`${tWords("listen")}: ${w.lemma}`}
                    onClick={() => pronounce(w.lemma, w.audioUrl)}
                  >
                    <Volume2 />
                  </Button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span lang="en" className="font-bold">
                        {w.lemma}
                      </span>
                      {w.phonetic && <span className="text-sm text-muted-foreground">{w.phonetic}</span>}
                      <span className="text-xs text-muted-foreground">{w.level}</span>
                    </div>
                    <p className="truncate text-sm text-muted-foreground">{w.translations.join(", ")}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_TONE[w.status])}>
                    {t(`status.${w.status}`)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 rounded-full text-muted-foreground hover:text-destructive"
                    aria-label={t("remove", { word: w.lemma })}
                    onClick={() => remove(w.id)}
                  >
                    <Trash2 />
                  </Button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>
    </div>
  );
}

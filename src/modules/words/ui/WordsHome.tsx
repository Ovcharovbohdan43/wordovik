"use client";

import { useState } from "react";
import { ArrowRight, BookCheck, BookOpen, CalendarCheck, Flame, Library, Plus, Repeat, Sprout, TrendingUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AnimatedNumber, Stagger, StaggerItem } from "@/components/motion";
import { Mascot } from "@/components/Mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link, useRouter } from "@/i18n/navigation";
import { barWidth } from "@/lib/bar-width";
import { cn } from "@/lib/utils";
import { WORD_LEVELS, type WordLevel } from "../levels";
import type { WordsOverview } from "../types";
import { saveWordLevel } from "./api";
import { LevelFox } from "@/modules/level-test/ui/LevelFox";
import { LevelPicker } from "./LevelPicker";
import { WordSession } from "./WordSession";

export function WordsHome({ overview }: { overview: WordsOverview | null }) {
  const t = useTranslations("words");
  const locale = useLocale();
  const router = useRouter();
  const [mode, setMode] = useState<"home" | "level" | "session">(overview ? "home" : "level");
  const [error, setError] = useState(false);
  // Each "learn more" starts a fresh session (new key) with an extra batch of new words.
  const [session, setSession] = useState({ key: 0, more: false });
  const startSession = (more: boolean) => {
    setSession((s) => ({ key: s.key + 1, more }));
    setMode("session");
  };

  async function pickLevel(level: WordLevel) {
    setError(false);
    try {
      await saveWordLevel(level);
      setMode("home");
      router.refresh();
    } catch {
      setError(true);
    }
  }

  if (mode === "session") {
    return (
      <WordSession
        key={session.key}
        more={session.more}
        onMore={overview?.moreAvailable ? () => startSession(true) : undefined}
        onFinish={() => {
          setMode("home");
          router.refresh();
        }}
      />
    );
  }

  if (mode === "level" || !overview) {
    return (
      <section>
        <h2 className="text-xl font-bold">{t("levelTitle")}</h2>
        <p className="mb-5 mt-1 text-muted-foreground">{t("levelText")}</p>
        {error && (
          <Alert variant="destructive" className="mb-4" role="alert">
            <AlertDescription>{t("saveError")}</AlertDescription>
          </Alert>
        )}
        <Link href="/level" className="mb-5 inline-flex items-center gap-3 font-semibold underline underline-offset-4 hover:no-underline">
          <LevelFox set="test" level="A2" className="h-14" /> {t("levelUnsure")}
        </Link>
        <LevelPicker current={overview?.level ?? null} onPick={pickLevel} />
        {overview && (
          <Button variant="ghost" className="mt-4 rounded-full" onClick={() => setMode("home")}>
            {t("cancel")}
          </Button>
        )}
      </section>
    );
  }

  const o = overview;
  const hasWork = o.dueCount + o.newLeftToday > 0;
  const levelPct = barWidth(o.levelSeen, o.levelTotal);

  return (
    <Stagger className="flex flex-col gap-6">
      <StaggerItem>
        <section className="relative overflow-hidden rounded-3xl border bg-gradient-to-br from-accent/70 via-card to-card p-6 shadow-sm sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-brand/15 blur-3xl" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <LevelFox level={o.level} className="h-12" />
                <span className="rounded-full bg-primary px-3 py-1 text-sm font-bold text-primary-foreground">
                  {t("yourLevel", { level: o.level })}
                </span>
                <Button variant="ghost" size="sm" className="rounded-full" onClick={() => setMode("level")}>
                  {t("changeLevel")}
                </Button>
                <Button asChild variant="ghost" size="sm" className="rounded-full">
                  <Link href="/words/my">
                    <BookOpen /> {t("myWords")}
                  </Link>
                </Button>
              </div>
              {o.levelComplete && (
                <p className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-success-soft px-3 py-2 text-sm font-medium text-success" data-testid="level-complete">
                  <TrendingUp className="size-4" aria-hidden="true" />
                  {o.nextLevel ? `${t("levelComplete")}. ${t("levelCompleteText", { level: o.nextLevel })}` : t("allLevelsDone")}
                </p>
              )}
              {hasWork ? (
                <>
                  <p className="mt-4 text-lg text-muted-foreground">
                    {t("sessionPlan", { reviews: o.dueCount, fresh: o.newLeftToday })}
                  </p>
                  <Button size="lg" className="group mt-5 rounded-full px-8 shadow-md shadow-primary/20" onClick={() => startSession(false)}>
                    {t("start")} <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
                  </Button>
                </>
              ) : (
                <>
                  <h2 className="mt-4 text-2xl font-extrabold">{t("allDone")}</h2>
                  <p className="mt-1 text-muted-foreground">{o.moreAvailable ? t("allDoneMore") : t("allDoneText")}</p>
                  {o.moreAvailable && (
                    <Button size="lg" variant="outline" className="mt-5 rounded-full px-6" onClick={() => startSession(true)}>
                      <Plus /> {t("learnMoreCount", { count: o.newPerDay })}
                    </Button>
                  )}
                </>
              )}
              <div className="mt-6 max-w-md">
                <div className="mb-1.5 text-xs text-muted-foreground">
                  {t("levelProgress", { level: o.level, seen: o.levelSeen.toLocaleString(locale), total: o.levelTotal.toLocaleString(locale) })}
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${levelPct}%` }} />
                </div>
              </div>
            </div>
            {!hasWork && <Mascot state="waiting" className="mx-auto h-52" />}
          </div>
        </section>
      </StaggerItem>

      <StaggerItem>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 [&>*]:min-w-0">
          <Tile icon={Flame} tone="text-brand" label={t("statStreak")}>
            <AnimatedNumber value={o.streak} format={(n) => t("streakDays", { count: Math.round(n) })} />
          </Tile>
          <Tile icon={Repeat} tone="text-brand-blue" label={t("statDue")}>
            <AnimatedNumber value={o.dueCount} />
          </Tile>
          <Tile icon={Sprout} tone="text-success" label={t("statNew")}>
            <AnimatedNumber value={o.newLeftToday} />
            <span className="ml-1.5 text-base font-semibold text-muted-foreground">{t("newOf", { total: o.newPerDay })}</span>
          </Tile>
          <Tile icon={CalendarCheck} tone="text-warning" label={t("statReviewedToday")}>
            <AnimatedNumber value={o.reviewedToday} />
          </Tile>
        </div>
      </StaggerItem>
      <StaggerItem>
        <VocabularyCounter overview={o} />
      </StaggerItem>
    </Stagger>
  );
}

function VocabularyCounter({ overview: o }: { overview: WordsOverview }) {
  const t = useTranslations("words.counter");
  const locale = useLocale();
  const fmt = (n: number) => Math.round(n).toLocaleString(locale);
  const learnedPct = barWidth(o.learnedCount, o.totalWords);
  return (
    <Card className="rounded-3xl" data-testid="vocabulary-counter">
      <CardContent className="flex flex-col gap-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <BookCheck className="size-4 text-success" aria-hidden="true" /> {t("learned")}
            </div>
            <div className="mt-1 text-4xl font-extrabold tabular-nums" data-testid="counter-learned">
              <AnimatedNumber value={o.learnedCount} format={fmt} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{t("inDictionary", { count: o.myWordsCount })}</p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Library className="size-4 text-brand-blue" aria-hidden="true" /> {t("total")}
            </div>
            <div className="mt-1 text-4xl font-extrabold tabular-nums" data-testid="counter-total">
              <AnimatedNumber value={o.totalWords} format={fmt} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{t("totalText")}</p>
          </div>
        </div>
        <div>
          <div className="mb-1.5 text-xs text-muted-foreground">
            {t("share", { learned: fmt(o.learnedCount), total: fmt(o.totalWords) })}
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={o.totalWords}
            aria-valuenow={o.learnedCount}
            aria-label={t("share", { learned: fmt(o.learnedCount), total: fmt(o.totalWords) })}
          >
            <div className="h-full rounded-full bg-success transition-[width] duration-700" style={{ width: `${learnedPct}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground" data-testid="counter-hint">
            {o.learnedCount === 0 && o.learningCount > 0 ? t("hintFirst", { count: o.learningCount }) : t("hint")}
          </p>
        </div>
        <dl className="grid grid-cols-5 gap-2">
          {WORD_LEVELS.map((lv) => (
            <div key={lv} className={cn("rounded-2xl bg-muted/60 px-2 py-2.5 text-center", lv === o.level && "ring-2 ring-primary/40")}>
              <dt className="text-xs font-bold text-muted-foreground">{lv}</dt>
              <dd className="mt-0.5 text-sm font-extrabold tabular-nums sm:text-base">{fmt(o.wordsByLevel[lv])}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function Tile({ icon: Icon, tone, label, children }: { icon: typeof Flame; tone: string; label: string; children: React.ReactNode }) {
  return (
    <Card className="rounded-2xl">
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <span className="flex size-8 items-center justify-center rounded-full bg-muted">
            <Icon className={cn("size-4", tone)} aria-hidden="true" />
          </span>
          {label}
        </div>
        <div className="flex items-baseline text-2xl font-extrabold sm:text-3xl">{children}</div>
      </CardContent>
    </Card>
  );
}


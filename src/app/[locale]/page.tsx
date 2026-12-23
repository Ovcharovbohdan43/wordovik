import type { Metadata } from "next";
import { Fragment } from "react";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import { publicPage } from "@/lib/seo";
import { TryIt } from "@/modules/demo/TryIt";
import { Aurora } from "@/modules/landing/Aurora";
import { Reveal } from "@/modules/landing/Reveal";
import { HeroCard } from "@/modules/landing/HeroCard";
import { Shot } from "@/modules/landing/Shot";
import { WeekPreview, WordsPreview } from "@/modules/landing/Previews";
import { TestButton } from "@/modules/landing/TestButton";
import { CEFR_LEVELS } from "@/modules/level-test/levels";
import { LevelFox } from "@/modules/level-test/ui/LevelFox";
import "@/modules/landing/landing.css";

/** An invented learner for the picture of a result. */
const SAMPLE = [
  { skill: "language", level: "B1", width: 55 },
  { skill: "reading", level: "B2", width: 70 },
  { skill: "listening", level: "A2", width: 32 },
  { skill: "writing", level: "B1", width: 48 },
] as const;
const POINTS = ["adaptive", "skills", "mistakes"] as const;
const STEPS = [
  { id: "test", fox: "A2" },
  { id: "train", fox: "B2" },
  { id: "grow", fox: "C2" },
] as const;
const EXTRAS = [
  { id: "words", Preview: WordsPreview },
  { id: "report", Preview: WeekPreview },
] as const;
/** A recording: heights of the wave in percent, the first part is already played. */
const WAVE = [30, 55, 85, 45, 70, 100, 60, 35, 75, 90, 50, 30, 65, 95, 70, 40, 55, 80, 45, 25, 60, 85, 50, 70, 35, 55, 30, 20];
const FAQ = ["free", "length", "exact", "account", "speaking"] as const;

/** Place in a row: the blocks of a row appear one after another. */
const order = (i: number) => ({ "--i": i }) as React.CSSProperties;

const H2 = "text-balance text-[2rem] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-4xl lg:text-[2.875rem]";
const LEAD = "text-pretty text-lg text-muted-foreground";
/** The sentences of the mistake are the picture of that section. */
const QUOTE = "mt-2 text-[min(1.75rem,6.4vw)] font-extrabold leading-tight tracking-[-0.03em] sm:text-4xl lg:text-[2.625rem] xl:text-5xl";
const CARD = "panel rounded-3xl border bg-card";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "landing" });
  return publicPage(locale, "", { title: t("metaTitle"), description: t("lead") });
}

export default async function LandingPage({ params }: PageProps<"/[locale]">) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const t = await getTranslations("landing");
  const tl = await getTranslations("level");
  return (
    <div className="flex flex-col gap-24 lg:gap-36">
      <Reveal />
      {/* Measured from the page itself, not from the column of content: it reaches the edges of the window. */}
      <Aurora tone="page" className="inset-x-0 top-0 h-[84rem] md:h-[64rem]" />
      <section className="grid items-center gap-12 pt-2 md:grid-cols-[1.1fr_1fr] md:gap-8 lg:grid-cols-[1fr_28rem] lg:gap-12">
        <div>
          <h1 className="text-balance text-[2.5rem] font-extrabold leading-[1.04] tracking-[-0.04em] sm:text-5xl md:text-[2.5rem] lg:text-[3rem] xl:text-[3.625rem]">
            {t("title")
              .split(" ")
              .map((word, i) => (
                <Fragment key={i}>
                  <span className="rise-word" style={order(i)}>
                    {word}
                  </span>{" "}
                </Fragment>
              ))}
          </h1>
          <p className="rise mt-6 max-w-lg text-pretty text-lg text-muted-foreground lg:text-xl lg:leading-relaxed">{t("lead")}</p>
          <div className="rise mt-9" style={order(1)}>
            <TestButton className="w-full sm:w-auto" />
            <p className="mt-3 text-sm text-muted-foreground">{t("note")}</p>
          </div>
        </div>
        <HeroCard />
      </section>

      <section aria-labelledby="result-title" className="grid items-center gap-x-10 gap-y-12 md:grid-cols-2 lg:gap-x-20 lg:gap-y-20">
        <div>
          <h2 id="result-title" data-reveal="title" className={H2}>{t("result.title")}</h2>
          <ul className="mt-8 divide-y border-y">
            {POINTS.map((p, i) => (
              <li key={p} data-reveal="up" style={order(i)} className="py-5">
                <h3 className="text-lg font-bold">{t(`result.${p}Title`)}</h3>
                <p className="mt-0.5 text-muted-foreground">{t(`result.${p}Text`)}</p>
              </li>
            ))}
          </ul>
        </div>
        <figure data-reveal="up" className={`${CARD} p-6 sm:p-8`}>
          <figcaption className="text-sm font-medium text-muted-foreground">{t("result.sample")}</figcaption>
          <div className="mt-3 flex items-center gap-4">
            <LevelFox level="B1" className="badge-in h-24 sm:h-32" />
            <div>
              <p className="text-[1.375rem] font-extrabold leading-tight tracking-tight sm:text-2xl xl:text-3xl">{tl("result", { level: "B1" })}</p>
              <p className="text-muted-foreground">{tl("names.B1")}</p>
            </div>
          </div>
          <ul className="mt-7 grid gap-4">
            {SAMPLE.map((s, i) => (
              <li key={s.skill} className="grid grid-cols-[7.5rem_1fr_auto] lg:grid-cols-[9rem_1fr_auto] items-center gap-3">
                <span className="text-sm font-medium">{tl(`skills.${s.skill}`)}</span>
                <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span className="grow-bar block h-full rounded-full bg-primary" style={{ width: `${s.width}%`, ...order(i) }} />
                </span>
                <span className="w-7 text-right font-bold">{s.level}</span>
              </li>
            ))}
          </ul>
          <p className="mt-7 border-t pt-5 font-medium">{t("result.advice")}</p>
        </figure>
        {/* Levels as stairs. The lit step is the level of the sample above. */}
        <ol className="grid grid-cols-6 items-end gap-1.5 border-b-2 border-foreground/80 sm:gap-3 md:col-span-2">
          {CEFR_LEVELS.map((l, i) => (
            <li key={l} data-reveal="stair" style={order(i)} className="flex min-w-0 flex-col items-center text-center">
              <div className="stair-fox flex w-full flex-col items-center">
                <LevelFox level={l} className="h-auto w-full max-w-14 sm:max-w-24 lg:max-w-28" />
                <span className="mb-3 mt-2 text-sm text-muted-foreground max-sm:sr-only">{tl(`names.${l}`)}</span>
              </div>
              <div className="w-full overflow-hidden">
                <span className={`stair block rounded-t-xl pt-2 text-lg font-extrabold sm:rounded-t-2xl sm:pt-3 sm:text-2xl ${l === "B1" ? "bg-primary text-primary-foreground" : "bg-card"}`}>{l}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="mistake-title" className="dark ink ink-bleed relative isolate py-16 text-foreground lg:py-28">
        <Aurora tone="ink" className="-inset-x-4 inset-y-0 sm:-inset-x-6" />
        <div className="grid items-end gap-x-12 gap-y-4 md:grid-cols-2">
          <h2 id="mistake-title" data-reveal="title" className={H2}>{t("mistake.title")}</h2>
          <p className={LEAD}>{t("mistake.text")}</p>
        </div>
        <div className="mt-12 grid items-end gap-10 md:grid-cols-[1fr_auto] lg:mt-16 lg:gap-16">
          <div data-reveal="up">
            <p className="text-sm font-medium text-muted-foreground">{t("mistake.yours")}</p>
            <p lang="en" className={`${QUOTE} text-muted-foreground`}>
              I <del className="strike whitespace-nowrap text-destructive no-underline">am living</del> here since 2020.
            </p>
            <p className="mt-7 text-sm font-medium text-muted-foreground">{t("mistake.right")}</p>
            <p lang="en" className={QUOTE}>
              I <ins className="fixed-words inline-block whitespace-nowrap relative text-success no-underline">
                have lived
                <svg aria-hidden="true" viewBox="0 0 200 12" preserveAspectRatio="none" className="pencil absolute inset-x-0 -bottom-[0.18em] h-[0.2em] w-full overflow-visible">
                  <path d="M3 8C40 2 78 3 112 6s58 3 85-2" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </svg>
              </ins> here since 2020.
            </p>
            <div className="reason mt-8 max-w-2xl border-t pt-6">
              <p className="text-pretty text-lg">{t("mistake.why")}</p>
              <Link href="/reference/present_perfect" className="mt-4 inline-block font-semibold text-primary underline underline-offset-4">
                {t("mistake.rule")}
              </Link>
            </div>
          </div>
          <Image data-reveal="right" src="/mascot/landing/explain.webp" alt="" width={731} height={984} sizes="(min-width: 1024px) 300px, 220px" className="mx-auto -mb-16 h-auto w-[200px] md:w-[220px] lg:-mb-28 lg:w-[300px]" />
        </div>
      </section>

      <div data-reveal="up">
        <TryIt />
      </div>

      <section aria-labelledby="steps-title">
        <h2 id="steps-title" data-reveal="title" className={H2}>{t("steps.title")}</h2>
        <ol className="mt-10 grid gap-y-8 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.id} data-reveal="step" style={order(i)} className="relative flex items-end gap-4 md:block">
              {/* The foxes stand on one line that runs through all the steps. */}
              <LevelFox set="test" level={s.fox} className="step-fox -mb-1 h-32 w-28 object-bottom md:h-40 md:w-auto lg:h-48" />
              <span aria-hidden="true" className="step-line absolute inset-x-0 bottom-0 h-0.5 bg-foreground/80 md:static md:block" />
              <div className="step-text self-center pb-4 md:pb-0 md:pr-8 md:pt-5">
                <h3 className="text-xl font-extrabold tracking-tight">
                  <span className="text-primary">{i + 1}.</span> {t(`steps.${s.id}Title`)}
                </h3>
                <p className="mt-2 text-pretty text-muted-foreground">{t(`steps.${s.id}Text`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="inside-title">
        <h2 id="inside-title" data-reveal="title" className={H2}>{t("inside.title")}</h2>
        <div className="mt-10 grid gap-4 lg:gap-5 md:grid-cols-2">
          <div data-reveal="up" className={`${CARD} grid grid-cols-[1fr_auto] items-end gap-4 overflow-hidden px-6 pt-6 md:col-span-2 lg:px-10 lg:pt-10 md:grid-cols-[1fr_auto_auto] md:gap-10`}>
            <div className="col-span-2 pb-2 md:col-span-1 md:self-center md:pb-6">
              <h3 className="text-2xl font-extrabold tracking-tight lg:text-3xl">{t("inside.listenTitle")}</h3>
              <p className="mt-2 text-muted-foreground">{t("inside.listenText")}</p>
              <div aria-hidden="true" className="mt-6 flex h-10 items-center gap-1 lg:h-12">
                {WAVE.map((height, i) => (
                  <span key={i} className={`sound-bar w-1 rounded-full ${i < 11 ? "bg-primary" : "bg-foreground/20"}`} style={{ height: `${height}%`, ...order(i) }} />
                ))}
              </div>
            </div>
            <Shot name="test" locale={locale} alt={t("inside.listenAlt")} className="slide-shot max-h-72 w-full max-w-[260px] md:max-h-80 md:w-[260px]" />
            <div className="mb-6 w-[110px] md:w-[165px]">
              <Image src="/mascot/landing/listen.webp" alt="" width={544} height={994} sizes="170px" className="nod h-auto w-full" />
            </div>
          </div>
          <div data-reveal="up" className={`${CARD} flex flex-col overflow-hidden px-6 pt-6 md:row-span-2 lg:px-8 lg:pt-8`}>
            <h3 className="text-2xl font-extrabold tracking-tight">{t("inside.referenceTitle")}</h3>
            <p className="mb-6 mt-2 text-muted-foreground">{t("inside.referenceText")}</p>
            <Shot name="reference" locale={locale} alt={t("inside.referenceAlt")} className="slide-shot mx-auto mt-auto max-h-80 w-full max-w-[300px] md:max-h-[27rem] md:max-w-[340px]" />
          </div>
          {EXTRAS.map(({ id, Preview }, i) => (
            <div key={id} data-reveal="up" style={order(i + 1)} className={`${CARD} flex flex-col gap-6 p-6 lg:p-8`}>
              <div>
                <h3 className="text-2xl font-extrabold tracking-tight">{t(`inside.${id}Title`)}</h3>
                <p className="mt-2 text-muted-foreground">{t(`inside.${id}Text`)}</p>
              </div>
              <Preview />
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="faq-title" className="grid gap-8 md:grid-cols-[1fr_2fr]">
        <h2 id="faq-title" data-reveal="title" className={H2}>{t("faq.title")}</h2>
        <div className="divide-y border-y">
          {FAQ.map((q, i) => (
            <details key={q} data-reveal="up" style={order(i)} className="faq group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 text-lg font-bold transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
                {t(`faq.${q}Q`)}
                <span aria-hidden="true" className="text-2xl font-normal leading-none text-primary transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="max-w-2xl text-pretty pb-6 pr-8 text-muted-foreground">{t(`faq.${q}A`)}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="final-title" className="dark ink relative isolate grid items-center gap-8 overflow-hidden rounded-[2rem] px-6 py-10 text-foreground sm:p-12 md:grid-cols-[1fr_auto] lg:rounded-[2.5rem] lg:px-20 lg:py-16">
        <Aurora tone="ink" className="inset-0" />
        <div>
          <h2 id="final-title" data-reveal="title" className="text-balance text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] sm:text-5xl lg:text-6xl">{t("final.title")}</h2>
          <p className={`${LEAD} mt-5`}>{t("final.text")}</p>
          <TestButton className="mt-8 w-full sm:w-auto" />
        </div>
        <div data-reveal="right" className="mx-auto w-[220px] md:w-[260px] lg:w-[340px]">
          <Image src="/mascot/landing/run.webp" alt="" width={704} height={731} sizes="(min-width: 1024px) 340px, 260px" className="run h-auto w-full" />
          <div aria-hidden="true" className="run-shadow mx-auto mt-1 h-4 w-3/4 bg-[radial-gradient(closest-side,rgb(0_0_0/0.55),transparent)]" />
        </div>
      </section>
    </div>
  );
}

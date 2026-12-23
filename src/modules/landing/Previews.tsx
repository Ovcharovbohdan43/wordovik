import { useLocale, useTranslations } from "next-intl";

const WORDS = ["curious", "improve", "journey"] as const;
/** Invented practice of one week, in percent of the best day. */
const WEEK = [35, 55, 30, 70, 60, 100, 80];
/** 2024-01-01 was a Monday. */
const MONDAY = Date.UTC(2024, 0, 1);

/** Decorative: the text of the card says the same. */
export function WordsPreview() {
  const t = useTranslations("landing.inside.sampleWords");
  return (
    <ul aria-hidden="true" className="mt-auto divide-y border-t">
      {WORDS.map((w, i) => (
        <li key={w} style={{ "--i": i } as React.CSSProperties} className="word-row flex items-baseline justify-between gap-4 py-2.5 last:pb-0">
          <span lang="en" className="text-lg font-bold">{w}</span>
          <span className="text-muted-foreground">{t(w)}</span>
        </li>
      ))}
    </ul>
  );
}

export function WeekPreview() {
  const day = new Intl.DateTimeFormat(useLocale(), { weekday: "short", timeZone: "UTC" });
  return (
    <div aria-hidden="true" className="mt-auto grid grid-cols-7 gap-2 sm:gap-3">
      {WEEK.map((height, i) => (
        <div key={i} className="text-center text-xs text-muted-foreground">
          <div className="flex h-20 items-end">
            <span className={`grow-up w-full rounded-md ${height === 100 ? "bg-primary" : "bg-foreground/20"}`} style={{ height: `${height}%`, "--i": i } as React.CSSProperties} />
          </div>
          <span className="mt-1.5 block">{day.format(MONDAY + i * 86_400_000)}</span>
        </div>
      ))}
    </div>
  );
}

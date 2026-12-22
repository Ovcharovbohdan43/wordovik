import { Fragment } from "react";
import { ArrowDown, ArrowRight, CircleAlert, Info, Lightbulb } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { Block } from "@/content/reference";
import { cn } from "@/lib/utils";

/** Renders **bold** marks; everything else is plain text. */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i} className="font-bold text-foreground">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function Example({ en, translation }: { en: string; translation?: string }) {
  return (
    <div className="border-l-2 border-primary/50 pl-3">
      <div lang="en" className="font-medium">
        {en}
      </div>
      {translation && <div className="text-sm text-muted-foreground">{translation}</div>}
    </div>
  );
}

export async function BlockView({ block }: { block: Block }) {
  const t = await getTranslations("reference.blocks");
  switch (block.type) {
    case "text":
      return block.tone === "plain" ? (
        <p className="leading-relaxed">
          <RichText text={block.text} />
        </p>
      ) : (
        <Callout tone={block.tone} label={t(`tones.${block.tone}`)} text={block.text} />
      );
    case "formulas":
      return (
        <div className="grid gap-3">
          {block.items.map((f, i) => (
            <div key={i} className="grid gap-2 rounded-2xl border bg-card p-4 sm:grid-cols-[150px_1fr] sm:items-start">
              <div className="text-sm font-semibold text-muted-foreground">{f.label}</div>
              <div className="flex flex-col gap-2">
                <code className="w-fit rounded-lg bg-accent px-2.5 py-1 font-mono text-sm font-semibold text-accent-foreground">{f.formula}</code>
                <Example en={f.exampleEn} translation={f.exampleTranslation} />
              </div>
            </div>
          ))}
        </div>
      );
    case "table":
      return (
        <figure className="overflow-hidden rounded-2xl border bg-card">
          <figcaption className="border-b bg-muted/50 px-4 py-2.5 text-sm font-semibold">{block.caption}</figcaption>
          <div className="overflow-x-auto">
            <table className={cn("w-full text-sm", block.headers.length >= 4 ? "min-w-[36rem]" : block.headers.length === 3 && "min-w-[26rem]")}>
              <thead>
                <tr className="border-b">
                  {block.headers.map((h, i) => (
                    <th key={i} scope="col" className="px-3 py-2.5 text-left font-semibold text-muted-foreground sm:px-4">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r} className="border-b last:border-0">
                    {row.map((cell, c) => (
                      <td key={c} className={cn("px-3 py-2.5 align-top sm:px-4", c === 0 && "font-semibold")}>
                        <RichText text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </figure>
      );
    case "examples":
      return (
        <ul className="grid gap-2.5 rounded-2xl border bg-card p-4">
          {block.items.map((ex, i) => (
            <li key={i}>
              <Example en={ex.en} translation={ex.translation} />
            </li>
          ))}
        </ul>
      );
    case "timeline":
      return <Timeline block={block} labels={{ past: t("past"), now: t("now"), future: t("future"), scheme: t("timeline") }} />;
    case "steps":
      return (
        <figure className="rounded-2xl border bg-card p-4">
          <figcaption className="mb-3 font-semibold">{block.title}</figcaption>
          <ol className="flex flex-col">
            {block.steps.map((s, i) => (
              <li key={i} className="flex flex-col">
                <div className="grid gap-2 rounded-xl bg-muted/60 p-3 sm:grid-cols-[1fr_auto_minmax(0,0.9fr)] sm:items-center sm:gap-3">
                  <div className="flex items-start gap-2 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
                    <span>
                      <RichText text={s.condition} />
                    </span>
                  </div>
                  <ArrowRight className="hidden size-4 text-muted-foreground sm:block" aria-hidden="true" />
                  <div>
                    <div lang="en" className="w-fit rounded-lg bg-accent px-2 py-0.5 font-mono text-sm font-semibold text-accent-foreground">
                      {s.result}
                    </div>
                    <div lang="en" className="mt-1 text-sm text-muted-foreground">
                      {s.exampleEn}
                    </div>
                  </div>
                </div>
                {i < block.steps.length - 1 && (
                  <div className="flex items-center gap-1.5 py-1 pl-4 text-xs text-muted-foreground">
                    <ArrowDown className="size-3.5" aria-hidden="true" /> {t("otherwise")}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </figure>
      );
    case "transform":
      return (
        <figure className="rounded-2xl border bg-card p-4">
          <figcaption className="mb-3 font-semibold">{block.title}</figcaption>
          <ul className="grid gap-3">
            {block.items.map((p, i) => (
              <li key={i} className="grid gap-1.5 sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-3">
                <div lang="en" className="rounded-xl bg-muted/60 px-3 py-2 text-sm">
                  {p.from}
                </div>
                <ArrowRight className="mx-auto size-4 rotate-90 text-primary sm:rotate-0" aria-hidden="true" />
                <div lang="en" className="rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground">
                  {p.to}
                </div>
                <p className="text-xs text-muted-foreground sm:col-span-3">
                  <RichText text={p.note} />
                </p>
              </li>
            ))}
          </ul>
        </figure>
      );
  }
}

const TONE = {
  tip: { icon: Lightbulb, className: "border-success/40 bg-success-soft/40 [&_svg]:text-success" },
  warning: { icon: CircleAlert, className: "border-warning/50 bg-warning/10 [&_svg]:text-warning" },
  note: { icon: Info, className: "border-brand-blue/40 bg-brand-blue/10 [&_svg]:text-brand-blue" },
} as const;

function Callout({ tone, label, text }: { tone: keyof typeof TONE; label: string; text: string }) {
  const { icon: Icon, className } = TONE[tone];
  return (
    <aside className={cn("flex gap-3 rounded-2xl border p-4", className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div>
        <div className="text-sm font-bold">{label}</div>
        <p className="mt-0.5 text-sm leading-relaxed">
          <RichText text={text} />
        </p>
      </div>
    </aside>
  );
}

const pos = (v: number) => ((Math.min(10, Math.max(-10, v)) + 10) / 20) * 100;
const COLORS = ["bg-primary", "bg-brand-blue", "bg-success", "bg-warning"];

/** A time axis from the past through "now" to the future, with moments as dots and durations as bars. */
function Timeline({
  block,
  labels,
}: {
  block: Extract<Block, { type: "timeline" }>;
  labels: { past: string; now: string; future: string; scheme: string };
}) {
  return (
    <figure className="rounded-2xl border bg-card p-4" aria-label={`${labels.scheme}: ${block.caption}`}>
      <figcaption className="mb-4 font-semibold">{block.caption}</figcaption>
      <div className="relative mx-2 sm:mx-6">
        <div className="flex flex-col gap-2">
          {block.events.map((e, i) => {
            const start = pos(Math.min(e.start, e.end));
            const end = pos(Math.max(e.start, e.end));
            const point = end - start < 2;
            const anchor = point ? start : (start + end) / 2;
            return (
              <div key={i} className="relative h-9">
                <div
                  className={cn("absolute top-1/2 -translate-y-1/2", point ? "size-3.5 -translate-x-1/2 rounded-full ring-4 ring-card" : "h-2.5 rounded-full", COLORS[i % COLORS.length])}
                  style={point ? { left: `${start}%` } : { left: `${start}%`, width: `${end - start}%` }}
                />
                <span
                  className={cn("absolute top-0 -translate-y-1 whitespace-nowrap text-xs font-semibold", anchor > 70 ? "-translate-x-full" : anchor > 30 && "-translate-x-1/2")}
                  style={{ left: `${anchor}%` }}
                >
                  {e.label}
                </span>
              </div>
            );
          })}
        </div>
        <div className="relative mt-2 h-px bg-border">
          <span className="absolute right-0 top-1/2 size-0 -translate-y-1/2 translate-x-1 border-y-4 border-l-[7px] border-y-transparent border-l-border" />
          <span className="absolute left-1/2 top-1/2 h-6 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded bg-foreground/70" />
        </div>
        <div className="mt-3 grid grid-cols-3 text-xs text-muted-foreground">
          <span>{labels.past}</span>
          <span className="text-center font-bold text-foreground">{labels.now}</span>
          <span className="text-right">{labels.future}</span>
        </div>
      </div>
    </figure>
  );
}

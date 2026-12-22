// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import { tensesByLearningOrder } from "@/modules/tenses/tenses";
import type { ProgressData } from "../types";
import { stepFor } from "./ActivityHeatmap";
import { weakestTense } from "./MistakesChart";
import { cellFill, masteryHint } from "./TenseMap";
import { ProgressView } from "./ProgressView";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});

const days = Array.from({ length: 14 }, (_, i) => ({
  day: `2026-12-${String(7 + i).padStart(2, "0")}`,
  answers: i === 13 ? 8 : i === 12 ? 2 : 0,
  reviews: i === 13 ? 4 : 0,
}));

const data: ProgressData = {
  heatmap: days,
  heatmapStart: "2026-12-07",
  today: "2026-12-20",
  records: { longestStreak: 5, activeDays: 12, bestDay: { day: "2026-12-20", count: 12 }, answers: 40, reviews: 25 },
  tenses: tensesByLearningOrder().map((t) => ({
    tenseId: t.id, name: t.name, group: t.group, aspect: t.aspect,
    attempts: t.id === "past_simple" ? 12 : t.id === "present_perfect" ? 5 : 0,
    accuracy: t.id === "past_simple" ? 0.9 : t.id === "present_perfect" ? 0.4 : null,
    level: t.id === "past_simple" ? "mastered" : t.id === "present_perfect" ? "learning" : "new",
  })),
  mistakes: [{ type: "wrong_tense", count: 6 }, { type: "article", count: 3 }],
  mistakesFrom: 8,
  memory: { fresh: 4, growing: 3, strong: 2, lasting: 1 },
  levels: [
    { level: "A1", total: 1147, seen: 30, learned: 10 },
    { level: "A2", total: 1405, seen: 0, learned: 0 },
    { level: "B1", total: 2446, seen: 0, learned: 0 },
    { level: "B2", total: 2778, seen: 0, learned: 0 },
    { level: "C1", total: 1158, seen: 0, learned: 0 },
  ],
  wordLevel: "A1",
};

const setup = (d: ProgressData) =>
  render(
    <NextIntlClientProvider locale="ru" messages={ru} timeZone="UTC">
      <TooltipProvider>
        <ProgressView data={d} />
      </TooltipProvider>
    </NextIntlClientProvider>,
  );

it("quantizes activity into four steps", () => {
  expect(stepFor(0, 10)).toBe(0);
  expect(stepFor(1, 10)).toBe(1);
  expect(stepFor(5, 10)).toBe(2);
  expect(stepFor(10, 10)).toBe(4);
  expect(stepFor(3, 0)).toBe(0);
});

it("shows records, the calendar, the tense map, mistakes and word memory", () => {
  setup(data);
  const records = screen.getByTestId("records");
  expect(records).toHaveTextContent("5 дней");
  expect(records).toHaveTextContent("Упражнений: 40, слов: 25");
  expect(records).toHaveTextContent("20 декабря");

  const cells = screen.getAllByTestId("heatmap-cell");
  expect(cells).toHaveLength(14);
  expect(cells.at(-1)).toHaveAttribute("data-step", "4");
  expect(cells[0]).toHaveAttribute("data-step", "0");
  expect(screen.getByRole("table", { name: "Дни с занятиями: 2" })).toBeInTheDocument();

  const past = screen.getByTestId("tense-cell-past_simple");
  expect(past).toHaveAttribute("href", "/train?tenses=past_simple");
  expect(past).toHaveTextContent("90");
  expect(past).toHaveTextContent("12 ответов");
  expect(screen.getByTestId("tense-cell-future_perfect")).toHaveTextContent("Не начато");
  expect(screen.getByRole("rowheader", { name: "Прошедшее" })).toBeInTheDocument();

  const mistakes = within(screen.getByTestId("mistakes")).getAllByRole("listitem");
  expect(mistakes[0]).toHaveTextContent("Неверное время");
  expect(mistakes[0]).toHaveTextContent("6 (75");
  expect(screen.getByText(/По последним 8 ошибкам/)).toBeInTheDocument();

  expect(screen.getByTestId("memory")).toHaveTextContent("Надолго");
  expect(within(screen.getByTestId("levels")).getAllByRole("listitem")[0]).toHaveTextContent("Выучено 10, начато 30 из 1");
});

it("explains empty sections for a new learner", () => {
  setup({
    ...data,
    records: { longestStreak: 0, activeDays: 0, bestDay: null, answers: 0, reviews: 0 },
    mistakes: [],
    mistakesFrom: 0,
    memory: { fresh: 0, growing: 0, strong: 0, lasting: 0 },
  });
  expect(screen.getByText(ru.progress.records.noBestDay)).toBeInTheDocument();
  expect(screen.getByText(ru.progress.mistakes.empty)).toBeInTheDocument();
  expect(screen.getByText(ru.progress.words.empty)).toBeInTheDocument();
});

it("points at the weakest started tense with links to train it and read the rule", () => {
  setup(data);
  const weak = screen.getByTestId("weak-spot");
  expect(weak).toHaveTextContent("Present Perfect");
  expect(within(weak).getByRole("link", { name: "Потренировать" })).toHaveAttribute("href", "/train?tenses=present_perfect");
  expect(within(weak).getByRole("link", { name: "Открыть правило" })).toHaveAttribute("href", "/reference/present_perfect");
  expect(weakestTense(data.tenses.map((t) => ({ ...t, level: "mastered" as const })))).toBeNull();
  expect(weakestTense(data.tenses, 6)).toBeNull();
});

it("names a month above the week holding its first day", () => {
  const span = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 10, 23 + i));
    return { day: d.toISOString().slice(0, 10), answers: 0, reviews: 0 };
  });
  setup({ ...data, heatmap: span, today: span.at(-1)!.day });
  expect(screen.getAllByText(/дек/i).length).toBeGreaterThan(0);
  expect(screen.queryByText(/нояб/i)).not.toBeInTheDocument();
});

it("does not let a couple of lucky answers look like mastery", () => {
  expect(cellFill(1, 2)).toBe("color-mix(in oklab, var(--chart-2) 20%, var(--card))");
  expect(cellFill(1, 10)).toBe("color-mix(in oklab, var(--chart-2) 60%, var(--card))");
  expect(cellFill(0, 10)).toBe("color-mix(in oklab, var(--chart-2) 10%, var(--card))");
  expect(masteryHint({ attempts: 2, accuracy: 1, level: "learning" })).toEqual({ kind: "more", count: 8 });
  expect(masteryHint({ attempts: 12, accuracy: 0.5, level: "learning" })).toEqual({ kind: "accuracy" });
  expect(masteryHint({ attempts: 12, accuracy: 0.9, level: "mastered" })).toBeNull();
  expect(masteryHint({ attempts: 0, accuracy: null, level: "new" })).toBeNull();

  setup(data);
  expect(screen.getByTestId("tense-cell-present_perfect")).toHaveTextContent("ещё 5 ответов до оценки");
  expect(screen.getByTestId("tense-cell-past_simple")).not.toHaveTextContent("до оценки");
  expect(screen.getByText(/после 10 ответов с точностью от 80%/)).toBeInTheDocument();
});

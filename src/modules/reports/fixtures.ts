/** Shared test data for weekly reports. */
import type { ReportContent, WeekStats, WeeklyReportView } from "./types";

export const stats: WeekStats = {
  weekStart: "2026-12-07",
  weekEnd: "2026-12-13",
  days: Array.from({ length: 7 }, (_, i) => ({ day: `2026-12-${String(7 + i).padStart(2, "0")}`, answers: i < 3 ? 4 : 0, reviews: i === 0 ? 5 : 0 })),
  activeDays: 3,
  bestRun: 3,
  answers: 12,
  correct: 9,
  previous: { answers: 6, correct: 3 },
  tenses: [
    { tenseId: "past_simple", name: "Past Simple", attempts: 8, correct: 7 },
    { tenseId: "present_perfect", name: "Present Perfect", attempts: 4, correct: 2 },
  ],
  mistakes: [{ type: "auxiliary", count: 2 }],
  mistakeExamples: [{ tenseId: "present_perfect", source: "Я уже поел.", answer: "I already eat.", errorTypes: ["auxiliary"] }],
  words: { reviews: 5, correct: 4, introduced: 3, strong: 1 },
  level: "B1",
};


export const content: ReportContent = {
  headline: "Стабильная неделя",
  summary: "Вы ответили на 12 заданий и верно решили 9.",
  strengths: [{ title: "Past Simple", detail: "7 из 8 верно." }],
  weaknesses: [{ title: "Present Perfect", detail: "Пропущен have.", tip: "Повторите правило Present Perfect." }],
  nextWeek: ["Пять заданий на Present Perfect в день."],
};

export const report: WeeklyReportView = {
  id: "r1",
  weekStart: stats.weekStart,
  weekEnd: stats.weekEnd,
  locale: "ru",
  stats,
  content,
  createdAt: "2026-12-14T09:00:00Z",
};

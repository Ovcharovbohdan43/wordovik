import type { ErrorType } from "@/modules/translation-tenses/schema";

export interface WeekDay {
  day: string;
  answers: number;
  reviews: number;
}

/** Everything the report is written from. Stored with the report and shown next to the text. */
export interface WeekStats {
  weekStart: string;
  weekEnd: string;
  days: WeekDay[];
  activeDays: number;
  /** Longest run of active days inside the week. */
  bestRun: number;
  answers: number;
  correct: number;
  previous: { answers: number; correct: number };
  tenses: { tenseId: string; name: string; attempts: number; correct: number }[];
  mistakes: { type: ErrorType; count: number }[];
  mistakeExamples: { tenseId: string; source: string; answer: string; errorTypes: string[] }[];
  words: { reviews: number; correct: number; introduced: number; strong: number };
  level: string | null;
}

export interface ReportPoint {
  title: string;
  detail: string;
}

export interface ReportContent {
  headline: string;
  summary: string;
  strengths: ReportPoint[];
  weaknesses: (ReportPoint & { tip: string })[];
  nextWeek: string[];
}

export interface WeeklyReportView {
  id: string;
  weekStart: string;
  weekEnd: string;
  locale: string;
  stats: WeekStats;
  content: ReportContent;
  createdAt: string;
}

export interface ReportStatus {
  weekStart: string;
  weekEnd: string;
  /** Enough activity last week for a meaningful report. */
  available: boolean;
  ready: boolean;
  access: boolean;
}

export interface ReportSummary {
  weekStart: string;
  headline: string;
}

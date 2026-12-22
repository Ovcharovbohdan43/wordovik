/** Client-safe shapes for the progress page. */
import type { MasteryLevel } from "@/modules/dashboard/mastery";
import type { TenseAspect, TenseGroup, TenseId } from "@/modules/tenses/tenses";
import type { ErrorType } from "@/modules/translation-tenses/schema";
import type { WordLevel } from "@/modules/words/levels";

export interface HeatmapDay {
  /** UTC day, YYYY-MM-DD. */
  day: string;
  answers: number;
  reviews: number;
}

export interface ProgressRecords {
  longestStreak: number;
  activeDays: number;
  bestDay: { day: string; count: number } | null;
  answers: number;
  reviews: number;
}

export interface TenseCell {
  tenseId: TenseId;
  name: string;
  group: TenseGroup;
  aspect: TenseAspect;
  attempts: number;
  accuracy: number | null;
  level: MasteryLevel;
}

export interface MistakeCount {
  type: ErrorType;
  count: number;
}

export interface MemoryStrength {
  /** Stage 0-1 or never answered: just met. */
  fresh: number;
  /** Stage 2-3: days to a week between reviews. */
  growing: number;
  /** Stage 4-5: two weeks to a month (counted as learned). */
  strong: number;
  /** Stage 6-7: two months and more. */
  lasting: number;
}

export interface LevelCoverage {
  level: WordLevel;
  total: number;
  seen: number;
  learned: number;
}

export interface ProgressData {
  /** Whole weeks (Monday first), oldest first, ending with the current week; days after today are absent. */
  heatmap: HeatmapDay[];
  heatmapStart: string;
  today: string;
  records: ProgressRecords;
  tenses: TenseCell[];
  mistakes: MistakeCount[];
  /** Wrong answers the mistakes were counted from (the latest ones, capped). */
  mistakesFrom: number;
  memory: MemoryStrength;
  levels: LevelCoverage[];
  wordLevel: WordLevel | null;
}

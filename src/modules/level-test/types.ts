import type { GrammarPageId } from "@/modules/grammar/catalog";
import type { CefrLevel } from "./levels";
import type { Skill, TaskKind } from "./skills";

/** One task as the browser sees it: never with the answer. */
export interface LevelTask {
  skill: Skill;
  kind: TaskKind;
  /** Difficulty of the task: decides which fox asks it. */
  level: CefrLevel;
  /** Empty for a dictation. */
  text: string;
  /** Empty when the answer is typed. */
  options: string[];
  given?: string;
  keyword?: string;
  passage?: { title: string; text: string };
  audio?: string;
  /** Title of a longer recording; its questions follow one another. */
  talk?: string;
  /** Asked on top of the plan, because the level is not clear yet. */
  extra: boolean;
}

/** One mistake with everything needed to understand it. */
export interface ReviewItem {
  id: string;
  skill: Skill;
  kind: TaskKind;
  level: CefrLevel;
  text: string;
  given?: string;
  keyword?: string;
  /** null is "I don't know"; undefined in runs that did not save answers. */
  yours?: string | null;
  answer: string;
  /** For a dictation: which words of the answer were heard right. */
  marks?: boolean[];
  topic?: { id: GrammarPageId; name: string };
  gloss?: { ru: string; uk: string };
  passage?: { title: string; text: string };
  proof?: string;
  audio?: string;
  transcript?: string;
  talk?: string;
}

export interface LevelResult {
  level: CefrLevel;
  /** Place on the scale 0..6; the whole part is the level. */
  position: number;
  /** Probability that the level is exactly this one. */
  confidence: number;
  /** null: this skill was not tested. */
  skills: Array<{ skill: Skill; position: number | null; level: CefrLevel | null }>;
  right: number;
  total: number;
  review: ReviewItem[];
}

export interface LevelTestState {
  id: string;
  /** Tasks answered so far. */
  answered: number;
  total: number;
  task: LevelTask | null;
  result: LevelResult | null;
}

/** The browser keeps the token and sends it back with every answer. */
export interface GuestTestState extends LevelTestState {
  token: string;
}

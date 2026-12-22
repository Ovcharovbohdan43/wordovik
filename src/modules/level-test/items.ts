import type { GrammarPageId } from "@/modules/grammar/catalog";
import { GRAMMAR } from "./bank/grammar";
import { CLIPS, type Clip } from "./bank/listening";
import { PASSAGES } from "./bank/reading";
import { TALK_RECORDINGS, TALKS } from "./bank/talks";
import { VOCABULARY } from "./bank/vocabulary";
import { CLOZE, REWRITE } from "./bank/writing";
import { CEFR_LEVELS, type CefrLevel } from "./levels";
import type { Skill, TaskKind } from "./skills";

/** Items that can stand in for each other in the plan of the test. */
export type Pool = "grammar" | "vocabulary" | "passage" | "clip" | "talk" | "dictation" | "cloze" | "rewrite";

export interface LevelItem {
  id: string;
  level: CefrLevel;
  skill: Skill;
  pool: Pool;
  kind: TaskKind;
  /** Question or sentence with a gap; for a dictation, the words to write down. */
  text: string;
  answer: string;
  wrong: readonly string[];
  /** All answers that count when typed. */
  accepted: readonly string[];
  /** Sentence to say another way, and the word that must be used. */
  given?: string;
  keyword?: string;
  passage?: { title: string; text: string };
  /** The recording and exactly what is said in it. */
  clip?: Pick<Clip, "file" | "seconds" | "text">;
  /** A longer recording with several questions. */
  talk?: { title: string };
  /** Questions about one passage or talk: they are asked together. */
  group?: string;
  /** For the review: where to read about it, what it means, what in the text proves it. */
  topic?: GrammarPageId;
  gloss?: { ru: string; uk: string };
  proof?: string;
  /** Item response model, see ability.ts. */
  difficulty: number;
  steepness: number;
  guess: number;
}

/** Chance to hit the right one of four without knowing it ("I don't know" makes it rarer than 1 in 4). */
const GUESS = 0.2;
/** Nobody types the right word by accident, but sometimes a wrong rule gives it. */
const GUESS_TYPED = 0.02;

/**
 * How far below the middle of its level the item sits: a learner in the middle of a level does about four
 * choice items of five there. Recalling a word is harder than recognising it, hence less for typed ones.
 */
const EASE: Record<Pool, number> = { grammar: 0.8, vocabulary: 0.8, passage: 0.8, clip: 0.7, talk: 0.7, cloze: 0.6, rewrite: 0.5, dictation: 0.6 };
/** How sharply an item separates those who are above its level from those below. */
const STEEPNESS: Record<Pool, number> = { grammar: 1.6, vocabulary: 1.5, passage: 1.3, clip: 1.4, talk: 1.3, cloze: 1.6, rewrite: 1.7, dictation: 1.8 };
/** Words per second of calm speech, and how much each extra word per second adds to a clip. */
const CALM_SPEECH = 2.6;
const SPEED_WEIGHT = 0.25;

const slug = (level: CefrLevel) => level.toLowerCase();
type Draft = Omit<LevelItem, "difficulty" | "steepness" | "guess" | "wrong" | "accepted"> & Partial<Pick<LevelItem, "wrong" | "accepted">>;

function make(draft: Draft, harder = 0): LevelItem {
  const { level, pool, kind, answer } = draft;
  return {
    wrong: [],
    accepted: [answer],
    ...draft,
    difficulty: CEFR_LEVELS.indexOf(level) + 0.5 - EASE[pool] + harder,
    steepness: STEEPNESS[pool],
    guess: kind === "choice" ? GUESS : GUESS_TYPED,
  };
}

/** Fast speech is harder at any level; the limits keep one clip from leaving its level. */
const speedPenalty = (clip: Pick<Clip, "seconds" | "text">) => Math.max(-0.2, Math.min(0.4, (clip.text.split(" ").length / Math.max(1, clip.seconds - 0.4) - CALM_SPEECH) * SPEED_WEIGHT));

const levelItems = (level: CefrLevel): LevelItem[] => [
  // The numbers without a prefix are those of the first version of the test: saved runs refer to them.
  ...GRAMMAR[level].map(([text, answer, wrong, topic], i) =>
    make({ id: `${slug(level)}-${i + 1}`, level, skill: "language", pool: "grammar", kind: "choice", text, answer, wrong, topic: topic ?? undefined }),
  ),
  ...VOCABULARY[level].map(([text, answer, wrong, gloss], i) =>
    make({ id: `v-${slug(level)}-${i + 1}`, level, skill: "language", pool: "vocabulary", kind: "choice", text, answer, wrong, gloss }),
  ),
  ...PASSAGES[level].flatMap(({ title, text: body, questions }, i) => {
    const group = `r-${slug(level)}-${i + 1}`;
    const passage = { title, text: body };
    return questions.map((q, n) =>
      make({ id: `${group}-${n + 1}`, level, skill: "reading", pool: "passage", kind: "choice", group, passage, text: q.text, answer: q.answer, wrong: q.wrong, proof: q.proof }),
    );
  }),
  ...CLIPS[level].map((clip) => {
    const base = { id: `l-${clip.file}`, level, skill: "listening" as const, clip };
    return clip.question
      ? make({ ...base, pool: "clip", kind: "choice", ...clip.question }, speedPenalty(clip))
      : make({ ...base, pool: "dictation", kind: "dictation", text: clip.text, answer: clip.text }, speedPenalty(clip));
  }),
  ...TALKS[level].flatMap(({ id, title, questions }) => {
    const clip = TALK_RECORDINGS[id]!;
    return questions.map((q, n) =>
      make({ id: `t-${id}-${n + 1}`, level, skill: "listening", pool: "talk", kind: "choice", group: `t-${id}`, talk: { title }, clip, text: q.text, answer: q.answer, wrong: q.wrong, proof: q.proof }, speedPenalty(clip)),
    );
  }),
  ...CLOZE[level].map(([text, accepted, topic], i) =>
    make({ id: `c-${slug(level)}-${i + 1}`, level, skill: "writing", pool: "cloze", kind: "cloze", text, answer: accepted[0]!, accepted, topic }),
  ),
  ...REWRITE[level].map(([given, text, keyword, accepted, topic], i) =>
    make({ id: `w-${slug(level)}-${i + 1}`, level, skill: "writing", pool: "rewrite", kind: "rewrite", given, text, keyword, answer: accepted[0]!, accepted, topic }),
  ),
];

export const LEVEL_ITEMS: readonly LevelItem[] = CEFR_LEVELS.flatMap(levelItems);

const byId = new Map(LEVEL_ITEMS.map((i) => [i.id, i]));
export const getLevelItem = (id: string) => byId.get(id);

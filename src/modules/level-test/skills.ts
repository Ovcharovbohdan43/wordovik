/** Safe for the browser. items.ts holds the answers and must only be imported on the server. */
export const SKILLS = ["language", "reading", "listening", "writing"] as const;
export type Skill = (typeof SKILLS)[number];
/** What the learner does. `cloze`, `rewrite` and `dictation` are typed. */
export type TaskKind = "choice" | "cloze" | "rewrite" | "dictation";

/** The missing part of a sentence. */
export const GAP = "___";

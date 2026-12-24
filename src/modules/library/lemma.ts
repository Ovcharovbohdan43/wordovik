import type { PartOfSpeech } from "@/modules/words/levels";
import { wordKey } from "./text";

export interface LemmaCandidate {
  lemma: string;
  /** The ending only fits these parts of speech: "evening" is not a form of the adverb "even". */
  pos?: readonly PartOfSpeech[];
}

const forms = (text: string): Record<string, string[]> => {
  const out: Record<string, string[]> = {};
  for (const line of text.trim().split(/\s*;\s*/)) {
    const [base, ...rest] = line.trim().split(/\s+/);
    for (const f of rest) if (f !== base) (out[f] ??= []).push(base!);
  }
  return out;
};

/** base form, then its irregular forms. */
const VERBS = forms(`
be am is are was were been being; have has had having; do does did done; go goes went gone; say said; make made; get got gotten;
know knew known; think thought; take took taken; see saw seen; come came; give gave given; find found; tell told; become became;
show shown; leave left; feel felt; bring brought; begin began begun; keep kept; hold held; write wrote written; stand stood;
hear heard; mean meant; meet met; run ran; pay paid; sit sat; speak spoke spoken; lie lay lain lying; lead led; grow grew grown;
lose lost; fall fell fallen; send sent; build built; understand understood; draw drew drawn; break broke broken; spend spent;
rise rose risen; drive drove driven; buy bought; wear wore worn; choose chose chosen; eat ate eaten; fly flew flown flies;
catch caught; teach taught; sell sold; fight fought; throw threw thrown; sleep slept; win won; forget forgot forgotten; sing sang sung;
drink drank drunk; swim swam swum; ride rode ridden; shake shook shaken; hide hid hidden; steal stole stolen; wake woke woken;
blow blew blown; bend bent; bite bit bitten; feed fed; freeze froze frozen; hang hung; lend lent; light lit; ring rang rung;
seek sought; shine shone; shoot shot; sink sank sunk; stick stuck; strike struck; swear swore sworn; sweep swept; tear tore torn;
weave wove woven; bear bore borne born; beat beaten; bind bound; dig dug; dream dreamt; learn learnt; burn burnt; spin spun;
spring sprang sprung; forgive forgave forgiven; deal dealt; slide slid; die dying; tie tying; prove proven;
undergo underwent undergone; overcome overcame; can could; will would; may might; shall should`);

const NOUNS = forms(`
man men; woman women; child children; person people; foot feet; tooth teeth; mouse mice; goose geese; life lives; wife wives;
knife knives; leaf leaves; half halves; shelf shelves; wolf wolves; loaf loaves; self selves; thief thieves; phenomenon phenomena;
nucleus nuclei; crisis crises; analysis analyses; hypothesis hypotheses; datum data`);

const COMPARISON: Record<string, string[]> = {
  better: ["good", "well"], best: ["good", "well"], worse: ["bad"], worst: ["bad"], more: ["much", "many"], most: ["much", "many"],
  less: ["little"], least: ["little"], further: ["far"], furthest: ["far"], farther: ["far"], farthest: ["far"],
};

const PRONOUNS: Record<string, string> = {
  me: "I", him: "he", them: "they", us: "we", an: "a", these: "this", those: "that",
};

const NEGATIONS: Record<string, string> = { "can't": "can", "won't": "will", "shan't": "shall", cannot: "can" };

const NOUN_OR_VERB = ["noun", "verb"] as const;
const VERB = ["verb"] as const;
const COMPARED = ["adjective", "adverb"] as const;

/** Takes off a contraction or a possessive: don't -> do, we'll -> we, station's -> station. */
function uncontract(word: string): string {
  return NEGATIONS[word] ?? word.replace(/n't$/, "").replace(/'(?:s|re|ve|ll|d|m)$/, "");
}

/** Bases after an -ed, -ing, -er or -est ending: stopped -> stop, making -> make, tried -> try. */
function stems(root: string): string[] {
  const out = [root, `${root}e`];
  if (/([b-df-hj-np-tv-z])\1$/.test(root)) out.push(root.slice(0, -1));
  if (root.endsWith("i")) out.push(`${root.slice(0, -1)}y`);
  return out;
}

/**
 * Dictionary forms a word in a text may come from, most likely first. Guesses are fine: the caller keeps
 * only those that are in the dictionary.
 */
export function lemmaCandidates(form: string): LemmaCandidate[] {
  const word = uncontract(wordKey(form));
  const found: LemmaCandidate[] = [];
  const add = (lemma: string, pos?: readonly PartOfSpeech[]) => {
    if (!found.some((c) => c.lemma === lemma && c.pos === pos)) found.push({ lemma, pos });
  };
  for (const lemma of VERBS[word] ?? []) add(lemma);
  for (const lemma of NOUNS[word] ?? []) add(lemma, ["noun"]);
  add(word === "i" ? "I" : word);
  if (PRONOUNS[word]) add(PRONOUNS[word]);
  for (const lemma of COMPARISON[word] ?? []) add(lemma);

  const cut = (ending: string, min = 3) => (word.endsWith(ending) && word.length - ending.length >= min ? word.slice(0, -ending.length) : null);
  if (!/(?:ss|us|is)$/.test(word)) {
    const ies = cut("ies", 2);
    if (ies) add(`${ies}y`, NOUN_OR_VERB);
    const es = cut("es", 2);
    if (es && /(?:s|x|z|ch|sh|o)$/.test(es)) add(es, NOUN_OR_VERB);
    const s = cut("s");
    if (s) add(s, NOUN_OR_VERB);
  }
  for (const ending of ["ed", "ing"]) {
    const root = cut(ending, 2);
    if (root) for (const lemma of stems(root)) add(lemma, VERB);
  }
  for (const ending of ["er", "est"]) {
    const root = cut(ending, 2);
    if (root) for (const lemma of stems(root)) add(lemma, COMPARED);
  }
  return found;
}

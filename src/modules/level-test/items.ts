import type { CefrLevel } from "./levels";

export interface LevelItem {
  id: string;
  level: CefrLevel;
  /** English sentence with one gap. */
  text: string;
  answer: string;
  wrong: readonly [string, string, string];
}

export const GAP = "___";

type Row = readonly [text: string, answer: string, ...wrong: [string, string, string]];

/**
 * Written by hand: one typical grammar point of the level each, with exactly one possible answer.
 * Variants that are right in some kind of English (American subjunctive, mixed conditionals) are left out.
 */
const ROWS: Record<CefrLevel, readonly Row[]> = {
  A1: [
    ["She ___ a doctor.", "is", "are", "am", "be"],
    ["I ___ coffee every morning.", "drink", "drinks", "drinking", "am drink"],
    ["There ___ two cats in the garden.", "are", "is", "be", "has"],
    ["He ___ like fish.", "doesn't", "don't", "isn't", "not"],
    ["___ you speak English?", "Can", "Are", "Does", "Is"],
    ["This is my brother. ___ name is Tom.", "His", "He", "Him", "Her"],
    ["I have ___ apple in my bag.", "an", "a", "two", "many"],
    ["Look! It ___.", "is raining", "raining", "rain", "are raining"],
  ],
  A2: [
    ["We ___ to the beach yesterday.", "went", "go", "have gone", "gone"],
    ["This bag is ___ than that one.", "cheaper", "cheap", "cheapest", "more cheap"],
    ["How ___ water do you drink every day?", "much", "many", "few", "lot"],
    ["She ___ TV when I came home.", "was watching", "is watching", "watches", "has watched"],
    ["I'm going ___ a new phone next week.", "to buy", "buy", "bought", "to buying"],
    ["You ___ smoke in the hospital. It is not allowed.", "mustn't", "don't have to", "needn't", "should"],
    ["Have you ever ___ sushi?", "eaten", "ate", "eat", "eating"],
    ["My birthday is ___ May.", "in", "on", "at", "to"],
  ],
  B1: [
    ["I have lived here ___ 2015.", "since", "for", "from", "during"],
    ["If it rains tomorrow, we ___ at home.", "will stay", "stayed", "would stay", "had stayed"],
    ["This bridge ___ in 1932.", "was built", "built", "is built", "has been built"],
    ["The man ___ lives next door is a pilot.", "who", "which", "whose", "whom"],
    ["He told me that he ___ ill the week before.", "had been", "has been", "is", "will be"],
    ["I used to ___ football when I was a child.", "play", "playing", "played", "plays"],
    ["How long ___ English? Since 2020.", "have you been learning", "are you learning", "do you learn", "did you learn"],
    ["He is good ___ solving problems.", "at", "in", "on", "for"],
  ],
  B2: [
    ["If you ___ me earlier, I would have helped you.", "had called", "have called", "would call", "call"],
    ["By the time we arrived, the film ___.", "had already started", "has already started", "already starts", "will already start"],
    ["I wish I ___ speak Italian.", "could", "can", "will", "may"],
    ["She suggested ___ a taxi.", "taking", "to take", "to taking", "took"],
    ["He must ___ the keys at home: they are not in his bag.", "have left", "left", "had left", "be left"],
    ["I'm not used to ___ up so early.", "getting", "get", "got", "gets"],
    ["___ the bad weather, the match went ahead.", "Despite", "Although", "However", "Even"],
    ["I had my car ___ last week.", "repaired", "repair", "to repair", "repairs"],
  ],
  C1: [
    ["Hardly ___ the house when it started to rain.", "had I left", "I had left", "I left", "have I left"],
    ["It's high time you ___ to bed.", "went", "will go", "have gone", "are going"],
    ["I'd rather you ___ anyone about this.", "didn't tell", "won't tell", "haven't told", "not telling"],
    ["The committee recommended that he ___ immediately.", "resign", "to resign", "resigning", "has resigned"],
    ["___ I known about the delay, I would have taken the train.", "Had", "If", "Have", "Should"],
    ["Not only ___ late, but he also forgot the documents.", "was he", "he was", "did he", "he did"],
    ["She denied ___ the money.", "having taken", "to take", "to have taken", "take"],
    ["The manager insisted on ___ informed about every change.", "being", "be", "to be", "been"],
  ],
  C2: [
    ["Little ___ that the decision would change his life.", "did he know", "he knew", "he did know", "has he known"],
    ["Were it not ___ your help, I would have given up.", "for", "of", "with", "to"],
    ["So ___ the noise that we could not hear each other.", "loud was", "was loud", "loud it was", "it was loud"],
    ["Try as he ___, he could not open the door.", "might", "must", "ought", "shall"],
    ["Come what ___, we will finish on time.", "may", "will", "can", "must"],
    ["The deal fell ___ at the last moment because nobody would pay for it.", "through", "out", "off", "down"],
    ["I would ___ have stayed at home than gone to that party.", "sooner", "better", "prefer", "earlier"],
    ["___ he to apologise, I might forgive him.", "Were", "Had", "If", "Should"],
  ],
};

export const LEVEL_ITEMS: readonly LevelItem[] = Object.entries(ROWS).flatMap(([level, rows]) =>
  rows.map(([text, answer, ...wrong], i) => ({ id: `${level.toLowerCase()}-${i + 1}`, level: level as CefrLevel, text, answer, wrong })),
);

const byId = new Map(LEVEL_ITEMS.map((i) => [i.id, i]));
export const getLevelItem = (id: string) => byId.get(id);

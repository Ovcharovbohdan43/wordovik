import type { GrammarPageId } from "@/modules/grammar/catalog";
import type { CefrLevel } from "../levels";

export type GrammarRow = readonly [text: string, answer: string, wrong: readonly [string, string, string], topic: GrammarPageId | null];

/**
 * Written by hand: one typical grammar point of the level each, with exactly one possible answer.
 * Variants that are right in some kind of English (American subjunctive, mixed conditionals) are left out.
 */
export const GRAMMAR: Record<CefrLevel, readonly GrammarRow[]> = {
  A1: [
    ["She ___ a doctor.", "is", ["are", "am", "be"], "to_be"],
    ["I ___ coffee every morning.", "drink", ["drinks", "drinking", "am drink"], "present_simple"],
    ["There ___ two cats in the garden.", "are", ["is", "be", "has"], "there_is_there_are"],
    ["He ___ like fish.", "doesn't", ["don't", "isn't", "not"], "present_simple"],
    ["___ you speak English?", "Can", ["Are", "Does", "Is"], "can_cant"],
    ["This is my brother. ___ name is Tom.", "His", ["He", "Him", "Her"], "pronouns"],
    ["I have ___ apple in my bag.", "an", ["a", "two", "many"], "articles_basics"],
    ["Look! It ___.", "is raining", ["raining", "rain", "are raining"], "present_continuous"],
  ],
  A2: [
    ["We ___ to the beach yesterday.", "went", ["go", "have gone", "gone"], "past_simple"],
    ["This bag is ___ than that one.", "cheaper", ["cheap", "cheapest", "more cheap"], "comparison_of_adjectives"],
    ["How ___ water do you drink every day?", "much", ["many", "few", "lot"], "quantifiers"],
    ["She ___ TV when I came home.", "was watching", ["is watching", "watches", "has watched"], "past_continuous"],
    ["I'm going ___ a new phone next week.", "to buy", ["buy", "bought", "to buying"], "be_going_to"],
    ["You ___ smoke in the hospital. It is not allowed.", "mustn't", ["don't have to", "needn't", "should"], "must_have_to_should"],
    ["Have you ever ___ sushi?", "eaten", ["ate", "eat", "eating"], "present_perfect"],
    ["My birthday is ___ May.", "in", ["on", "at", "to"], "prepositions_place_time"],
  ],
  B1: [
    ["I have lived here ___ 2015.", "since", ["for", "from", "during"], "past_simple_vs_present_perfect"],
    ["If it rains tomorrow, we ___ at home.", "will stay", ["stayed", "would stay", "had stayed"], "zero_first_conditional"],
    ["This bridge ___ in 1932.", "was built", ["built", "is built", "has been built"], "passive_voice_basics"],
    ["The man ___ lives next door is a pilot.", "who", ["which", "whose", "whom"], "relative_clauses"],
    ["He told me that he ___ ill the week before.", "had been", ["has been", "is", "will be"], "past_perfect"],
    ["I used to ___ football when I was a child.", "play", ["playing", "played", "plays"], "used_to_would"],
    ["How long ___ English? Since 2020.", "have you been learning", ["are you learning", "do you learn", "did you learn"], "present_perfect_continuous"],
    ["He is good ___ solving problems.", "at", ["in", "on", "for"], "verb_patterns_basic"],
  ],
  B2: [
    ["If you ___ me earlier, I would have helped you.", "had called", ["have called", "would call", "call"], "third_mixed_conditionals"],
    ["By the time we arrived, the film ___.", "had already started", ["has already started", "already starts", "will already start"], "past_perfect"],
    ["I wish I ___ speak Italian.", "could", ["can", "will", "may"], "wish_if_only"],
    ["She suggested ___ a taxi.", "taking", ["to take", "to taking", "took"], "verb_patterns_advanced"],
    ["He must ___ the keys at home: they are not in his bag.", "have left", ["left", "had left", "be left"], "modal_perfect"],
    ["I'm not used to ___ up so early.", "getting", ["get", "got", "gets"], "used_to_would"],
    ["___ the bad weather, the match went ahead.", "Despite", ["Although", "However", "Even"], "discourse_markers"],
    ["I had my car ___ last week.", "repaired", ["repair", "to repair", "repairs"], "causative"],
  ],
  C1: [
    ["Hardly ___ the house when it started to rain.", "had I left", ["I had left", "I left", "have I left"], "inversion"],
    ["It's high time you ___ to bed.", "went", ["will go", "have gone", "are going"], "subjunctive"],
    ["I'd rather you ___ anyone about this.", "didn't tell", ["won't tell", "haven't told", "not telling"], "wish_if_only"],
    ["The committee recommended that he ___ immediately.", "resign", ["to resign", "resigning", "has resigned"], "subjunctive"],
    ["___ I known about the delay, I would have taken the train.", "Had", ["If", "Have", "Should"], "conditionals_without_if"],
    ["Not only ___ late, but he also forgot the documents.", "was he", ["he was", "did he", "he did"], "inversion"],
    ["She denied ___ the money.", "having taken", ["to take", "to have taken", "take"], "verb_patterns_advanced"],
    ["The manager insisted on ___ informed about every change.", "being", ["be", "to be", "been"], "verb_patterns_advanced"],
  ],
  C2: [
    ["Little ___ that the decision would change his life.", "did he know", ["he knew", "he did know", "has he known"], "inversion"],
    ["Were it not ___ your help, I would have given up.", "for", ["of", "with", "to"], "conditionals_without_if"],
    ["So ___ the noise that we could not hear each other.", "loud was", ["was loud", "loud it was", "it was loud"], "inversion"],
    ["Try as he ___, he could not open the door.", "might", ["must", "ought", "shall"], "fixed_grammatical_expressions"],
    ["Come what ___, we will finish on time.", "may", ["will", "can", "must"], "fixed_grammatical_expressions"],
    ["The deal fell ___ at the last moment because nobody would pay for it.", "through", ["out", "off", "down"], null],
    ["I would ___ have stayed at home than gone to that party.", "sooner", ["better", "prefer", "earlier"], "fixed_grammatical_expressions"],
    ["___ he to apologise, I might forgive him.", "Were", ["Had", "If", "Should"], "conditionals_without_if"],
  ],
};

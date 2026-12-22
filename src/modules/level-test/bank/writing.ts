import type { GrammarPageId } from "@/modules/grammar/catalog";
import type { CefrLevel } from "../levels";

/** One missing word to type. The first accepted word is the one shown as the answer. */
export type ClozeRow = readonly [text: string, accepted: readonly string[], topic: GrammarPageId];
/** The same meaning said another way, with a word that must be used. */
export type RewriteRow = readonly [given: string, text: string, keyword: string, accepted: readonly string[], topic: GrammarPageId];

export const CLOZE: Record<CefrLevel, readonly ClozeRow[]> = {
  A1: [
    ["My sister ___ a teacher. She works at a school.", ["is"], "to_be"],
    ["I get up ___ seven o'clock every day.", ["at", "around", "about", "before", "after", "by"], "prepositions_place_time"],
    ["___ is your name? My name is Anna.", ["What"], "question_words"],
    ["I like tea, but I ___ like coffee.", ["don't"], "present_simple"],
  ],
  A2: [
    ["I ___ not go to work last Friday because I was ill.", ["did", "could"], "past_simple"],
    ["He is taller ___ his father.", ["than"], "comparison_of_adjectives"],
    ["There isn't ___ milk in the fridge, so we need to buy some.", ["any", "much", "enough"], "quantifiers"],
    ["It's cold. ___ you like a cup of tea?", ["Would"], "verb_patterns_basic"],
  ],
  B1: [
    ["I haven't seen him ___ we left school.", ["since"], "present_perfect"],
    ["My phone was stolen ___ a man on a bike.", ["by"], "passive_voice_basics"],
    ["If I ___ you, I would talk to her.", ["were", "was"], "second_conditional"],
    ["This is the house ___ I was born.", ["where"], "relative_clauses"],
  ],
  B2: [
    ["I'd rather stay at home ___ go out tonight.", ["than"], "verb_patterns_advanced"],
    ["She spoke quietly so ___ not to wake the baby.", ["as"], "discourse_markers"],
    ["He was accused ___ stealing the money.", ["of"], "verb_patterns_advanced"],
    ["In ___ of the rain, we had a great day.", ["spite"], "discourse_markers"],
  ],
  C1: [
    ["No sooner had we sat down ___ the phone rang.", ["than"], "inversion"],
    ["Under no circumstances ___ you open this door.", ["should", "must", "may", "can", "could", "shall", "will"], "inversion"],
    ["It was not ___ I got home that I noticed my wallet was missing.", ["until", "till"], "cleft_sentences"],
    ["She acts as ___ she owned the place.", ["if", "though"], "subjunctive"],
  ],
  C2: [
    ["Be that ___ it may, we still have to decide today.", ["as"], "fixed_grammatical_expressions"],
    ["___ be it from me to criticise, but the plan has a few gaps.", ["Far"], "fixed_grammatical_expressions"],
    ["He is a genius, ___ a rather difficult one.", ["albeit", "if", "though", "although", "but"], "discourse_markers"],
    ["The company is, to all intents ___ purposes, bankrupt.", ["and"], "fixed_grammatical_expressions"],
  ],
};

export const REWRITE: Record<CefrLevel, readonly RewriteRow[]> = {
  A1: [
    ["He is happy.", "He ___ happy.", "NOT", ["is not", "isn't", "'s not"], "to_be"],
    ["She works in a bank.", "___ in a bank?", "DOES", ["Does she work"], "present_simple"],
    ["This bag belongs to Ann.", "This is ___ bag.", "ANN", ["Ann's"], "pronouns"],
    ["You can swim.", "___ swim?", "CAN", ["Can you"], "can_cant"],
  ],
  A2: [
    ["My bag is bigger than yours.", "Your bag isn't as ___ mine.", "BIG", ["big as"], "comparison_of_adjectives"],
    ["We plan to visit Rome in May.", "We ___ Rome in May.", "GOING", ["are going to visit", "'re going to visit", "are going to see", "'re going to see"], "be_going_to"],
    ["It is not necessary to pay.", "You ___ pay.", "HAVE", ["don't have to"], "must_have_to_should"],
    ["No other film is as interesting as this one.", "This is the ___ film.", "MOST", ["most interesting"], "comparison_of_adjectives"],
  ],
  B1: [
    ["They built this school in 1990.", "This school ___ in 1990.", "WAS", ["was built", "was built by them"], "passive_voice_basics"],
    ["\u201cI am hungry,\u201d said Tom.", "Tom said that ___ hungry.", "HE", ["he was"], "reported_speech"],
    ["I started working here three years ago.", "I ___ here for three years.", "BEEN", ["have been working", "'ve been working", "have been", "'ve been"], "present_perfect_continuous"],
    ["When I was young, I played tennis, but I don't now.", "I ___ tennis when I was young.", "USED", ["used to play"], "used_to_would"],
  ],
  B2: [
    ["I didn't study, so I failed the exam.", "If I ___, I would have passed the exam.", "STUDIED", ["had studied", "'d studied", "had studied more", "had studied harder", "had only studied"], "third_mixed_conditionals"],
    ["I'm sorry I said that.", "I wish I ___ that.", "SAID", ["hadn't said", "had never said", "'d never said", "'d not said"], "wish_if_only"],
    ["A mechanic repaired my car yesterday.", "I ___ yesterday.", "HAD", ["had my car repaired", "had my car repaired by a mechanic"], "causative"],
    ["Perhaps she missed the train.", "She ___ the train.", "MIGHT", ["might have missed"], "modal_perfect"],
  ],
  C1: [
    ["I have never seen such a mess.", "Never ___ such a mess.", "SEEN", ["have I seen", "have I ever seen", "before have I seen"], "inversion"],
    ["I understood the problem only later.", "Only later ___ the problem.", "DID", ["did I understand"], "inversion"],
    ["People believe that he lives abroad.", "He ___ abroad.", "BELIEVED", ["is believed to live", "is believed to be living", "'s believed to live", "'s believed to be living"], "passive_voice_advanced"],
    ["Because he was tired, he went to bed.", "___, he went to bed.", "BEING", ["Being tired"], "participle_clauses"],
  ],
  C2: [
    ["If you need any help, please call me.", "___ any help, please call me.", "SHOULD", ["Should you need", "Should you require", "Should you want"], "conditionals_without_if"],
    ["If she hadn't helped us, we would have lost.", "But ___ help, we would have lost.", "FOR", ["for her"], "conditionals_without_if"],
    ["However hard he tries, he can't win.", "Try ___, he can't win.", "AS", ["as he might", "as he may", "as he will", "as hard as he might", "as hard as he may"], "fixed_grammatical_expressions"],
    ["The film was so good that we watched it twice.", "So ___ that we watched it twice.", "WAS", ["good was the film", "good was it"], "inversion"],
  ],
};

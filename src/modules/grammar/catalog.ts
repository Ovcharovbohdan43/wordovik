import { isTenseId, type TenseId } from "@/modules/tenses/tenses";

/** CEFR levels the grammar reference is split into. */
export const GRAMMAR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type GrammarLevel = (typeof GRAMMAR_LEVELS)[number];

/** Topics with an article of their own (src/content/reference/{locale}/topics/{id}.json). */
export const TOPIC_IDS = [
  // A1
  "to_be",
  "word_order",
  "nouns_plural_countable",
  "articles_basics",
  "pronouns",
  "there_is_there_are",
  "can_cant",
  "imperative",
  "prepositions_place_time",
  "question_words",
  // A2
  "be_going_to",
  "future_forms",
  "comparison_of_adjectives",
  "adverbs",
  "quantifiers",
  "must_have_to_should",
  "verb_patterns_basic",
  "zero_first_conditional",
  "prepositions_movement",
  "subject_object_questions",
  // B1
  "past_simple_vs_present_perfect",
  "passive_voice_basics",
  "second_conditional",
  "modals_of_probability",
  "used_to_would",
  "relative_clauses",
  "reported_speech",
  "question_tags",
  // B2
  "narrative_and_future_tenses",
  "third_mixed_conditionals",
  "wish_if_only",
  "passive_voice_advanced",
  "modal_perfect",
  "verb_patterns_advanced",
  "causative",
  // C1
  "inversion",
  "cleft_sentences",
  "participle_clauses",
  "subjunctive",
  "discourse_markers",
  "ellipsis_substitution",
  // C2
  "conditionals_without_if",
  "punctuation_and_syntax",
  "registers",
  "articles_advanced",
  "fixed_grammatical_expressions",
] as const;

export type TopicId = (typeof TOPIC_IDS)[number];

/** Anything the reference links to: a tense page or a topic article. Both live at /reference/{id}. */
export type GrammarPageId = TopicId | TenseId;

export interface CatalogEntry {
  id: GrammarPageId;
  kind: "tense" | "topic";
  level: GrammarLevel;
  /** English title, the same in every locale. */
  name: string;
  /** What the article covers (English). Drives content generation and is not shown to learners. */
  scope: string;
}

const tense = (id: TenseId, level: GrammarLevel, name: string): CatalogEntry => ({ id, kind: "tense", level, name, scope: "" });
const topic = (id: TopicId, level: GrammarLevel, name: string, scope: string): CatalogEntry => ({ id, kind: "topic", level, name, scope });

/** Ordered within each level: the order a learner should read them in. */
export const CATALOG: readonly CatalogEntry[] = [
  // A1: building the simplest sentences about yourself and the world around.
  topic("to_be", "A1", "The verb to be", "am/is/are in the present: affirmative, negative, questions, short answers, contractions; was/were only mentioned as a preview. Why Russian/Ukrainian speakers drop it (no 'is' in 'Я студент'). Uses: name, age, job, origin, feelings, location."),
  topic("word_order", "A1", "Basic word order", "Fixed English word order S + V + O + place + time; why it cannot be free as in Russian/Ukrainian; position of adverbs of frequency (always, usually, never); questions with inversion and auxiliaries as a preview."),
  topic("nouns_plural_countable", "A1", "Nouns: plural, countable and uncountable", "Regular plurals (-s, -es, -ies, -ves) with spelling and pronunciation rules (/s/, /z/, /iz/); irregular plurals (man/men, child/children, mouse/mice, sheep); countable vs uncountable nouns (water, money, advice, information, furniture), units (a piece of, a bottle of)."),
  topic("articles_basics", "A1", "Articles: a/an, the, zero article", "a vs an by sound (an hour, a university); first mention vs known thing; the for unique things; zero article with plural/uncountable in general meaning, meals, languages, sports, most countries and cities; common set phrases (go to school, at home, by bus)."),
  topic("pronouns", "A1", "Pronouns: personal, object, possessive, demonstrative", "Subject pronouns (I, you, he...), object pronouns (me, him...), possessive adjectives (my, your...) and possessive pronouns (mine, yours...), demonstratives this/that/these/those by distance and number; it for things and animals; why 'his/her' depends on the owner, not the object."),
  topic("there_is_there_are", "A1", "There is / There are", "Saying that something exists or is located somewhere; agreement with the first noun; negative (there isn't / there aren't any / there is no), questions and short answers; how it differs from 'It is'; word order compared with Russian/Ukrainian 'На столе есть книга'."),
  tense("present_simple", "A1", "Present Simple"),
  tense("present_continuous", "A1", "Present Continuous"),
  topic("can_cant", "A1", "Can / can't", "Ability and possibility, permission and requests (Can I...? Can you...?); form: no -s, no 'to', no do/does; negative cannot/can't; questions and short answers; could as past ability preview."),
  topic("imperative", "A1", "Imperative and Let's", "Commands, instructions, advice, warnings: base verb; negative Don't; politeness with please; Let's / Let's not for suggestions; typical classroom and travel phrases."),
  topic("prepositions_place_time", "A1", "Prepositions of place and time", "Place: in, on, at, under, next to, between, behind, in front of, opposite. Time: at (clock times, at night, at the weekend), on (days, dates), in (months, years, seasons, parts of day); no preposition before this/next/last/every."),
  topic("question_words", "A1", "Question words", "What, Where, When, Who, Why, How, Which, Whose and How much/many/old/long/often; word order in wh-questions with be and with do/does; answers to Why with because."),

  // A2: talking about the past and plans, comparing things.
  tense("past_simple", "A2", "Past Simple"),
  tense("past_continuous", "A2", "Past Continuous"),
  tense("future_simple", "A2", "Future Simple (will)"),
  topic("be_going_to", "A2", "To be going to", "Intentions and plans already decided; predictions based on present evidence (Look at those clouds, it's going to rain); form with am/is/are, negatives and questions; gonna in speech."),
  topic("future_forms", "A2", "Will, going to or Present Continuous for the future", "Choosing the future form: will for instant decisions, promises, offers, opinions (I think...); going to for intentions and evidence-based predictions; Present Continuous for fixed arrangements with time and place; Present Simple for timetables. A decision chart is essential."),
  topic("comparison_of_adjectives", "A2", "Comparison of adjectives", "Comparative and superlative: -er/-est vs more/most by syllables, spelling (bigger, happier), irregular good/bad/far, than, the ... in/of, as ... as, not as ... as, less/least."),
  topic("adverbs", "A2", "Adverbs of manner and frequency", "Forming adverbs with -ly and spelling, irregular (fast, hard, well), adjective vs adverb after verbs (look good vs play well), hard vs hardly; adverbs of frequency and their position (before main verb, after be)."),
  topic("quantifiers", "A2", "Quantifiers: some, any, much, many, a lot of, a few, a little", "some/any in affirmatives, negatives, questions, offers; much/many with uncountable/countable; a lot of; a few/a little vs few/little; How much/How many; no and none."),
  topic("must_have_to_should", "A2", "Must, have to, should", "Obligation: must (speaker's rule) vs have to (external rule); mustn't (prohibition) vs don't have to (no necessity), a key contrast; should/shouldn't for advice; had to as the past of both."),
  topic("verb_patterns_basic", "A2", "Verb + -ing or to + infinitive (basics)", "Verbs followed by -ing (like, love, hate, enjoy, finish, mind), by to-infinitive (want, need, decide, hope, plan, would like), would like to vs like -ing; -ing after prepositions."),
  topic("zero_first_conditional", "A2", "Zero and First Conditional", "Zero: If + Present Simple, Present Simple for facts and general truths. First: If + Present Simple, will + V for real future conditions; no will after if, when, as soon as, unless; comma rule."),
  topic("prepositions_movement", "A2", "Prepositions of movement", "to, into, out of, onto, off, across, through, along, past, over, under, up, down, towards; go to vs go home; arrive in/at; get in/out of a car vs on/off a bus."),
  topic("subject_object_questions", "A2", "Subject and object questions", "Who called you? vs Who did you call?; no do/does/did when asking about the subject; What happened?; Which/Whose questions; typical mistakes."),

  // B1: from simple phrases to complex sentences.
  tense("present_perfect", "B1", "Present Perfect"),
  topic("past_simple_vs_present_perfect", "B1", "Past Simple or Present Perfect", "Finished time vs unfinished time/result now; markers for each (yesterday, ago, in 2010 vs just, already, yet, ever, never, so far, this week); for/since; been vs gone; American usage note. A timeline and a decision chart are essential."),
  tense("present_perfect_continuous", "B1", "Present Perfect Continuous"),
  tense("past_perfect", "B1", "Past Perfect"),
  topic("passive_voice_basics", "B1", "Passive voice: basics", "Why and when the passive is used; be + V3 in Present Simple, Past Simple, Future Simple, Present Perfect; by + agent and when to omit it; turning active into passive (transformation scheme)."),
  topic("second_conditional", "B1", "Second Conditional", "If + Past Simple, would + V for imaginary present or unlikely future; If I were you for advice; was/were; could/might in the result; first vs second conditional by probability."),
  topic("modals_of_probability", "B1", "Modals of probability: may, might, could, must, can't", "Degrees of certainty about the present and future: must (almost sure yes), may/might/could (possible), can't (almost sure no); a certainty scale scheme; might not vs can't."),
  topic("used_to_would", "B1", "Used to and would for past habits", "used to + V for past habits and states, didn't use to, did you use to; would only for repeated actions, not states; be/get used to + -ing contrasted (a common confusion)."),
  topic("relative_clauses", "B1", "Relative clauses", "who, which, that, where, whose, when; defining clauses; omitting the pronoun when it is the object; prepositions at the end (the city I live in); commas only with non-defining clauses (intro)."),
  topic("reported_speech", "B1", "Reported speech", "Reporting statements with say/tell; backshift of tenses (scheme from direct to reported), changes of pronouns and time/place words (now, today, here); reported questions without inversion with if/whether; reported commands with tell/ask + to."),
  topic("question_tags", "B1", "Question tags", "Positive sentence with negative tag and vice versa; tags with auxiliaries and be, I am / aren't I, Let's / shall we, imperatives / will you; intonation rising vs falling."),

  // B2: naturalness, nuance, precision.
  tense("past_perfect_continuous", "B2", "Past Perfect Continuous"),
  tense("future_continuous", "B2", "Future Continuous"),
  tense("future_perfect", "B2", "Future Perfect"),
  tense("future_perfect_continuous", "B2", "Future Perfect Continuous"),
  topic("narrative_and_future_tenses", "B2", "Tenses in context: narratives and the future", "Combining Past Simple, Past Continuous, Past Perfect and Past Perfect Continuous in a story (timeline); future in context: will, going to, Future Continuous, Future Perfect, Future Perfect Continuous compared with one situation; choosing by viewpoint in time."),
  topic("third_mixed_conditionals", "B2", "Third and mixed conditionals", "Third: If + Past Perfect, would have + V3 for regrets and imaginary past; mixed: past condition with present result and present condition with past result; overview table of all conditional types."),
  topic("wish_if_only", "B2", "I wish / If only", "Wishes about the present (wish + Past Simple), about the past (wish + Past Perfect), complaints about others' behaviour (wish + would); If only as a stronger form; I wish I could; difference from hope."),
  topic("passive_voice_advanced", "B2", "Passive voice: all tenses, modals, impersonal", "Passive in continuous and perfect tenses, with modals (must be done, should have been done), passive infinitive and gerund, verbs with two objects, get-passive; impersonal passive: It is said that... / He is said to... / He is believed to have..."),
  topic("modal_perfect", "B2", "Modal verbs in the past: must have, can't have, should have", "Deductions about the past: must have / can't have / might have / could have + V3; criticism and regret: should have / shouldn't have; needn't have vs didn't need to; could have as unrealised possibility."),
  topic("verb_patterns_advanced", "B2", "Gerund or infinitive: verbs that change meaning", "stop, remember, forget, try, regret, mean, go on, need: meaning with -ing vs to-infinitive with paired examples; verbs with object + infinitive (want someone to); make/let + bare infinitive."),
  topic("causative", "B2", "Causative: have / get something done", "have something done for services, get something done (more informal, effort), negative experiences (had my bag stolen); have someone do / get someone to do; forms in different tenses."),

  // C1: expressiveness, academic and business style.
  topic("inversion", "C1", "Inversion for emphasis", "Inversion after negative and limiting adverbials: Never have I..., Rarely, Seldom, Not only... but also, Hardly/Scarcely... when, No sooner... than, Only then/Only after, Under no circumstances, Little did I know; form with auxiliaries; register."),
  topic("cleft_sentences", "C1", "Cleft sentences", "it-clefts (It was John who...), wh-clefts (What I need is...), all-clefts (All I want is...), reversed wh-clefts, The thing/reason/place... is; how they shift focus; using do in wh-clefts (What she did was call the police)."),
  topic("participle_clauses", "C1", "Participle clauses", "Present participle (Walking down the street, I...), past participle (Built in 1920, the house...), perfect participle (Having finished...), reduced relative clauses; the dangling participle error; use in formal writing."),
  topic("subjunctive", "C1", "Subjunctive mood", "Mandative subjunctive after suggest, recommend, insist, demand, It is vital/essential that + base verb (that he be, that she go); British should-alternative; were-subjunctive (If I were, as if it were); fixed phrases (God save the Queen, so be it)."),
  topic("discourse_markers", "C1", "Discourse markers and advanced linking", "Concession (although, even though, albeit, notwithstanding, nevertheless), cause (since, inasmuch as, owing to), result (thus, hence, consequently), purpose and means (whereby, so as to); grammar after each (clause, noun, -ing); punctuation; register table."),
  topic("ellipsis_substitution", "C1", "Ellipsis and substitution", "Substitution with one/ones, do/does/did, so/not (I think so, I hope not), so do I / neither do I; ellipsis after auxiliaries and to (I'd love to); omitting subjects in speech; if so / if not."),

  // C2: native-like precision and rare structures.
  topic("conditionals_without_if", "C2", "Conditionals without if", "Inverted conditionals: Should you require..., Were I to know..., Had it not been for...; but for, otherwise, provided/providing that, supposing, on condition that, as long as, unless; register and typical contexts (formal letters, contracts)."),
  topic("punctuation_and_syntax", "C2", "Punctuation and syntax", "Commas with defining vs non-defining clauses and the change of meaning, semicolons, colons, dashes in English typography (explain in words without using the dash character), parenthetical elements, the Oxford comma, comma splices and run-on sentences."),
  topic("registers", "C2", "Grammar of registers", "Formal academic and legal English vs journalism vs everyday speech: passive and nominalisation, split infinitives, preposition at the end, contractions, who vs whom, fronting; the same idea rewritten in three registers (table)."),
  topic("articles_advanced", "C2", "Articles: fine points", "Articles with proper names (the Thames, the Netherlands, the Smiths, a Picasso), unique and abstract nouns in specific contexts (life vs the life of...), generic the (The tiger is endangered), institutions (go to hospital vs the hospital), articles in headlines and titles."),
  topic("fixed_grammatical_expressions", "C2", "Fixed grammatical expressions", "Fossilised structures with unusual order or subjunctive: Be that as it may, Come what may, Far be it from me to, Suffice it to say, So be it, Try as I might, Much as I like..., as it were, if need be; meanings and register."),
];

export function isGrammarPageId(value: string): value is GrammarPageId {
  return isTenseId(value) || (TOPIC_IDS as readonly string[]).includes(value);
}

export function isTopicId(value: string): value is TopicId {
  return (TOPIC_IDS as readonly string[]).includes(value);
}

export function getCatalogEntry(id: GrammarPageId): CatalogEntry {
  return CATALOG.find((e) => e.id === id)!;
}

export function catalogByLevel(level: GrammarLevel): CatalogEntry[] {
  return CATALOG.filter((e) => e.level === level);
}

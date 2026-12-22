import type { CefrLevel } from "../levels";

export type VocabularyRow = readonly [text: string, answer: string, wrong: readonly [string, string, string], gloss: { ru: string; uk: string }];

/** Meaning in context. The other options fit the grammar of the gap but not the sense, or are often confused with the answer. */
export const VOCABULARY: Record<CefrLevel, readonly VocabularyRow[]> = {
  A1: [
    ["We eat ___ in the morning.", "breakfast", ["dinner", "kitchen", "evening"], { ru: "завтрак", uk: "сніданок" }],
    ["Monday, Tuesday, ___, Thursday.", "Wednesday", ["Friday", "Sunday", "Saturday"], { ru: "среда", uk: "середа" }],
    ["It's raining. Take an ___.", "umbrella", ["orange", "animal", "address"], { ru: "зонт", uk: "парасолька" }],
    ["My mother's sister is my ___.", "aunt", ["uncle", "cousin", "daughter"], { ru: "тётя", uk: "тітка" }],
    ["This soup is too ___. I can't eat it yet.", "hot", ["tall", "late", "busy"], { ru: "горячий", uk: "гарячий" }],
    ["He is thirsty. He wants some ___.", "water", ["bread", "meat", "paper"], { ru: "вода (thirsty: хочет пить)", uk: "вода (thirsty: хоче пити)" }],
    ["In ___ it is cold and it often snows.", "winter", ["summer", "Monday", "morning"], { ru: "зима", uk: "зима" }],
    ["You can ___ a book at the library.", "read", ["eat", "wear", "drive"], { ru: "читать", uk: "читати" }],
  ],
  A2: [
    ["I ___ my keys, and now I can't open the door.", "lost", ["found", "missed", "kept"], { ru: "потерял (missed: опоздал или скучал)", uk: "загубив (missed: запізнився або сумував)" }],
    ["The train was late, so we had to ___ for an hour.", "wait", ["arrive", "catch", "hurry"], { ru: "ждать", uk: "чекати" }],
    ["Could you ___ me some money? I'll give it back tomorrow.", "lend", ["borrow", "spend", "cost"], { ru: "дать в долг (borrow: взять в долг)", uk: "дати в борг (borrow: взяти в борг)" }],
    ["Turn left at the traffic ___.", "lights", ["streets", "roads", "cars"], { ru: "светофор", uk: "світлофор" }],
    ["She was ill, so the doctor gave her some ___.", "medicine", ["luggage", "furniture", "weather"], { ru: "лекарство", uk: "ліки" }],
    ["This jacket doesn't ___ me. It's too small.", "fit", ["wear", "try", "put"], { ru: "подходить по размеру", uk: "пасувати за розміром" }],
    ["I'm very ___ in history. I read a lot about it.", "interested", ["interesting", "boring", "exciting"], { ru: "интересуюсь (interesting: интересный)", uk: "цікавлюся (interesting: цікавий)" }],
    ["My flight leaves at six, so I must be at the ___ by four.", "airport", ["station", "passenger", "luggage"], { ru: "аэропорт", uk: "аеропорт" }],
  ],
  B1: [
    ["He ___ to pay for the damage and walked out.", "refused", ["avoided", "denied", "enjoyed"], { ru: "отказался", uk: "відмовився" }],
    ["I can't ___ a new car; it's too expensive.", "afford", ["effort", "spend", "earn"], { ru: "позволить себе", uk: "дозволити собі" }],
    ["Our plane was ___ because of the fog.", "delayed", ["reduced", "ignored", "reserved"], { ru: "задержан", uk: "затриманий" }],
    ["She ___ me of my grandmother: they have the same smile.", "reminds", ["remembers", "recognises", "realises"], { ru: "напоминает (remembers: помнит)", uk: "нагадує (remembers: пам'ятає)" }],
    ["Please ___ in this form and sign it.", "fill", ["make", "do", "grow"], { ru: "fill in: заполнить", uk: "fill in: заповнити" }],
    ["Could you give me some ___ on how to learn faster?", "advice", ["advise", "suggestion", "decision"], { ru: "совет (advise: глагол «советовать»)", uk: "порада (advise: дієслово «радити»)" }],
    ["He's very ___: he always tells the truth.", "honest", ["polite", "patient", "generous"], { ru: "честный", uk: "чесний" }],
    ["They ___ up with the noise for years before they moved.", "put", ["made", "stood", "held"], { ru: "put up with: терпеть", uk: "put up with: терпіти" }],
  ],
  B2: [
    ["The meeting was ___ off because the manager was ill.", "called", ["taken", "turned", "given"], { ru: "call off: отменить", uk: "call off: скасувати" }],
    ["The new law will have a major ___ on small businesses.", "impact", ["affect", "result", "reason"], { ru: "влияние (affect: глагол «влиять»)", uk: "вплив (affect: дієслово «впливати»)" }],
    ["It's ___ to rain later, so take a coat.", "likely", ["probably", "possibly", "maybe"], { ru: "be likely to: вероятно", uk: "be likely to: імовірно" }],
    ["He has a good ___ of humour.", "sense", ["feeling", "taste", "mood"], { ru: "sense of humour: чувство юмора", uk: "sense of humour: почуття гумору" }],
    ["The company has decided to ___ on two hundred new workers.", "take", ["give", "look", "come"], { ru: "take on: нанять", uk: "take on: найняти" }],
    ["I was completely ___ of the danger.", "unaware", ["unfamiliar", "unknown", "unusual"], { ru: "unaware of: не подозревающий о", uk: "unaware of: який не підозрює про" }],
    ["Scientists have ___ out tests on the new vaccine.", "carried", ["made", "done", "held"], { ru: "carry out: проводить", uk: "carry out: проводити" }],
    ["Prices have risen ___ over the last year.", "sharply", ["deeply", "hardly", "tightly"], { ru: "резко", uk: "різко" }],
  ],
  C1: [
    ["The two reports ___ each other: one says profits rose, the other says they fell.", "contradict", ["disagree", "refuse", "interrupt"], { ru: "противоречат", uk: "суперечать" }],
    ["He tends to ___ the truth to make his stories more exciting.", "stretch", ["widen", "lengthen", "spread"], { ru: "stretch the truth: приукрашивать", uk: "stretch the truth: прикрашати" }],
    ["The government came under heavy ___ for its handling of the crisis.", "criticism", ["complaint", "objection", "accusation"], { ru: "come under criticism: подвергнуться критике", uk: "come under criticism: зазнати критики" }],
    ["Her argument was so ___ that nobody could disagree.", "compelling", ["compulsive", "compulsory", "competitive"], { ru: "убедительный (compulsory: обязательный)", uk: "переконливий (compulsory: обов'язковий)" }],
    ["We need to ___ the root of the problem, not just the symptoms.", "address", ["attend", "appeal", "apply"], { ru: "заняться (проблемой)", uk: "взятися за (проблему)" }],
    ["The evidence is ___; it doesn't prove anything either way.", "inconclusive", ["inconsiderate", "incapable", "indecent"], { ru: "неубедительный, не дающий ответа", uk: "непереконливий, що не дає відповіді" }],
    ["They turned a ___ eye to his mistakes for years.", "blind", ["closed", "dark", "shut"], { ru: "turn a blind eye: закрывать глаза на", uk: "turn a blind eye: заплющувати очі на" }],
    ["Sales have ___ since the scandal and show no sign of recovering.", "plummeted", ["soared", "thrived", "stabilised"], { ru: "рухнули (soared: взлетели)", uk: "обвалилися (soared: злетіли)" }],
  ],
  C2: [
    ["His apology sounded ___; nobody believed he meant it.", "perfunctory", ["perpetual", "permeable", "permissive"], { ru: "формальный, для галочки", uk: "формальний, для годиться" }],
    ["The senator's speech was full of ___: pleasant words that said nothing.", "platitudes", ["latitudes", "altitudes", "plaudits"], { ru: "банальности", uk: "банальності" }],
    ["She has an ___ ability to guess what people are thinking.", "uncanny", ["unkempt", "unwitting", "unruly"], { ru: "поразительный, необъяснимый", uk: "дивовижний, незбагненний" }],
    ["Critics ___ the film, calling it the worst of the decade.", "panned", ["praised", "pardoned", "prompted"], { ru: "разгромили в рецензиях", uk: "рознесли в рецензіях" }],
    ["His remarks only served to ___ the tension between the two sides.", "exacerbate", ["exonerate", "extricate", "expedite"], { ru: "обострить", uk: "загострити" }],
    ["The plan was ___ by a lack of funds and never recovered.", "hamstrung", ["heartfelt", "hard-boiled", "high-strung"], { ru: "парализован, связан по рукам", uk: "паралізований, зв'язаний по руках" }],
    ["He is known for his ___ wit, which spares no one.", "caustic", ["cosmic", "chronic", "cordial"], { ru: "едкий", uk: "ущипливий" }],
    ["After hours of questioning, she remained ___ and gave nothing away.", "tight-lipped", ["tongue-tied", "long-winded", "open-handed"], { ru: "молчаливый, не говорящий лишнего", uk: "мовчазний, який не каже зайвого" }],
  ],
};

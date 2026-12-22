import type { CefrLevel } from "../levels";
import recordings from "./talk-audio.json";

export interface TalkQuestion {
  text: string;
  answer: string;
  wrong: readonly [string, string, string];
  /** What is said that proves the answer; shown in the review. */
  proof: string;
}

export interface Talk {
  id: string;
  title: string;
  /** How to read it: goes to the speech model together with every line. */
  style: string;
  /** The model reads fast whatever it is asked: the finished recording is slowed down to this share. */
  tempo?: number;
  /** Voice and words, line by line. A monologue has one voice. */
  lines: ReadonlyArray<readonly [voice: Voice, text: string]>;
  questions: readonly [TalkQuestion, TalkQuestion, TalkQuestion];
}

/** Built-in voices of the OpenAI speech model. */
export type Voice = "marin" | "cedar" | "coral" | "ash";

const q = (text: string, answer: string, wrong: [string, string, string], proof: string): TalkQuestion => ({ text, answer, wrong, proof });

const SLOW = "Speak slowly and very clearly, with short pauses, like in a listening exercise for beginners. Friendly, natural tone.";
const CALM = "Speak a little slower than normal and clearly, in a natural everyday conversation.";
const NATURAL = "Speak at a natural pace, like in a real conversation, with natural intonation.";

/**
 * Written for this test and voiced by a speech model (npm run talks:voice), which the learner is told.
 * A change in the lines needs a new recording: the test compares them.
 */
export const TALKS: Record<CefrLevel, readonly [Talk, Talk]> = {
  A1: [
    {
      id: "a1-1",
      title: "In the café",
      tempo: 0.86,
      style: SLOW,
      lines: [
        ["marin", "Good morning! What would you like?"],
        ["cedar", "Hello. A cup of tea and a cheese sandwich, please."],
        ["marin", "I'm sorry, we don't have any cheese today. We have chicken or egg."],
        ["cedar", "Oh. Egg, please. How much is that?"],
        ["marin", "That's six pounds fifty. Would you like to sit in the garden?"],
        ["cedar", "No, thank you. It's cold today. I want to sit near the window."],
      ],
      questions: [
        q("What sandwich does the man take?", "Egg", ["Cheese", "Chicken", "Fish"], "Egg, please."),
        q("How much does he pay?", "£6.50", ["£5.60", "£6.15", "£16.50"], "That's six pounds fifty."),
        q("Where does he want to sit?", "By the window", ["In the garden", "Next to the door", "Near the kitchen"], "I want to sit near the window."),
      ],
    },
    {
      id: "a1-2",
      title: "My brother",
      tempo: 0.76,
      style: SLOW,
      lines: [
        [
          "coral",
          "This is my brother Leo. He is twenty-two years old and he lives in a small flat with two friends. He is a student, but on Saturdays he works in a shoe shop. Leo likes music. He plays the guitar every evening, and his neighbours are not very happy about it! On Sundays he comes to our house, and we have lunch together.",
        ],
      ],
      questions: [
        q("Who does Leo live with?", "Two friends", ["His sister", "His parents", "Nobody"], "he lives in a small flat with two friends"),
        q("When does Leo work?", "On Saturdays", ["On Sundays", "Every evening", "From Monday to Friday"], "on Saturdays he works in a shoe shop"),
        q("Why are the neighbours unhappy?", "Leo plays music", ["Leo has a dog", "Leo has parties", "Leo comes home late"], "He plays the guitar every evening, and his neighbours are not very happy about it!"),
      ],
    },
  ],
  A2: [
    {
      id: "a2-1",
      title: "Plans for Saturday",
      tempo: 0.86,
      style: CALM,
      lines: [
        ["cedar", "Hi Emma! Are we still going to the beach on Saturday?"],
        ["marin", "I don't think so. I looked at the forecast, and it's going to rain all day."],
        ["cedar", "What a pity. We could go to the cinema instead."],
        ["marin", "I went on Tuesday, and there's nothing else I want to see. What about the new science museum?"],
        ["cedar", "Good idea. My sister went there last week and loved it. Shall we meet at the station at ten?"],
        ["marin", "Can we make it half past ten? I have to take my cat to the vet first."],
        ["cedar", "No problem. See you then!"],
      ],
      questions: [
        q("Why don't they go to the beach?", "The weather will be bad", ["Emma has been there already", "The trains are not running", "It is too far away"], "it's going to rain all day"),
        q("Where are they going to go?", "To a museum", ["To the cinema", "To his sister's house", "To the beach"], "What about the new science museum?"),
        q("What must Emma do first?", "Go to the vet", ["Buy the tickets", "Meet her sister", "Do some shopping"], "I have to take my cat to the vet first."),
      ],
    },
    {
      id: "a2-2",
      title: "At the station",
      tempo: 0.84,
      style: "A calm, clear announcement at a railway station. Speak a little slower than normal.",
      lines: [
        [
          "ash",
          "Good afternoon. This is an announcement for passengers to Bristol. The three fifteen train will leave from platform seven today, not from platform two. It is also twenty minutes late, because there was a problem with a door. The café on the train is closed, so please buy food and drinks here at the station. If you have a ticket for this train, you can also take the slower train at three twenty-five from platform four. We are sorry for the delay.",
        ],
      ],
      questions: [
        q("Which platform does the 3:15 train leave from?", "Platform 7", ["Platform 2", "Platform 4", "Platform 15"], "The three fifteen train will leave from platform seven today"),
        q("Why is the train late?", "A door was broken", ["The driver was late", "The weather was bad", "There was another train on the line"], "because there was a problem with a door"),
        q("What should passengers do before the trip?", "Get something to eat", ["Buy a new ticket", "Call the station office", "Wait in the café"], "please buy food and drinks here at the station"),
      ],
    },
  ],
  B1: [
    {
      id: "b1-1",
      title: "A problem with an order",
      style: NATURAL,
      lines: [
        ["ash", "Customer service, Daniel speaking. How can I help?"],
        ["coral", "Hi. I ordered a desk lamp two weeks ago. It finally arrived this morning, but it's the wrong colour. I asked for white and you've sent me a black one."],
        ["ash", "I'm sorry about that. I can send you a white one, but we won't have any in stock until the end of the month."],
        ["coral", "That's a bit late. It's a birthday present for my father, and his party is this weekend."],
        ["ash", "I see. In that case you could send it back and we'd return your money. Or, if you decide to keep the black one, I can take thirty percent off the price."],
        ["coral", "Hmm. Actually, black would probably match his office quite well. All right, let's do that."],
        ["ash", "Great. You'll see the money on your card within five working days."],
      ],
      questions: [
        q("What is wrong with the lamp?", "It is not the colour she ordered", ["It arrived broken", "It is too big for the desk", "It costs more than she expected"], "I asked for white and you've sent me a black one."),
        q("Why can't she wait for another lamp?", "She needs a gift soon", ["She is moving house", "She is going on holiday", "Her father has paid for it"], "It's a birthday present for my father, and his party is this weekend."),
        q("What does she decide to do?", "Keep it and pay less", ["Send it back for a full refund", "Wait until the end of the month", "Order a different model"], "if you decide to keep the black one, I can take thirty percent off the price"),
      ],
    },
    {
      id: "b1-2",
      title: "Learning to swim at forty",
      tempo: 0.86,
      style: NATURAL + " A woman tells a personal story on the radio, warm and a little amused.",
      lines: [
        [
          "marin",
          "I learned to swim when I was forty. For years I told everyone that I simply didn't like water, but the truth is I was embarrassed. Then my daughter started lessons, and one day she asked why I always stayed on the side. I couldn't think of a good answer, so I signed up for a course. The first lesson was awful. I was the oldest person there, and I held on to the wall for the whole hour. What surprised me was how kind the others were. Nobody laughed. After three months I swam my first full length, and my daughter was waiting at the other end with a towel. I'm still slow, but these days I'm the one who suggests going to the pool.",
        ],
      ],
      questions: [
        q("What was the real reason she didn't swim?", "She felt ashamed", ["She was afraid of deep water", "She had no time for lessons", "She disliked cold water"], "the truth is I was embarrassed"),
        q("What made her start the course?", "A question from her daughter", ["Advice from her doctor", "A present from her family", "A bet with a friend"], "one day she asked why I always stayed on the side"),
        q("What did she not expect?", "That people would be nice to her", ["That the lessons would be so expensive", "That she would be the oldest", "That she would learn so fast"], "What surprised me was how kind the others were."),
      ],
    },
  ],
  B2: [
    {
      id: "b2-1",
      title: "Working from home",
      style: NATURAL + " Two colleagues who know each other well.",
      lines: [
        ["cedar", "So, have you heard? They want everyone back in the office three days a week from March."],
        ["coral", "I have, and to be honest I'm not as upset as I thought I'd be."],
        ["cedar", "Really? You were the one who said you'd never set foot in that building again."],
        ["coral", "I know, I know. But I've noticed that I only ever talk to the same four people now. When we were all in, I'd bump into someone from design and we'd solve in five minutes what now takes a week of messages."],
        ["cedar", "I'll give you that. For me it's the train. Two and a half hours a day that I currently spend with my kids."],
        ["coral", "Have you spoken to Helen? Apparently she's open to exceptions, as long as you put your case in writing before the end of the month."],
        ["cedar", "I was going to wait and see whether they actually go through with it."],
        ["coral", "I wouldn't leave it that long if I were you."],
      ],
      questions: [
        q("How does the woman feel about the new rule?", "She sees some sense in it", ["She is angrier than before", "She hopes it will be cancelled", "She has not heard enough about it"], "to be honest I'm not as upset as I thought I'd be"),
        q("What is the man's main objection?", "The time he loses travelling", ["The cost of the train tickets", "The noise in the office", "The people he would work with"], "Two and a half hours a day that I currently spend with my kids."),
        q("What does the woman advise him to do?", "Write to Helen without delay", ["Look for another job", "Wait for the final decision", "Come in only when he must"], "I wouldn't leave it that long if I were you."),
      ],
    },
    {
      id: "b2-2",
      title: "The trouble with recycling",
      style: NATURAL + " A radio presenter gives a short, lively talk.",
      lines: [
        [
          "ash",
          "Most of us feel rather good about ourselves when we drop a plastic bottle into the right bin. And that, according to a group of psychologists, may be part of the problem. In one of their experiments, people were asked to wrap a present. When there was a recycling bin in the room, they used almost twice as much paper as when there was only an ordinary one. It seems that the promise of recycling gives us permission to waste. None of this means we should stop recycling. It does mean that the order of that famous slogan matters: reduce, reuse, recycle. Recycling comes last for a reason. The researchers suggest a simple change: instead of just thanking people for recycling, signs could remind them that the best bottle is the one they never bought.",
        ],
      ],
      questions: [
        q("What did the experiment show?", "A recycling bin made people use more", ["People prefer presents without paper", "Few people know what can be recycled", "Ordinary bins fill up faster"], "they used almost twice as much paper as when there was only an ordinary one"),
        q("What is the speaker's view of recycling?", "Useful, but not the first step", ["A waste of time and money", "The best way to help nature", "Something only psychologists understand"], "Recycling comes last for a reason."),
        q("What should the new signs encourage people to do?", "Buy fewer things", ["Sort their rubbish better", "Thank those who recycle", "Return empty bottles to the shop"], "the best bottle is the one they never bought"),
      ],
    },
  ],
  C1: [
    {
      id: "c1-1",
      title: "The book review",
      style: NATURAL + " Two critics on a radio programme, quick, ironic, talking at full speed.",
      lines: [
        ["marin", "Now, I came to this novel fully prepared to dislike it. Six hundred pages about a family of clockmakers is hardly my idea of a weekend."],
        ["ash", "And yet here you are, about to tell me you couldn't put it down."],
        ["marin", "Well, I wouldn't go that far. The middle section drags dreadfully. But the way she handles the grandmother, who barely says a word, is masterly. You end up piecing her together from what everyone else avoids mentioning."],
        ["ash", "I'd agree with that, although I found the ending a cop-out. After all that restraint, we're handed a letter that explains everything. It was as if she'd suddenly stopped trusting the reader."],
        ["marin", "Funny, I took the letter as one more unreliable version. Nobody in that family tells the truth in person, so why would they on paper?"],
        ["ash", "Hm. That's a more generous reading than mine. You've almost talked me into opening it again."],
      ],
      questions: [
        q("What does the woman admire most?", "How a silent character is revealed", ["How quickly the plot develops", "How accurately clockmaking is described", "How the dialogue is written"], "You end up piecing her together from what everyone else avoids mentioning."),
        q("Why is the man disappointed by the ending?", "It spells out too much", ["It leaves too many questions open", "It comes far too suddenly", "It contradicts the first chapters"], "we're handed a letter that explains everything"),
        q("How does the woman see the letter?", "It may be yet another lie", ["It was added by the publisher", "It proves the grandmother right", "It is the only honest moment"], "I took the letter as one more unreliable version"),
      ],
    },
    {
      id: "c1-2",
      title: "Why we put things off",
      style: NATURAL + " A lecturer speaks to an audience, fluent and relaxed.",
      lines: [
        [
          "cedar",
          "We tend to treat procrastination as a failure of time management, which is why we keep buying planners, and why the planners keep ending up in a drawer. The research points somewhere less flattering. By and large, people don't postpone tasks because they've misjudged the hours available. They postpone them because the task stirs up something unpleasant, be it boredom, self-doubt or resentment, and putting it off brings instant relief. In other words, we're not managing our time badly, we're managing our mood, and rather effectively, at least until the evening. That would explain a finding that strikes many as counterintuitive: students who forgave themselves for procrastinating before one exam procrastinated less before the next. Beating yourself up merely adds one more bad feeling to a task that already had plenty. So if there's a lesson here, it isn't to be stricter with yourself. It's to make the first step small enough that there's nothing in it to dread.",
        ],
      ],
      questions: [
        q("What does the speaker suggest about planners?", "They address the wrong problem", ["They work only for students", "They should be used every evening", "They are better than phone apps"], "We tend to treat procrastination as a failure of time management, which is why we keep buying planners"),
        q("Why do people put tasks off, according to the talk?", "To escape an unpleasant feeling", ["To gather more information first", "To prove that they work well under pressure", "To have more time for their friends"], "putting it off brings instant relief"),
        q("What was true of students who forgave themselves?", "They delayed less the next time", ["They got worse marks", "They stopped worrying about exams", "They needed stricter deadlines"], "students who forgave themselves for procrastinating before one exam procrastinated less before the next"),
      ],
    },
  ],
  C2: [
    {
      id: "c2-1",
      title: "The committee",
      style: NATURAL + " Two experienced colleagues after a tense meeting, fast, dry humour, reading between the lines.",
      lines: [
        ["coral", "Well, that went about as smoothly as one could have hoped."],
        ["cedar", "If by smoothly you mean that nobody actually threw anything. Did you see Whitmore's face when the figures came up?"],
        ["coral", "To be fair to him, he'd been led to believe the shortfall was a rounding error. Somebody might have had the decency to warn him beforehand."],
        ["cedar", "Somebody did. I drafted the note myself. Whether it ever got past his assistant is another matter."],
        ["coral", "Ah. So that's what you were being so cagey about over lunch."],
        ["cedar", "I thought it wiser not to labour the point in company. In any event, the damage is done. They'll shelve the extension, call it a strategic pause, and we'll all pretend that it was the plan from the outset."],
        ["coral", "And the roof?"],
        ["cedar", "The roof, I'm assured, is under active consideration."],
        ["coral", "So buckets again this winter, then."],
      ],
      questions: [
        q("Why was Whitmore caught off guard?", "A warning probably never reached him", ["He had refused to look at the figures", "His assistant had changed the numbers", "He had missed the previous meeting"], "Whether it ever got past his assistant is another matter."),
        q("What does the man expect to happen to the extension?", "It will be quietly dropped", ["It will be finished ahead of time", "It will be paid for by Whitmore", "It will be put to a public vote"], "They'll shelve the extension, call it a strategic pause"),
        q("What does the woman conclude about the roof?", "Nothing will be done", ["It has already been repaired", "It is more urgent than the extension", "The work will start in winter"], "So buckets again this winter, then."),
      ],
    },
    {
      id: "c2-2",
      title: "On expertise",
      style: NATURAL + " An essayist reads a radio essay with subtle irony and varied rhythm.",
      lines: [
        [
          "marin",
          "It has become something of a commonplace to lament the death of expertise, usually in the company of people who would never dream of including themselves among its killers. I am not persuaded that the patient is dead. What has withered, I suspect, is not our respect for knowledge but our tolerance for the hedging that honest knowledge entails. Ask a scrupulous epidemiologist what will happen next spring and you will be given a range, a set of assumptions and an apology. Ask a charlatan and you will be given a date. The market for certainty has always been brisk, and those who decline to trade in it are bound to look, to the impatient eye, like poor salesmen. The usual remedy, that experts should learn to communicate with more confidence, strikes me as precisely the wrong way round. It invites them to win back our trust by forfeiting the very quality that ought to have earned it.",
        ],
      ],
      questions: [
        q("What does the speaker hint about those who complain?", "They are part of the problem", ["They are experts themselves", "They know too little about science", "They exaggerate for money"], "people who would never dream of including themselves among its killers"),
        q("What are people no longer willing to put up with?", "Careful, qualified answers", ["Experts who earn too much", "Long and boring lectures", "Being told what to do"], "our tolerance for the hedging that honest knowledge entails"),
        q("Why does the speaker reject the usual remedy?", "It would cost experts their honesty", ["It has been tried without success", "It would make experts even less popular", "It takes too long to learn"], "forfeiting the very quality that ought to have earned it"),
      ],
    },
  ],
};

/** The words as they are said, one line per speaker. */
export const transcript = (talk: Talk) => talk.lines.map(([, text]) => text).join("\n");

/** Made by scripts/voice-talks.ts: which file holds a talk, how long it is and what exactly was read. */
export interface TalkRecording {
  file: string;
  seconds: number;
  text: string;
}
export const TALK_RECORDINGS: Record<string, TalkRecording> = recordings;

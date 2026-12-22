import type { CefrLevel } from "../levels";

export interface ReadingQuestion {
  text: string;
  answer: string;
  wrong: readonly [string, string, string];
  /** The words of the passage that prove the answer; shown in the review. */
  proof: string;
}
export interface Passage {
  title: string;
  text: string;
  questions: readonly [ReadingQuestion, ReadingQuestion, ReadingQuestion];
}

const q = (text: string, answer: string, wrong: [string, string, string], proof: string): ReadingQuestion => ({ text, answer, wrong, proof });

/** Written for this test. From B1 the questions are about reasons, attitude and what is implied, not about repeated words. */
export const PASSAGES: Record<CefrLevel, readonly [Passage, Passage]> = {
  A1: [
    {
      title: "About me",
      text: "Hi! My name is Marta. I am from Spain, but I live in London. I am a nurse and I work in a big hospital. I start work at eight o'clock, so I get up at six. I go to work by bus because I don't have a car. On Sunday I don't work. I call my parents and cook Spanish food with my friends.",
      questions: [
        q("Where does Marta live?", "In London", ["In Spain", "In a hospital", "With her parents"], "I live in London"),
        q("How does Marta go to work?", "By bus", ["By car", "On foot", "By train"], "I go to work by bus"),
        q("What does Marta do on Sunday?", "She cooks with friends", ["She goes to see her parents", "She works in the hospital", "She goes to Spain"], "cook Spanish food with my friends"),
      ],
    },
    {
      title: "Green Park Café",
      text: "Green Park Café is open every day. From Monday to Friday we open at 8:00 and close at 18:00. On Saturday and Sunday we open at 10:00 and close at 22:00. Breakfast is from 8:00 to 11:00. Children under five eat for free. We don't take cards, so please bring cash. Dogs can sit with you in the garden, but not inside.",
      questions: [
        q("What time does the café open on Sunday?", "At 10:00", ["At 8:00", "At 18:00", "At 22:00"], "On Saturday and Sunday we open at 10:00"),
        q("How can you pay?", "Only in cash", ["Only by card", "In cash or by card", "By phone"], "We don't take cards, so please bring cash"),
        q("Where can dogs be?", "In the garden", ["Inside the café", "In any part of the café", "Nowhere in the café"], "Dogs can sit with you in the garden, but not inside"),
      ],
    },
  ],
  A2: [
    {
      title: "An email to Ben",
      text: "Hi Ben,\nThanks for your message. I'm sorry I didn't answer yesterday, but my phone was broken. I'd love to come to your party on Saturday! There is one problem: I finish work at seven, so I can't be there at six. Can I come a little later? I know your sister doesn't eat meat, so I'm going to bring a vegetable pizza. I wanted to make a cake too, but your mum told me she has already ordered one. By the way, can I stay at your place that night? The last bus leaves at ten.\nSee you soon,\nLucy",
      questions: [
        q("Why didn't Lucy answer yesterday?", "Her phone didn't work", ["She was busy at work all day", "She forgot about it", "She was on a bus"], "my phone was broken"),
        q("What will Lucy bring to the party?", "A pizza without meat", ["A cake", "A cake and a pizza", "Nothing"], "I'm going to bring a vegetable pizza"),
        q("Why does Lucy want to stay the night?", "There is no late bus", ["The party starts late", "She works near Ben's house", "Ben's mum invited her"], "The last bus leaves at ten"),
      ],
    },
    {
      title: "The best souvenir",
      text: "Last summer Daniel and his wife went on holiday to the mountains. On the second day they saw a small brown dog near their hotel. It was hungry, so they gave it some bread and milk. The next morning the dog was waiting for them at the door. The hotel owner said that it didn't belong to anybody. Daniel didn't want a pet because their flat was small, but his wife was already in love with the dog. They took it home with them. Now Daniel gets up an hour earlier every day to walk it, and he says it is the best souvenir they have ever brought home, although they paid nothing for it.",
      questions: [
        q("Where did they first see the dog?", "Near their hotel", ["In a forest", "At their flat", "In a shop"], "they saw a small brown dog near their hotel"),
        q("Why didn't Daniel want to keep the dog at first?", "His home was too small", ["He was afraid of big dogs", "The dog was ill", "The dog had an owner"], "their flat was small"),
        q("How does Daniel feel about the dog now?", "He is glad they took it", ["He wants to give it back", "He thinks it cost too much", "He is angry about getting up early"], "it is the best souvenir they have ever brought home"),
      ],
    },
  ],
  B1: [
    {
      title: "The repair café",
      text: "Every first Saturday of the month, a school hall in my town turns into a repair café. People bring broken lamps, toasters, bikes and clothes, and volunteers help to fix them for free. The idea is not that someone does the job for you: you sit next to the volunteer and learn how to do it yourself.\nWhen I first went there, I expected to find mostly older people who had grown up repairing things. In fact, half of the visitors were students. Some wanted to save money, but most told me they were tired of throwing things away.\nNot everything can be saved, of course. My own radio turned out to be too old, because nobody makes the parts any more. Still, I went home with two new friends and a plan to come back with my old bike.",
      questions: [
        q("How does the repair café work?", "Visitors take part in the repair", ["Visitors pay only for the new parts", "Volunteers take things home to fix them", "Students teach older people"], "you sit next to the volunteer and learn how to do it yourself"),
        q("What surprised the writer?", "The age of the visitors", ["The price of the repairs", "The number of broken things", "The skill of the volunteers"], "In fact, half of the visitors were students"),
        q("What happened to the writer's radio?", "It couldn't be repaired", ["It was fixed for free", "It was swapped for a bike", "It broke again later"], "My own radio turned out to be too old, because nobody makes the parts any more"),
      ],
    },
    {
      title: "Working from home",
      text: "When my company closed its office and asked everyone to work from home, I was delighted. No more crowded trains, no more expensive lunches. For the first month it was perfect. Then I noticed that I had almost stopped leaving the flat. I answered emails at midnight and ate in front of the screen.\nMy friend Sofia, who has worked from home for ten years, gave me some simple advice: start and finish the day with a walk, as if you were travelling to an office. It sounded silly, but I tried it. The walk doesn't make me work faster. What it does is tell my brain when the day is over.\nLast week the company offered us new desks in the city centre. Most of my colleagues said yes at once. I asked if I could come in just twice a week.",
      questions: [
        q("What went wrong after the first month?", "Work took over the writer's free time", ["The writer spent too much money on food", "Colleagues wrote at midnight", "The flat was too noisy"], "I answered emails at midnight and ate in front of the screen"),
        q("How does the walk help?", "It marks the end of work", ["It makes the writer work faster", "It saves money on trains", "It is a chance to see Sofia"], "tell my brain when the day is over"),
        q("What does the writer want now?", "To mix home and office", ["To return to the office full time", "To stay at home all the time", "To change companies"], "I asked if I could come in just twice a week"),
      ],
    },
  ],
  B2: [
    {
      title: "Getting slightly lost",
      text: "It is easy to assume that satellite navigation has simply made us better at getting around. We arrive on time, we rarely stop to ask strangers, and nobody argues over a folded map any more. Yet some researchers who study memory suggest that the picture is less rosy.\nImagine two groups of drivers crossing an unfamiliar town. Those who follow spoken directions will probably arrive first, but an hour later they can barely describe the route. The map readers, who made more mistakes on the way, are able to draw it in surprising detail. The explanation seems to be that finding our way is a skill which depends on effort: the brain stores what it has had to work for.\nNone of this means that we should throw our phones away. A sensible compromise is to look at the whole route before setting off and to switch the voice off on familiar roads. Getting slightly lost, it turns out, is not a waste of time.",
      questions: [
        q("What is true of the drivers who follow spoken directions?", "They remember little of the route", ["They make more mistakes on the way", "They take longer to arrive", "They can draw the route well"], "an hour later they can barely describe the route"),
        q("How does the writer explain the difference?", "We remember what takes effort", ["Paper maps show far more detail", "The voice distracts drivers", "Phones damage our memory"], "the brain stores what it has had to work for"),
        q("What does the writer recommend?", "Using navigation less on roads you know", ["Giving up phones completely while driving", "Always carrying a paper map", "Asking strangers for directions"], "switch the voice off on familiar roads"),
      ],
    },
    {
      title: "A price on the island",
      text: "When the island of Corvan introduced a charge of twenty euros for every visitor, hotel owners predicted disaster. Three years later, the number of tourists has indeed dropped by almost a fifth. What few people expected is that the island now earns more than before. Those who come stay longer, eat in local restaurants and hire local guides, whereas many of the day trippers who have disappeared used to bring their own sandwiches.\nThe money from the charge was supposed to pay for cleaner beaches, and it has, but it has also reopened the island's only secondary school. Not everybody is satisfied. Owners of souvenir shops near the port have lost a good part of their trade, and some families on the mainland complain that a day at the seaside has become a luxury. The mayor admits they have a point. From next spring, children and people living in the region will enter free.",
      questions: [
        q("What was the unexpected result of the charge?", "Fewer visitors bring in more money", ["Several hotels near the port had to close", "Tourists leave after a shorter stay", "The beaches became more crowded"], "the island now earns more than before"),
        q("Who has suffered from the change?", "Souvenir sellers near the port", ["Local guides", "Restaurant owners", "Secondary school pupils"], "Owners of souvenir shops near the port have lost a good part of their trade"),
        q("How did the mayor react to the complaints from the mainland?", "By letting some people in free", ["By lowering the charge for everyone", "By saying they were wrong", "By promising money to the shops"], "children and people living in the region will enter free"),
      ],
    },
  ],
  C1: [
    {
      title: "The grammar of sorry",
      text: "Public apologies have become so frequent that they are now reviewed like theatre. A chief executive lowers his eyes, a statement regrets \u201cany offence caused\u201d, and commentators award marks for sincerity. What tends to go unnoticed is how carefully such phrases distribute blame. To be sorry \u201cif anyone was hurt\u201d is to suggest that the injury may be imaginary, or at least the fault of the injured. The grammar does the work the speaker would rather not be seen doing.\nIt would be a mistake, however, to conclude that formal apologies are worthless. People who have been harmed by a hospital, say, are often considerably less inclined to sue if they receive a frank admission of error, even where the harm was serious. What they want, it seems, is less compensation than acknowledgement. The irony is that lawyers have traditionally advised hospitals to admit nothing, thereby encouraging the very lawsuits they were hired to prevent.",
      questions: [
        q("What does the writer say about the phrase \u201cif anyone was hurt\u201d?", "It quietly shifts the blame", ["It shows the speaker is nervous", "It proves that no harm was done", "It makes the apology more sincere"], "to suggest that the injury may be imaginary, or at least the fault of the injured"),
        q("What do harmed patients often value most?", "Having the mistake recognised", ["Being paid as much money as possible", "Seeing the case in court", "Hearing from a lawyer"], "less compensation than acknowledgement"),
        q("Why is the lawyers' advice called ironic?", "It causes what it should prevent", ["It costs more than a lawsuit", "Hospitals tend to ignore it", "Lawyers do not follow it themselves"], "thereby encouraging the very lawsuits they were hired to prevent"),
      ],
    },
    {
      title: "A theory that will not leave",
      text: "Few ideas in education have spread as quickly as that of \u201clearning styles\u201d, the belief that each of us absorbs information best through images, sounds or movement. Its appeal is obvious: it flatters the learner, excuses past failures and offers teachers a tidy formula. The trouble is that the evidence has stubbornly refused to cooperate. Pupils taught in their supposed style may enjoy the lesson more, but they do not reliably remember it any better.\nWhat does make a difference is matching the method to the material, so that geography is taught with maps and poetry is heard aloud, whoever happens to be in the room. Why, then, does the theory survive? Partly because it contains a grain of truth, since people do have preferences. And partly because giving it up would mean admitting that learning is, for nearly everyone, effortful in much the same way.",
      questions: [
        q("Why is the theory attractive, according to the writer?", "It suits both teachers and learners", ["It is well supported by the evidence", "It makes lessons cheaper", "It helps pupils to remember more"], "it flatters the learner, excuses past failures and offers teachers a tidy formula"),
        q("What improves learning, according to the text?", "Fitting the method to the subject", ["Letting pupils choose the method", "Using every style in each lesson", "Making lessons more enjoyable"], "matching the method to the material"),
        q("What does the last sentence imply?", "We resist the idea that learning is hard", ["Learning is easier with the right theory", "Some people learn without any effort", "Teachers are about to give the theory up"], "giving it up would mean admitting that learning is, for nearly everyone, effortful"),
      ],
    },
  ],
  C2: [
    {
      title: "The reluctant witness",
      text: "There is a species of historian, not yet extinct, who approaches the archive as a prospector approaches a riverbed, confident that the gold is there and that only patience stands between himself and it. The archive, alas, is no riverbed. What it holds was put there by somebody, for reasons seldom disinterested, and what it lacks was as often as not mislaid on purpose. The clerk who recorded a riot in two dry lines was not being concise; he was being prudent. To read him well is to attend less to what he says than to the chill that surrounds it.\nThis is not a licence for invention, a charge levelled at those of my colleagues who let silence say whatever suits them. It is merely to insist that absence, too, is evidence, though of a kind that testifies reluctantly and only under the closest cross-examination.",
      questions: [
        q("Why are some historians compared to prospectors?", "They think facts simply lie waiting", ["They are driven by the hope of money", "They work harder than others", "They damage what they study"], "confident that the gold is there and that only patience stands between himself and it"),
        q("Why did the clerk write so little about the riot?", "He was being cautious", ["He had no time", "He thought it unimportant", "He valued a clear style"], "was not being concise; he was being prudent"),
        q("What is the writer's view of gaps in the record?", "They can speak if examined strictly", ["They should be filled by imagination", "They make archives worthless", "They are mostly accidental"], "absence, too, is evidence, though of a kind that testifies reluctantly and only under the closest cross-examination"),
      ],
    },
    {
      title: "String and jam jars",
      text: "My grandmother's economy was a matter of style rather than of need. Long after money had ceased to be short she went on unpicking jumpers and ironing wrapping paper, with an air of mild reproach that was never quite addressed to anyone. We children took it for meanness, and said so, though not within her hearing. It was only when I came to clear her flat, and found forty years of receipts for sums sent to a cousin none of us had been told about, that the string and the jam jars rearranged themselves in my mind. She had not been saving; she had been covering her tracks. A woman known to keep the stubs of candles is not asked where the housekeeping has gone.\nI have sometimes wondered whether she would be annoyed to be found out. I suspect she would merely have pointed out that receipts can be used on both sides.",
      questions: [
        q("What did the children think of their grandmother?", "She was unwilling to spend money", ["She was too poor to buy things", "She was unkind to them", "She was losing her memory"], "We children took it for meanness"),
        q("What did the receipts reveal?", "Her thrift hid help to a relative", ["She had been in debt for many years", "She had been cheated by a cousin", "She had put aside a fortune"], "She had not been saving; she had been covering her tracks"),
        q("How does the writer imagine her reaction to being found out?", "Unruffled, as ever", ["Deeply ashamed", "Angry with the family", "Relieved to tell the truth"], "she would merely have pointed out that receipts can be used on both sides"),
      ],
    },
  ],
};

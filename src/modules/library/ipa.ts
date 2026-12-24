/** Turns the ARPAbet notation of the CMU Pronouncing Dictionary into IPA (General American). Used offline by scripts/library/build.ts. */
const CONSONANTS: Record<string, string> = {
  B: "b", CH: "tʃ", D: "d", DH: "ð", F: "f", G: "ɡ", HH: "h", JH: "dʒ", K: "k", L: "l", M: "m", N: "n", NG: "ŋ", P: "p", R: "r",
  S: "s", SH: "ʃ", T: "t", TH: "θ", V: "v", W: "w", Y: "j", Z: "z", ZH: "ʒ",
};
const VOWELS: Record<string, string> = {
  AA: "ɑː", AE: "æ", AH: "ʌ", AO: "ɔː", AW: "aʊ", AY: "aɪ", EH: "e", ER: "ɜːr", EY: "eɪ", IH: "ɪ", IY: "iː", OW: "oʊ", OY: "ɔɪ", UH: "ʊ", UW: "uː",
};
const WEAK: Record<string, string> = { AH: "ə", ER: "ər", IY: "i" };

/** Consonant pairs and triples an English syllable can start with. */
const ONSETS = new Set(
  ("P R,P L,B R,B L,T R,T W,D R,D W,K R,K L,K W,G R,G L,G W,F R,F L,TH R,TH W,SH R,S P,S T,S K,S M,S N,S L,S W,S F," +
    "S P R,S P L,S T R,S K R,S K W,P Y,B Y,K Y,F Y,V Y,M Y,HH Y").split(","),
);
const canStart = (cluster: string[]) => (cluster.length === 1 ? cluster[0] !== "NG" : ONSETS.has(cluster.join(" ")));

export function arpabetToIpa(arpabet: string): string {
  const sounds = arpabet.trim().split(/\s+/);
  const isVowel = (s: string) => /\d$/.test(s);
  const syllables = sounds.filter(isVowel).length;
  const marks = new Map<number, string>();
  sounds.forEach((s, i) => {
    const mark = s.endsWith("1") ? "ˈ" : s.endsWith("2") ? "ˌ" : "";
    if (!mark || syllables < 2) return;
    // The mark goes before the syllable, which takes as many consonants as English allows at a start.
    let start = i;
    while (start > 0 && !isVowel(sounds[start - 1]!) && canStart(sounds.slice(start - 1, i))) start--;
    marks.set(start, mark);
  });
  return sounds
    .map((s, i) => {
      const vowel = isVowel(s) ? s.slice(0, -1) : null;
      const sound = vowel ? ((s.endsWith("0") && WEAK[vowel]) || VOWELS[vowel]) : CONSONANTS[s];
      if (!sound) throw new Error(`Unknown sound ${s}`);
      return (marks.get(i) ?? "") + sound;
    })
    .join("");
}

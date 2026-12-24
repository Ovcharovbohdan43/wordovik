/**
 * Prepares the library offline and for free: npm run library:build
 * - cues/<id>.json: English subtitles from the publisher of each video, cleaned of credits and sound notes;
 * - phonetics.json: a transcription of every word in the texts and subtitles (CMU Pronouncing Dictionary);
 * - public/library/<id>.webp: posters (only missing ones).
 * With --offline only the transcriptions are rebuilt.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { dictionary } from "cmu-pronouncing-dictionary";
import sharp from "sharp";
import { TEXTS } from "../../src/content/library/texts";
import { VIDEOS } from "../../src/content/library/videos";
import { arpabetToIpa } from "../../src/modules/library/ipa";
import { lemmaCandidates } from "../../src/modules/library/lemma";
import { tokenize, wordKey } from "../../src/modules/library/text";
import type { Cue, LibraryVideo } from "../../src/modules/library/types";

const CONTENT = path.resolve("src/content/library");
const POSTERS = path.resolve("public/library");
const AGENT = { "user-agent": "library-build/1.0" };

/** Titles on the screen, credits and calls to visit a site are not speech. */
const NOT_SPEECH = /We Asked a NASA Scientist|^NASA\.?$|A NASA 360 Production|presented by Science@NASA|^\[.*\]$|\bvisit (?:www\.|science\.)?\S*nasa\.gov|^For more (?:about|on)|on and off our home planet|^To hear more true tales|mysteries of the cosmos, visit/i;
/** Slips in the published subtitles. */
const FIXES: Array<[RegExp, string]> = [
  [/\bexercise regiment\b/, "exercise regimen"],
  [/^regiment,/, "regimen,"],
  [/\bblack holes turn out to be myths\b/, "black holes turns out to be myths"],
];
/** Words the CMU dictionary does not have, in its own notation. */
const EXTRA: Record<string, string> = {
  abundances: "AH0 B AH1 N D AH0 N S IH0 Z",
  crewmembers: "K R UW1 M EH2 M B ER0 Z",
  crumbly: "K R AH1 M B L IY0",
  deadlifts: "D EH1 D L IH2 F T S",
  ebbinghaus: "EH1 B IH0 NG HH AW2 S",
  enceladus: "EH0 N S EH1 L AH0 D AH0 S",
  enceladusquakes: "EH0 N S EH1 L AH0 D AH0 S K W EY2 K S",
  europaquakes: "Y UH0 R OW1 P AH0 K W EY2 K S",
  ferl: "F ER1 L",
  glossing: "G L AO1 S IH0 NG",
  iss: "AY2 EH2 S EH1 S",
  jwst: "JH EY2 D AH2 B AH0 L Y UW2 EH2 S T IY1",
  marsquakes: "M AA1 R Z K W EY2 K S",
  microgravity: "M AY2 K R OW0 G R AE1 V AH0 T IY0",
  moonquakes: "M UW1 N K W EY2 K S",
  relearned: "R IY0 L ER1 N D",
  seismometers: "S AY0 Z M AA1 M AH0 T ER0 Z",
  shhh: "SH",
  sintel: "S IH1 N T AH0 L",
  skarra: "S K AA1 R AH0",
  spaceflight: "S P EY1 S F L AY2 T",
};
/** Spelled the same, said in two ways: both are shown. */
const TWO_WAYS = new Set(["read", "live", "lead", "wind", "tear", "close", "use", "minute", "record", "records", "present", "object", "project", "content", "contents", "wound", "lives", "bow"]);

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { headers: AGENT, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

const seconds = (t: string) => {
  const [h, m, s] = t.trim().replace(",", ".").split(":").map(Number);
  return Math.round((h! * 3600 + m! * 60 + s!) * 100) / 100;
};

export function parseSrt(srt: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of srt.replace(/^\uFEFF/, "").replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = block.split("\n");
    const at = lines.findIndex((l) => l.includes("-->"));
    if (at < 0) continue;
    const [start, end] = lines[at]!.split("-->").map(seconds);
    let text = lines
      .slice(at + 1)
      .map((l) => l.replace(/<[^>]+>/g, "").replace(/^\s*(?:>>|-)\s*/, "").trim())
      .filter((l) => l && !/^\[.*\]$/.test(l))
      .join(" ")
      .replace(/\s*[\u2013\u2014]\s*/g, ", ")
      .replace(/\s+/g, " ")
      .trim();
    for (const [from, to] of FIXES) text = text.replace(from, to);
    if (text && !NOT_SPEECH.test(text)) cues.push({ start: start!, end: end!, text });
  }
  return cues;
}

async function subtitlesAndPoster(v: LibraryVideo): Promise<{ srt: string; poster: string }> {
  if (v.credit === "NASA") {
    const id = decodeURIComponent(v.sourceUrl.split("/").pop()!);
    const manifest = (await (await get(`https://images-api.nasa.gov/asset/${encodeURIComponent(id)}`)).json()) as { collection: { items: Array<{ href: string }> } };
    const files = manifest.collection.items.map((i) => encodeURI(i.href.replace("http:", "https:")));
    const srt = files.find((f) => f.endsWith(".srt"));
    // Several frames are offered and some are black: the most detailed one is the heaviest.
    const frames = files.filter((f) => /~(?:large|medium)(?:_\d+)?\.jpg$/.test(f));
    const sized = await Promise.all((frames.length ? frames : files.filter((f) => /~thumb(?:_\d+)?\.jpg$/.test(f))).map(async (f) => ({
      f,
      size: Number((await fetch(f, { method: "HEAD", headers: AGENT, signal: AbortSignal.timeout(30_000) })).headers.get("content-length")),
    })));
    const poster = sized.sort((x, y) => y.size - x.size)[0]?.f;
    if (!srt || !poster) throw new Error(`${v.id}: no subtitles or poster`);
    return { srt: await (await get(srt)).text(), poster };
  }
  const file = decodeURIComponent(v.sourceUrl.split("File:")[1]!);
  const wiki = "https://commons.wikimedia.org/w";
  const info = (await (await get(`${wiki}/api.php?action=query&format=json&prop=videoinfo&viprop=url&viurlwidth=1280&viurlparam=seek%3D110&titles=File:${file}`)).json()) as {
    query: { pages: Record<string, { videoinfo: Array<{ thumburl: string }> }> };
  };
  return {
    srt: await (await get(`${wiki}/index.php?title=TimedText:${file}.en.srt&action=raw`)).text(),
    poster: Object.values(info.query.pages)[0]!.videoinfo[0]!.thumburl,
  };
}

async function fetchVideo(v: LibraryVideo) {
  const { srt, poster } = await subtitlesAndPoster(v);
  const cues = parseSrt(srt);
  await fs.writeFile(path.join(CONTENT, "cues", `${v.id}.json`), `${JSON.stringify(cues, null, 1)}\n`);
  const file = path.join(POSTERS, `${v.id}.webp`);
  if (!(await fs.stat(file).catch(() => null))) {
    await sharp(Buffer.from(await (await get(poster)).arrayBuffer())).resize(960, 540, { fit: "cover" }).webp({ quality: 72 }).toFile(file);
  }
  console.log(`${v.id}: ${cues.length} lines`);
}

const cmu = dictionary as Record<string, string>;

function transcribe(word: string): string | null {
  const known = EXTRA[word] ?? cmu[word];
  if (known) {
    const second = TWO_WAYS.has(word) ? cmu[`${word}(2)`] : undefined;
    return [known, second].flatMap((a) => (a ? [`/${arpabetToIpa(a)}/`] : [])).join(", ");
  }
  const bare = (w: string) => transcribe(w)?.replace(/^\/|\/$/g, "");
  if (word.includes("-")) {
    const parts = word.split("-").map(bare);
    return parts.every(Boolean) ? `/${parts.join(" ")}/` : null;
  }
  // A possessive: the ending sounds like the one of a plural.
  if (word.endsWith("'s")) {
    const base = bare(word.slice(0, -2));
    if (!base) return null;
    return `/${base}${/(?:s|z|ʃ|ʒ)$/.test(base) ? "ɪz" : /[ptkfθ]$/.test(base) ? "s" : "z"}/`;
  }
  return null;
}

async function buildPhonetics() {
  const listed = new Set<string>();
  for (const level of ["a1", "a2", "b1", "b2", "c1"]) {
    const items = JSON.parse(await fs.readFile(`src/content/words/${level}.json`, "utf8")) as Array<{ lemma: string }>;
    for (const i of items) listed.add(i.lemma.toLowerCase());
  }
  const texts = TEXTS.flatMap((t) => [t.title, ...t.paragraphs]);
  for (const v of VIDEOS) {
    const cues = JSON.parse(await fs.readFile(path.join(CONTENT, "cues", `${v.id}.json`), "utf8")) as Cue[];
    texts.push(v.title, ...cues.map((c) => c.text));
  }
  const out = new Map<string, string>();
  const missing: string[] = [];
  for (const word of new Set(texts.flatMap((t) => tokenize(t).filter((x) => x.word).map((x) => wordKey(x.text))))) {
    const ipa = transcribe(word);
    if (ipa) out.set(word, ipa);
    else missing.push(word);
    // The dictionary form too: it is what goes to the learner's dictionary.
    const lemmas = lemmaCandidates(word).map((c) => c.lemma.toLowerCase());
    for (const lemma of lemmas) {
      if (!listed.has(lemma) && (listed.has(word) || lemmas.some((l) => listed.has(l)))) continue;
      const base = cmu[lemma] && transcribe(lemma);
      if (base) out.set(lemma, base);
    }
  }
  const sorted = Object.fromEntries([...out].sort(([a], [b]) => (a < b ? -1 : 1)));
  await fs.writeFile(path.join(CONTENT, "phonetics.json"), `${JSON.stringify(sorted, null, 0).replace(/","/g, '",\n"')}\n`);
  console.log(`${out.size} transcriptions`);
  if (missing.length) {
    console.error(`No transcription, add to EXTRA: ${missing.join(", ")}`);
    process.exitCode = 1;
  }
}

if (!process.argv.includes("--offline")) await Promise.all(VIDEOS.map(fetchVideo));
await buildPhonetics();

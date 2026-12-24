import fs from "node:fs";
import { TEXTS } from "@/content/library/texts";
import { loadCues, VIDEOS } from "@/content/library/videos";
import { phoneticOf, phoneticsFor } from "@/modules/library/phonetics";
import { countWords, prepareCues, splitSentences, tokenize } from "@/modules/library/text";
import { MAX_SENTENCE_CHARS } from "@/modules/library/types";
import { WORD_LEVELS } from "@/modules/words/levels";

const untranscribed = (text: string) => tokenize(text).filter((t) => t.word && !phoneticOf(t.text)).map((t) => t.text);

it("has texts for every level, with unique addresses", () => {
  for (const level of WORD_LEVELS) expect(TEXTS.filter((t) => t.level === level).length, level).toBeGreaterThanOrEqual(3);
  const ids = [...TEXTS, ...VIDEOS].map((x) => x.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
});

it.each(TEXTS.map((t) => [t.id, t] as const))("%s: every word has a transcription, no dashes, both descriptions", (_, t) => {
  const all = t.paragraphs.join(" ");
  expect(untranscribed(all)).toEqual([]);
  expect(all).not.toMatch(/[\u2013\u2014]/);
  expect(countWords(all)).toBeGreaterThan(80);
  expect(t.about.ru && t.about.uk).toBeTruthy();
  for (const s of t.paragraphs.flatMap(splitSentences)) expect(s.length).toBeLessThanOrEqual(MAX_SENTENCE_CHARS);
});

it.each(VIDEOS.map((v) => [v.id, v] as const))("%s: subtitles go in order, fit the video and have transcriptions", async (id, v) => {
  const cues = await loadCues(id);
  expect(cues.length).toBeGreaterThan(20);
  cues.forEach((c, i) => {
    expect(c.end).toBeGreaterThan(c.start);
    if (i) expect(c.start).toBeGreaterThanOrEqual(cues[i - 1]!.start);
    expect(untranscribed(c.text)).toEqual([]);
    expect(c.text).not.toMatch(/[\u2013\u2014]|^>>|\[|nasa\.gov/);
  });
  expect(cues.at(-1)!.end).toBeLessThanOrEqual(v.duration + 1.5);
  const prepared = prepareCues(cues);
  expect(prepared.cues.map((c) => c.parts.map((p) => p.text).join(""))).toEqual(cues.map((c) => c.text));
  for (const s of prepared.sentences) expect(s.length).toBeLessThanOrEqual(MAX_SENTENCE_CHARS);
  expect(fs.existsSync(`public${v.poster}`)).toBe(true);
  for (const s of v.sources) expect(s.src).toMatch(/^https:\/\//);
});

it("gives a page only the transcriptions it needs", () => {
  expect(phoneticsFor(["Water, water!"])).toEqual({ water: "/ˈwɔːtər/" });
  expect(phoneticOf("Don\u2019t")).toBe("/doʊnt/");
  expect(phoneticOf("qwerty")).toBeNull();
});

/**
 * Voices the talks of the level test (src/modules/level-test/bank/talks.ts) with the OpenAI speech model
 * and saves them to public/audio/level. Costs real money, so without --run it only shows the estimate:
 *   npm run talks:voice            # what would be voiced and the price
 *   npm run talks:voice -- --run   # do it; talks that have not changed are skipped
 * Needs OPENAI_API_KEY and ffmpeg (on PATH or in FFMPEG).
 */
import "dotenv/config";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { TALK_RECORDINGS, TALKS, transcript, type Talk, type TalkRecording, type Voice } from "../src/modules/level-test/bank/talks";

const MODEL = "gpt-4o-mini-tts";
const OUT = "public/audio/level";
const MANIFEST = "src/modules/level-test/bank/talk-audio.json";
/** The model answers with raw 16-bit mono sound. */
const RATE = 24_000;
const PAUSE_SECONDS = 0.45;
/** For the estimate only: calm speech and the approximate price of a minute of it. */
const WORDS_PER_MINUTE = 135;
const USD_PER_MINUTE = 0.015;

const ffmpeg = process.env.FFMPEG || "ffmpeg";

async function speak(voice: Voice, input: string, instructions: string): Promise<Buffer> {
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, voice, input, instructions, response_format: "pcm" }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Says nothing about the content, changes with the words, the voices and the manner (not with the tempo: that needs no new voicing). */
const fileOf = (talk: Talk) => createHash("sha256").update(JSON.stringify([MODEL, talk.style, talk.lines])).digest("hex").slice(0, 10);

async function voice(talk: Talk): Promise<TalkRecording> {
  const pause = Buffer.alloc(Math.round(RATE * PAUSE_SECONDS) * 2);
  const parts: Buffer[] = [];
  for (const [who, text] of talk.lines) parts.push(await speak(who, text, talk.style), pause);
  const pcm = Buffer.concat(parts);
  const file = fileOf(talk);
  const tempo = talk.tempo ?? 1;
  execFileSync(
    ffmpeg,
    ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", "-", "-af", `atempo=${tempo},loudnorm=I=-18:TP=-2,aresample=${RATE}`, "-b:a", "56k", "-map_metadata", "-1", `${OUT}/${file}.mp3`],
    { input: pcm, maxBuffer: 1e8 },
  );
  return { file, seconds: Math.round((pcm.length / 2 / RATE / tempo) * 10) / 10, text: transcript(talk) };
}

async function main() {
  const todo = Object.values(TALKS).flat().filter((talk) => TALK_RECORDINGS[talk.id]?.file !== fileOf(talk));
  const words = todo.reduce((n, talk) => n + transcript(talk).split(/\s+/).length, 0);
  const minutes = words / WORDS_PER_MINUTE;
  const requests = todo.reduce((n, talk) => n + talk.lines.length, 0);
  console.log(`${todo.length} talks, ${requests} requests, ${words} words, about ${minutes.toFixed(1)} min, about $${(minutes * USD_PER_MINUTE).toFixed(2)}`);
  if (!process.argv.includes("--run") || !todo.length) return;
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not set");
  execFileSync(ffmpeg, ["-version"]);

  const done = { ...TALK_RECORDINGS };
  // Three at a time; each finished talk is saved at once, so a failure never pays twice.
  const queue = [...todo];
  const worker = async () => {
    for (let talk = queue.shift(); talk; talk = queue.shift()) {
      const old = done[talk.id];
      done[talk.id] = await voice(talk);
      await fs.writeFile(MANIFEST, JSON.stringify(Object.fromEntries(Object.entries(done).sort(([a], [b]) => a.localeCompare(b))), null, 2) + "\n");
      if (old) await fs.rm(`${OUT}/${old.file}.mp3`, { force: true });
      console.log(talk.id, done[talk.id]!.file, `${done[talk.id]!.seconds} s`);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

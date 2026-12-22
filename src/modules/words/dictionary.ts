import { z } from "zod";

/** What we keep from a dictionary lookup. */
export interface DictionaryEntry {
  phonetic: string | null;
  audioUrl: string | null;
  audioLicense: string | null;
  audioSourceUrl: string | null;
  definition: string | null;
}

/** Port: Free Dictionary API in production, a fake offline. `null` means "word not in the dictionary". */
export interface DictionaryClient {
  lookup(lemma: string, pos: string): Promise<DictionaryEntry | null>;
}

const ResponseSchema = z.array(
  z.object({
    phonetic: z.string().optional(),
    phonetics: z
      .array(
        z.object({
          text: z.string().optional(),
          audio: z.string().optional(),
          sourceUrl: z.string().optional(),
          license: z.object({ name: z.string().optional(), url: z.string().optional() }).optional(),
        }),
      )
      .default([]),
    meanings: z
      .array(
        z.object({
          partOfSpeech: z.string().optional(),
          definitions: z.array(z.object({ definition: z.string() })).default([]),
        }),
      )
      .default([]),
  }),
);

const AUDIO_PREFERENCE = [/-us\.mp3$/, /-uk\.mp3$/, /\.mp3$/];

/** Picks US audio over UK over any, a transcription (preferring the one next to the chosen audio) and a definition for the part of speech. */
export function parseDictionaryResponse(json: unknown, pos: string): DictionaryEntry | null {
  const parsed = ResponseSchema.safeParse(json);
  if (!parsed.success || parsed.data.length === 0) return null;
  const phonetics = parsed.data.flatMap((e) => e.phonetics);
  const withAudio = phonetics.filter((p) => p.audio?.startsWith("https://"));
  const audio = AUDIO_PREFERENCE.map((re) => withAudio.find((p) => re.test(p.audio!))).find(Boolean);

  const phonetic =
    audio?.text ||
    phonetics.find((p) => p.text)?.text ||
    parsed.data.find((e) => e.phonetic)?.phonetic ||
    null;

  const meanings = parsed.data.flatMap((e) => e.meanings);
  const meaning = meanings.find((m) => m.partOfSpeech === pos && m.definitions.length) ?? meanings.find((m) => m.definitions.length);

  return {
    phonetic,
    audioUrl: audio?.audio ?? null,
    audioLicense: audio ? (audio.license?.name ?? null) : null,
    audioSourceUrl: audio ? (audio.sourceUrl ?? null) : null,
    definition: meaning?.definitions[0]?.definition ?? null,
  };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * https://dictionaryapi.dev: free, no key, rate limited. Answers 404 for unknown words and 429 when
 * called too often: those are retried with backoff (honouring Retry-After).
 */
export class FreeDictionaryClient implements DictionaryClient {
  constructor(
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly options: { baseUrl?: string; retries?: number; backoffMs?: number; wait?: (ms: number) => Promise<void> } = {},
  ) {}

  async lookup(lemma: string, pos: string): Promise<DictionaryEntry | null> {
    const { baseUrl = "https://api.dictionaryapi.dev/api/v2/entries/en/", retries = 4, backoffMs = 2000, wait = sleep } = this.options;
    for (let attempt = 0; ; attempt++) {
      const res = await this.fetchImpl(baseUrl + encodeURIComponent(lemma.toLowerCase()), {
        signal: AbortSignal.timeout(8000),
        headers: { accept: "application/json" },
      });
      if (res.status === 404) return null;
      if (res.ok) return parseDictionaryResponse(await res.json(), pos);
      if ((res.status === 429 || res.status >= 500) && attempt < retries) {
        const retryAfter = Number(res.headers.get("retry-after"));
        await wait(retryAfter > 0 ? retryAfter * 1000 : backoffMs * 2 ** attempt);
        continue;
      }
      throw new Error(`Dictionary responded ${res.status}`);
    }
  }
}

/** Offline stand-in for tests and e2e: a transcription, no audio (the UI falls back to speech synthesis). */
export class FakeDictionaryClient implements DictionaryClient {
  public calls: string[] = [];

  async lookup(lemma: string): Promise<DictionaryEntry | null> {
    this.calls.push(lemma);
    return { phonetic: `/${lemma}/`, audioUrl: null, audioLicense: null, audioSourceUrl: null, definition: `Definition of ${lemma}.` };
  }
}

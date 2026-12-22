import { FakeDictionaryClient, FreeDictionaryClient, parseDictionaryResponse } from "./dictionary";

const RUN = [
  {
    word: "run",
    phonetics: [
      { audio: "https://api.dictionaryapi.dev/media/pronunciations/en/run-au.mp3", sourceUrl: "https://commons.wikimedia.org/a", license: { name: "BY-SA 4.0" } },
      { text: "/ɹʊn/", audio: "" },
      { text: "/ɹʌn/", audio: "https://api.dictionaryapi.dev/media/pronunciations/en/run-us.mp3", sourceUrl: "https://commons.wikimedia.org/b", license: { name: "BY-SA 3.0" } },
    ],
    meanings: [
      { partOfSpeech: "verb", definitions: [{ definition: "To move swiftly." }] },
      { partOfSpeech: "noun", definitions: [{ definition: "Act of running." }] },
    ],
  },
];

it("prefers US audio with its transcription, licence and the definition for the part of speech", () => {
  expect(parseDictionaryResponse(RUN, "noun")).toEqual({
    phonetic: "/ɹʌn/",
    audioUrl: "https://api.dictionaryapi.dev/media/pronunciations/en/run-us.mp3",
    audioLicense: "BY-SA 3.0",
    audioSourceUrl: "https://commons.wikimedia.org/b",
    definition: "Act of running.",
  });
});

it("works without audio and falls back to the first meaning", () => {
  const entry = parseDictionaryResponse([{ phonetic: "/kæt/", phonetics: [], meanings: [{ partOfSpeech: "noun", definitions: [{ definition: "An animal." }] }] }], "verb");
  expect(entry).toEqual({ phonetic: "/kæt/", audioUrl: null, audioLicense: null, audioSourceUrl: null, definition: "An animal." });
});

it("returns null for unexpected payloads", () => {
  expect(parseDictionaryResponse({ title: "No Definitions Found" }, "noun")).toBeNull();
  expect(parseDictionaryResponse([], "noun")).toBeNull();
});

describe("FreeDictionaryClient", () => {
  const respond = (status: number, body: unknown) => vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status }));

  it("looks the word up by lowercase lemma", async () => {
    const fetchImpl = respond(200, RUN);
    const entry = await new FreeDictionaryClient(fetchImpl as unknown as typeof fetch).lookup("Run", "verb");
    expect((fetchImpl.mock.calls[0] as unknown[])[0]).toBe("https://api.dictionaryapi.dev/api/v2/entries/en/run");
    expect(entry?.definition).toBe("To move swiftly.");
  });

  it("maps 404 to null and gives up on persistent failures", async () => {
    expect(await new FreeDictionaryClient(respond(404, {}) as unknown as typeof fetch).lookup("zzz", "noun")).toBeNull();
    const wait = vi.fn(async () => {});
    const failing = respond(500, {});
    await expect(new FreeDictionaryClient(failing as unknown as typeof fetch, { retries: 2, wait }).lookup("cat", "noun")).rejects.toThrow("500");
    expect(failing).toHaveBeenCalledTimes(3);
    expect(wait.mock.calls).toEqual([[2000], [4000]]);
  });

  it("retries when rate limited, honouring Retry-After", async () => {
    const wait = vi.fn(async () => {});
    const fetchImpl = vi
      .fn(async (_url: string) => new Response(JSON.stringify(RUN), { status: 200 }))
      .mockResolvedValueOnce(new Response("{}", { status: 429, headers: { "retry-after": "3" } }));
    const entry = await new FreeDictionaryClient(fetchImpl as unknown as typeof fetch, { wait }).lookup("run", "noun");
    expect(entry?.definition).toBe("Act of running.");
    expect(wait).toHaveBeenCalledWith(3000);
  });
});

it("fake client gives a transcription without audio", async () => {
  const fake = new FakeDictionaryClient();
  expect(await fake.lookup("cat")).toMatchObject({ phonetic: "/cat/", audioUrl: null });
  expect(fake.calls).toEqual(["cat"]);
});

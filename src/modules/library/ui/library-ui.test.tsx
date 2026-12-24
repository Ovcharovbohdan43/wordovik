// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import { ApiError } from "@/lib/api-client";
import { prepareCues, splitSentences } from "../text";
import type { LibraryVideo, LookupResult } from "../types";
import { LibraryHome } from "./LibraryHome";
import { TextReader } from "./TextReader";
import { cueAt, VideoPlayer } from "./VideoPlayer";

const auth = vi.hoisted(() => ({ session: { user: { id: "u1" } } as unknown }));
const api = vi.hoisted(() => ({ lookup: vi.fn(), addDictionaryWord: vi.fn() }));
const words = vi.hoisted(() => ({ addMyWord: vi.fn() }));
const translator = vi.hoisted(() => ({ translate: vi.fn() }));
vi.mock("@/lib/auth/client", () => ({ authClient: { useSession: () => ({ data: auth.session, isPending: false }) } }));
vi.mock("./api", () => api);
vi.mock("@/modules/words/ui/api", () => words);
vi.mock("@/modules/translator/ui/api", () => translator);
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock("next/image", () => ({ default: () => null }));

const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="ru" messages={ru}>{ui}</NextIntlClientProvider>);
const LEFT: LookupResult = {
  translation: "ушёл",
  translationError: null,
  entries: [{ id: "w1", lemma: "leave", pos: "verb", level: "A1", phonetic: "/liːv/", audioUrl: null, translations: ["уходить"], mine: false }],
};
const word = (text: string) => screen.getAllByRole("button", { name: text })[0]!;

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
beforeEach(() => {
  auth.session = { user: { id: "u1" } };
  for (const f of [api.lookup, api.addDictionaryWord, words.addMyWord, translator.translate]) f.mockReset();
  api.lookup.mockResolvedValue(LEFT);
});

const reader = () => show(<TextReader paragraphs={[splitSentences("He left. She stayed at home.")]} phonetics={{ left: "/left/" }} />);

it("shows the translation and the transcription of a tapped word, adds it and translates the sentence", async () => {
  api.addDictionaryWord.mockResolvedValue({ lemma: "leave", phonetic: "/liːv/" });
  translator.translate.mockResolvedValue({ text: "Он ушёл." });
  reader();
  fireEvent.click(word("left"));
  const card = await screen.findByTestId("word-card");
  expect(within(card).getByTestId("word-phonetic")).toHaveTextContent("/left/");
  expect(await within(card).findByTestId("word-translation")).toHaveTextContent("ушёл");
  expect(api.lookup).toHaveBeenCalledWith("left", "He left.", "ru");
  expect(within(card).getByTestId("word-entry")).toHaveTextContent("leave/liːv/глагол, A1уходить");

  fireEvent.click(within(card).getByRole("button", { name: "В мой словарь: leave" }));
  expect(await within(card).findByText("Уже в вашем словаре")).toBeInTheDocument();
  expect(api.addDictionaryWord).toHaveBeenCalledWith("w1", "ru");

  fireEvent.click(within(card).getByRole("button", { name: "Перевести предложение" }));
  expect(await within(card).findByTestId("sentence-translation")).toHaveTextContent("Он ушёл.");
  expect(translator.translate).toHaveBeenCalledWith("He left.", "ru");

  fireEvent.keyDown(card, { key: "Escape" });
  await waitFor(() => expect(screen.queryByTestId("word-card")).toBeNull());
});

it("adds a word that is not in the lists and says why another one cannot be added", async () => {
  api.lookup.mockResolvedValue({ translation: "марсоход", translationError: null, entries: [] });
  words.addMyWord.mockRejectedValueOnce(new ApiError("unknown_word")).mockResolvedValueOnce({ lemma: "stay", phonetic: "/steɪ/" });
  reader();
  fireEvent.click(word("stayed"));
  fireEvent.click(await screen.findByRole("button", { name: "В мой словарь" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Это имя или редкое слово");
  fireEvent.click(screen.getByRole("button", { name: "В мой словарь" }));
  expect(await screen.findByText("Добавлено: stay /steɪ/")).toBeInTheDocument();
});

it("works from the keyboard", async () => {
  reader();
  expect(word("He")).toHaveAttribute("tabindex", "0");
  expect(word("left")).toHaveAttribute("tabindex", "-1");
  word("He").focus();
  fireEvent.keyDown(word("He"), { key: "ArrowRight" });
  expect(word("left")).toHaveFocus();
  fireEvent.keyDown(word("left"), { key: "Enter" });
  expect(await screen.findByTestId("word-card")).toBeInTheDocument();
});

it("shows readable errors", async () => {
  api.lookup.mockRejectedValueOnce(new ApiError("rate_limited"));
  reader();
  fireEvent.click(word("left"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Слишком много переводов подряд");
});

it("gives guests the transcription and an invitation, without a request", async () => {
  auth.session = null;
  reader();
  fireEvent.click(word("left"));
  expect(await screen.findByTestId("word-phonetic")).toHaveTextContent("/left/");
  expect(screen.getByRole("link", { name: "Создать аккаунт" })).toHaveAttribute("href", "/sign-up");
  expect(api.lookup).not.toHaveBeenCalled();
});

describe("video", () => {
  const video: LibraryVideo = {
    id: "v", level: "B1", title: "Stars", about: { ru: "", uk: "" }, duration: 10, sources: [{ src: "https://x/v.mp4", type: "video/mp4" }],
    poster: "/p.webp", credit: "NASA", license: "Public domain", sourceUrl: "https://x",
  };
  const prepared = prepareCues([
    { start: 1, end: 3, text: "Stars are born" },
    { start: 3, end: 5, text: "and stars die. We know." },
  ]);
  const play = vi.fn(async () => undefined);
  const pause = vi.fn();
  let paused = true;

  beforeEach(() => {
    paused = true;
    play.mockClear();
    pause.mockClear();
    Object.defineProperty(HTMLMediaElement.prototype, "paused", { configurable: true, get: () => paused });
    HTMLMediaElement.prototype.play = play;
    HTMLMediaElement.prototype.pause = pause;
  });

  function setup(time: number) {
    show(<VideoPlayer video={video} {...prepared} phonetics={{}} />);
    const el = screen.getByTestId("video") as HTMLVideoElement;
    el.currentTime = time;
    fireEvent.timeUpdate(el);
    return el;
  }

  it("finds the line for a moment and keeps the last one in pauses", () => {
    expect([0, 1, 2.9, 3, 9].map((t) => cueAt(prepared.cues, t))).toEqual([-1, 0, 0, 1, 1]);
  });

  it("waits while a word is open, looks it up in the full sentence and goes on", async () => {
    setup(1.5);
    paused = false;
    const line = screen.getByTestId("subtitle");
    expect(line).toHaveTextContent("Stars are born");
    fireEvent.click(within(line).getByRole("button", { name: "born" }));
    expect(pause).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(api.lookup).toHaveBeenCalledWith("born", "Stars are born and stars die.", "ru"));
    fireEvent.click(await screen.findByRole("button", { name: "Закрыть" }));
    expect(play).toHaveBeenCalledTimes(1);
  });

  it("does not start a video that was paused", async () => {
    setup(1.5);
    fireEvent.click(within(screen.getByTestId("subtitle")).getByRole("button", { name: "born" }));
    fireEvent.click(await screen.findByRole("button", { name: "Закрыть" }));
    expect(play).not.toHaveBeenCalled();
  });

  it("repeats lines, jumps by the transcript, changes speed and translates the whole sentence", async () => {
    translator.translate.mockResolvedValue({ text: "Звёзды рождаются и умирают." });
    const el = setup(4);
    fireEvent.click(screen.getByRole("button", { name: "Повторить фразу" }));
    expect(el.currentTime).toBe(3);
    fireEvent.click(screen.getByRole("button", { name: "Предыдущая фраза" }));
    expect(el.currentTime).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: "Смотреть с 0:03" }));
    expect(el.currentTime).toBe(3);
    fireEvent.click(screen.getByRole("button", { name: "0.75x" }));
    expect(el.playbackRate).toBe(0.75);
    fireEvent.click(within(screen.getByTestId("subtitle")).getByRole("button", { name: "Перевести предложение" }));
    expect(await screen.findByTestId("sentence-translation")).toHaveTextContent("Звёзды рождаются");
    expect(translator.translate).toHaveBeenCalledWith("Stars are born and stars die. We know.", "ru");
  });

  it("says when the video cannot be loaded", () => {
    const el = setup(0);
    fireEvent.error(el.querySelector("source")!);
    expect(screen.getByRole("alert")).toHaveTextContent("Видео не загрузилось");
  });
});

it("filters the library by level", () => {
  const item = { about: "about", minutes: 1 };
  show(
    <LibraryHome
      texts={[{ ...item, id: "a", level: "A1", title: "Easy", words: 90 }, { ...item, id: "c", level: "C1", title: "Hard", words: 300 }]}
      videos={[{ ...item, id: "v", level: "C1", title: "Film", poster: "/p.webp" }]}
    />,
  );
  expect(screen.getAllByRole("link")).toHaveLength(3);
  fireEvent.click(screen.getByRole("button", { name: "A1" }));
  expect(screen.getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/library/texts/a"]);
  expect(screen.getByText(ru.library.noVideos)).toBeInTheDocument();
});

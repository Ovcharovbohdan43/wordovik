// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MotionGlobalConfig } from "motion/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import type { WordSessionData } from "../types";
import { WordSession } from "./WordSession";

const api = vi.hoisted(() => ({ fetchWordSession: vi.fn(), submitWordReview: vi.fn(), reportWordMistake: vi.fn() }));
vi.mock("./api", () => api);
vi.mock("./speech", () => ({ pronounce: vi.fn() }));
const { pronounce } = await import("./speech");

const word = (id: string, lemma: string, tr: string) => ({
  id, lemma, pos: "noun", level: "A1", phonetic: `/${lemma}/`, audioUrl: "https://x/a.mp3", audioLicense: "BY-SA 4.0",
  audioSourceUrl: "https://commons.wikimedia.org/x", example: `The ${lemma}.`, translations: [tr], exampleTranslation: `Пример ${tr}.`,
});

const data: WordSessionData = {
  words: { c: word("c", "cat", "кошка"), d: word("d", "dog", "собака") },
  items: [
    { kind: "intro", wordId: "c" },
    { kind: "quiz", wordId: "c", direction: "forward", options: ["собака", "кошка"], answer: 1 },
    { kind: "quiz", wordId: "d", direction: "reverse", options: ["dog", "cat"], answer: 0 },
  ],
  newCount: 1,
  reviewCount: 1,
  levelUp: null,
};

function setup(onFinish = vi.fn()) {
  render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <WordSession onFinish={onFinish} />
    </NextIntlClientProvider>,
  );
  return onFinish;
}

// Card enter/exit animations overlap two cards for a moment; under a loaded test run that made
// queries flaky. Animations are not what this file tests, so they finish instantly here.
beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});

beforeEach(() => {
  api.fetchWordSession.mockReset().mockResolvedValue(data);
  api.submitWordReview.mockReset().mockResolvedValue({ stage: 1, dueAt: "", learned: false });
  vi.mocked(pronounce).mockClear();
});

it("introduces a word, quizzes it, re-asks missed words without scoring them twice, then summarizes", async () => {
  const onFinish = setup();
  expect(await screen.findByTestId("word-intro")).toHaveTextContent("cat");
  expect(screen.getByTestId("word-translation")).toHaveTextContent("кошка");
  expect(screen.getByText("/cat/")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Wikimedia Commons, BY-SA 4.0/ })).toHaveAttribute("href", "https://commons.wikimedia.org/x");
  await waitFor(() => expect(pronounce).toHaveBeenCalledWith("cat", "https://x/a.mp3"));

  fireEvent.click(screen.getByRole("button", { name: /Понятно, дальше/ }));

  // Quiz 1 answered with the keyboard: right.
  expect(await screen.findByTestId("word-quiz")).toHaveTextContent(ru.words.chooseTranslation);
  fireEvent.keyDown(window, { key: "2" });
  expect(await screen.findByRole("status")).toHaveTextContent("Верно!");
  expect(api.submitWordReview).toHaveBeenCalledWith("c", true, "forward");
  fireEvent.keyDown(window, { key: "Enter" });

  // Quiz 2 (reverse): wrong, so the word comes back at the end.
  expect(await screen.findByTestId("word-prompt")).toHaveTextContent("собака");
  fireEvent.click(screen.getByRole("button", { name: /cat/ }));
  expect(await screen.findByRole("status")).toHaveTextContent("Правильно: dog");
  expect(screen.getByText(ru.words.retryNote)).toBeInTheDocument();
  expect(api.submitWordReview).toHaveBeenLastCalledWith("d", false, "reverse");
  fireEvent.click(screen.getByRole("button", { name: /Дальше/ }));

  // Retry: answered right, not sent again (wait for the previous card's exit animation).
  await waitFor(() => expect(screen.getAllByTestId("word-quiz")).toHaveLength(1));
  await waitFor(() => expect(screen.getByRole("button", { name: /dog/ })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: /dog/ }));
  await screen.findByText("Верно!");
  expect(api.submitWordReview).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: /Дальше/ }));

  const summary = await screen.findByTestId("word-summary");
  expect(summary).toHaveTextContent("1 / 2");
  fireEvent.click(screen.getByRole("button", { name: /К словам/ }));
  expect(onFinish).toHaveBeenCalled();
});

it("shows a translated error when the session cannot load", async () => {
  const { ApiError } = await import("@/lib/api-client");
  api.fetchWordSession.mockRejectedValue(new ApiError("budget_exceeded"));
  setup();
  expect(await screen.findByRole("alert")).toHaveTextContent(ru.errors.budget_exceeded);
});

it("finishes immediately when there is nothing to do", async () => {
  api.fetchWordSession.mockResolvedValue({ words: {}, items: [], newCount: 0, reviewCount: 0 });
  setup();
  await waitFor(() => expect(screen.getByTestId("word-summary")).toBeInTheDocument());
});

it("checks typed answers, forgives a small slip and shows the level-up notice", async () => {
  api.fetchWordSession.mockResolvedValue({
    ...data,
    words: { ...data.words, h: word("h", "house", "дом") },
    items: [
      { kind: "typed", wordId: "h" },
      { kind: "typed", wordId: "c" },
    ],
    levelUp: "B1",
  } satisfies WordSessionData);
  setup();
  expect(await screen.findByTestId("level-up")).toHaveTextContent("B1");
  expect(screen.getByTestId("word-prompt")).toHaveTextContent("дом");
  const input = screen.getByRole("textbox", { name: ru.words.typeWord });
  fireEvent.change(input, { target: { value: "houze" } });
  fireEvent.click(screen.getByRole("button", { name: ru.words.check }));
  expect(await screen.findByTestId("feedback")).toHaveTextContent(ru.words.almost);
  expect(api.submitWordReview).toHaveBeenCalledWith("h", true, "typed");
  expect(pronounce).toHaveBeenCalledWith("house", "https://x/a.mp3");
  fireEvent.click(screen.getByRole("button", { name: /Дальше/ }));

  await waitFor(() => expect(screen.getAllByTestId("word-typed")).toHaveLength(1));
  await waitFor(() => expect(screen.getByTestId("word-prompt")).toHaveTextContent("кошка"));
  fireEvent.change(screen.getByRole("textbox", { name: ru.words.typeWord }), { target: { value: "dog" } });
  fireEvent.submit(screen.getByRole("textbox", { name: ru.words.typeWord }).closest("form")!);
  expect(await screen.findByTestId("feedback")).toHaveTextContent(ru.words.wrong);
  expect(api.submitWordReview).toHaveBeenCalledWith("c", false, "typed");
  expect(screen.queryByTestId("level-up")).not.toBeInTheDocument();
});

it("lets the learner report a mistake in a card without leaving it", async () => {
  api.fetchWordSession.mockResolvedValue(data);
  api.reportWordMistake.mockResolvedValue({ ok: true });
  setup();
  await screen.findByTestId("word-intro");
  fireEvent.click(screen.getByTestId("report-open"));
  const send = screen.getByRole("button", { name: "Отправить" });
  expect(send).toBeDisabled();

  const comment = screen.getByLabelText("Комментарий (необязательно)");
  fireEvent.change(comment, { target: { value: "Должно быть «кот»" } });
  fireEvent.keyDown(comment, { key: "Enter" });
  expect(screen.getByTestId("word-intro")).toBeInTheDocument();

  fireEvent.click(screen.getByLabelText("Перевод слова"));
  fireEvent.click(send);
  expect(await screen.findByTestId("report-thanks")).toHaveTextContent("Спасибо");
  expect(api.reportWordMistake).toHaveBeenCalledWith({ wordId: "c", locale: "ru", reason: "translation", comment: "Должно быть «кот»" });
  expect(screen.getByTestId("word-intro")).toBeInTheDocument();
});

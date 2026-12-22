// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import type { WordsOverview } from "../types";
import { WordsHome } from "./WordsHome";

const api = vi.hoisted(() => ({ saveWordLevel: vi.fn(), fetchWordSession: vi.fn(), submitWordReview: vi.fn() }));
const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("./api", () => api);
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => router,
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));
vi.mock("next/image", () => ({ default: () => null }));

const overview: WordsOverview = {
  level: "A2", dueCount: 3, newLeftToday: 10, newPerDay: 10, learnedCount: 5, learningCount: 8,
  levelTotal: 240, levelSeen: 13, reviewedToday: 0, streak: 2, levelComplete: false, nextLevel: null,
  myWordsCount: 13, moreAvailable: true, totalWords: 8943, wordsByLevel: { A1: 1150, A2: 1408, B1: 2450, B2: 2777, C1: 1158 },
};

const setup = (o: WordsOverview | null) =>
  render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <WordsHome overview={o} />
    </NextIntlClientProvider>,
  );

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});

it("asks a new learner to pick a level and saves it", async () => {
  api.saveWordLevel.mockResolvedValue({ level: "B1" });
  setup(null);
  expect(screen.getByText(ru.words.levelTitle)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: /B1/ }));
  await waitFor(() => expect(api.saveWordLevel).toHaveBeenCalledWith("B1"));
  expect(router.refresh).toHaveBeenCalled();
});

it("shows the plan and starts a session", async () => {
  api.fetchWordSession.mockReturnValue(new Promise(() => {}));
  setup(overview);
  expect(screen.getByText("Уровень A2")).toBeInTheDocument();
  expect(screen.getByText("Повторение: 3. Новые слова: 10.")).toBeInTheDocument();
  expect(screen.getByText("Слов уровня A2 начато: 13 из 240")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Начать занятие/ }));
  expect(await screen.findByRole("status")).toHaveTextContent(ru.words.loading);
});

it("lets the learner keep learning after the daily norm", async () => {
  api.fetchWordSession.mockReturnValue(new Promise(() => {}));
  setup({ ...overview, dueCount: 0, newLeftToday: 0 });
  expect(screen.getByText(ru.words.allDoneMore)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Учить ещё 10 слов" }));
  expect(await screen.findByRole("status")).toHaveTextContent(ru.words.loading);
  expect(api.fetchWordSession).toHaveBeenCalledWith("ru", true);
});

it("says when the day is done and lets the learner change level", () => {
  setup({ ...overview, dueCount: 0, newLeftToday: 0, moreAvailable: false });
  expect(screen.getByText(ru.words.allDone)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Учить ещё/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: ru.words.changeLevel }));
  expect(screen.getByRole("radio", { name: /A2/ })).toHaveAttribute("aria-checked", "true");
  fireEvent.click(screen.getByRole("button", { name: ru.words.cancel }));
  expect(screen.getByText(ru.words.allDone)).toBeInTheDocument();
});

it("shows an error when saving the level fails", async () => {
  api.saveWordLevel.mockRejectedValue(new Error("x"));
  setup(null);
  fireEvent.click(screen.getByRole("radio", { name: /C1/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent(ru.words.saveError);
});

it("links to the learner's dictionary and explains what happens after a finished level", () => {
  const { rerender } = setup({ ...overview, levelComplete: true, nextLevel: "B1", levelSeen: 240 });
  expect(screen.getByRole("link", { name: ru.words.myWords })).toHaveAttribute("href", "/words/my");
  expect(screen.getByTestId("level-complete")).toHaveTextContent("B1");
  rerender(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <WordsHome overview={{ ...overview, level: "C1", levelComplete: true, nextLevel: null }} />
    </NextIntlClientProvider>,
  );
  expect(screen.getByTestId("level-complete")).toHaveTextContent(ru.words.allLevelsDone);
});

it("shows how many words the learner knows and how many the database has, by level", async () => {
  setup(overview);
  const counter = screen.getByTestId("vocabulary-counter");
  await waitFor(() => expect(screen.getByTestId("counter-total").textContent?.replace(/\s/g, "")).toBe("8943"));
  expect(screen.getByTestId("counter-learned")).toHaveTextContent("5");
  expect(counter).toHaveTextContent("13 слов в вашем словаре");
  expect(counter.textContent?.replace(/\s/g, "")).toContain("Выучено5из8943");
  expect(counter.textContent?.replace(/\s/g, "")).toContain("B12450");
});

it("explains why nothing is learned yet while words are still being learned", () => {
  setup({ ...overview, learnedCount: 0, learningCount: 41 });
  expect(screen.getByTestId("counter-hint")).toHaveTextContent("41 слово уже изучается");
  expect(screen.getByTestId("counter-hint")).toHaveTextContent("примерно через 2 недели");
});

it("tells what counts as learned once some words are learned", () => {
  setup(overview);
  expect(screen.getByTestId("counter-hint")).toHaveTextContent("Выученным считается слово");
});

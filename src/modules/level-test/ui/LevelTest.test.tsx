// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import type { LevelResult, LevelTask } from "../types";
import { claimGuestRun } from "./guest-run";
import { LevelTest } from "./LevelTest";

const api = vi.hoisted(() => ({ startLevelTest: vi.fn(), answerLevelQuestion: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());
const net = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("./api", () => api);
vi.mock("@/lib/api-client", async (original) => ({ ...(await original<object>()), request: net.request }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, onClick }: { href: string; children: React.ReactNode; onClick?: () => void }) => (
    <a href={href} onClick={onClick}>
      {children}
    </a>
  ),
  useRouter: () => ({ refresh }),
}));

const setup = (last: LevelResult | null = null, guest = false) =>
  render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <LevelTest length={36} last={last} guest={guest} />
    </NextIntlClientProvider>,
  );

const choice: LevelTask = { skill: "language", kind: "choice", level: "A2", text: "She ___ a doctor.", options: ["is", "are", "am", "be"], extra: false };
const dictation: LevelTask = { skill: "listening", kind: "dictation", level: "C1", text: "", options: [], audio: "/audio/level/x.mp3", extra: false };
const rewrite: LevelTask = { skill: "writing", kind: "rewrite", level: "B1", text: "This school ___ in 1990.", given: "They built this school in 1990.", keyword: "WAS", options: [], extra: true };
const reading: LevelTask = { skill: "reading", kind: "choice", level: "A1", text: "Where is she?", options: ["Here", "There", "Away", "Home"], passage: { title: "A day", text: "She is here." }, extra: false };

const result: LevelResult = {
  level: "C2",
  position: 5.4,
  confidence: 0.83,
  skills: [
    { skill: "language", position: 5.2, level: "C2" },
    { skill: "reading", position: 5.5, level: "C2" },
    { skill: "listening", position: null, level: null },
    { skill: "writing", position: 4.4, level: "C1" },
  ],
  right: 29,
  total: 33,
  review: [
    { id: "1", skill: "language", kind: "choice", level: "A1", text: "He ___ like fish.", yours: "don't", answer: "doesn't", topic: { id: "present_simple", name: "Present Simple" } },
    { id: "2", skill: "reading", kind: "choice", level: "A1", text: "Where is she?", yours: null, answer: "Here", proof: "She is here", passage: { title: "A day", text: "She is here." } },
    { id: "3", skill: "listening", kind: "dictation", level: "A1", text: "", yours: "he put the book", answer: "He put a book", marks: [true, true, false, true], audio: "/a.mp3", transcript: "He put a book" },
    { id: "4", skill: "language", kind: "choice", level: "A1", text: "In ___ it is cold.", yours: "summer", answer: "winter", gloss: { ru: "зима", uk: "зима" } },
  ],
};

it("goes through all kinds of tasks and ends with the level, the skills and the mistakes", async () => {
  const state = (answered: number, task: LevelTask | null, end: LevelResult | null = null) => ({ id: "t", answered, total: 4, task, result: end });
  api.startLevelTest.mockResolvedValue(state(0, choice));
  api.answerLevelQuestion
    .mockResolvedValueOnce(state(1, reading))
    .mockResolvedValueOnce(state(2, dictation))
    .mockResolvedValueOnce(state(3, rewrite))
    .mockResolvedValueOnce(state(4, null, result));
  const { container } = setup();
  fireEvent.click(screen.getByRole("button", { name: ru.level.begin }));

  expect(await screen.findByText("1 из 4")).toBeInTheDocument();
  expect(container.querySelector('[data-fox="test-A2"]')).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "is" }));

  expect(await screen.findByTestId("passage")).toHaveTextContent("She is here.");
  expect(api.answerLevelQuestion).toHaveBeenLastCalledWith("t", 0, "is", undefined);
  fireEvent.click(screen.getByRole("button", { name: ru.level.dontKnow }));

  const box = await screen.findByRole("textbox", { name: ru.level.answerLabel });
  expect(api.answerLevelQuestion).toHaveBeenLastCalledWith("t", 1, null, undefined);
  expect(box).toHaveAttribute("spellcheck", "false");
  const next = screen.getByRole("button", { name: ru.level.next });
  expect(next).toBeDisabled();
  fireEvent.change(box, { target: { value: "He put it" } });
  fireEvent.click(next);

  expect(await screen.findByText("They built this school in 1990.")).toBeInTheDocument();
  expect(screen.getByText("WAS")).toBeInTheDocument();
  expect(screen.getByText(ru.level.extra)).toHaveAttribute("aria-current", "step");
  const field = screen.getByRole("textbox", { name: ru.level.answerLabel });
  // Nothing is left from the last task.
  expect(field).toHaveValue("");
  fireEvent.change(field, { target: { value: "was built" } });
  fireEvent.submit(field.closest("form")!);

  const card = await screen.findByTestId("level-result");
  expect(api.answerLevelQuestion).toHaveBeenLastCalledWith("t", 3, "was built", undefined);
  expect(card).toHaveTextContent("Ваш уровень: C2");
  expect(card).toHaveTextContent(/83\s%/);
  // Word lists end at C1.
  expect(card).toHaveTextContent("подбираются от уровня C1");
  expect(screen.getByTestId("skill-writing")).toHaveTextContent("C1");
  expect(screen.getByTestId("skill-listening")).toHaveTextContent(ru.level.notTested);
  expect(refresh).toHaveBeenCalled();
});

it("shows the last result with every mistake explained, and a way to retake the test", async () => {
  api.startLevelTest.mockRejectedValue(new Error("x"));
  setup(result);
  const [grammar, words, read, heard] = screen.getAllByTestId("mistake");
  expect(grammar).toHaveTextContent("He doesn't like fish.");
  expect(grammar).toHaveTextContent("Ваш ответdon't");
  expect(within(grammar!).getByRole("link")).toHaveAttribute("href", "/reference/present_simple");
  expect(words).toHaveTextContent("зима");
  expect(read).toHaveTextContent(ru.level.dontKnow);
  expect(read).toHaveTextContent("She is here");
  expect(within(heard!).getByText("a", { exact: false, selector: ".text-destructive.underline" })).toHaveTextContent("пропущено или неверно");
  expect(screen.queryByText(ru.level.shortRun)).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: ru.level.again }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});

it("lets a recording be heard twice and the listening be skipped", async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  api.startLevelTest.mockResolvedValue({ id: "t", answered: 0, total: 9, task: dictation, result: null });
  api.answerLevelQuestion.mockResolvedValue({ id: "t", answered: 1, total: 3, task: choice, result: null });
  setup();
  fireEvent.click(screen.getByRole("button", { name: ru.level.begin }));
  const listen = await screen.findByRole("button", { name: ru.level.listen });
  fireEvent.click(listen);
  expect(await screen.findByText("Осталось 1 прослушивание")).toBeInTheDocument();
  fireEvent.click(listen);
  expect(await screen.findByText("Прослушиваний больше нет")).toBeInTheDocument();
  expect(listen).toBeDisabled();
  expect(play).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: ru.level.skipListening }));
  await waitFor(() => expect(api.answerLevelQuestion).toHaveBeenLastCalledWith("t", 0, null, true));
});

describe("without an account", () => {
  const KEY = "wordovik:level-guest";
  const state = (answered: number, task: LevelTask | null, end: LevelResult | null = null) => ({ id: "g", answered, total: 2, task, result: end, token: `token-${answered}` });
  const bodies = () => net.request.mock.calls.map(([url, init]) => [url, JSON.parse(init.body)]);
  beforeEach(() => {
    localStorage.clear();
    net.request.mockReset();
    refresh.mockReset();
  });

  it("keeps the run in the browser and ends with an invitation to sign up", async () => {
    net.request.mockResolvedValueOnce(state(0, choice)).mockResolvedValueOnce(state(1, null, result));
    setup(null, true);
    fireEvent.click(screen.getByRole("button", { name: ru.level.begin }));
    fireEvent.click(await screen.findByRole("button", { name: "is" }));
    const [invitation] = await screen.findAllByTestId("save-result");
    expect(invitation).toHaveTextContent("разбор 4 ошибок");
    expect(invitation).toHaveTextContent("подберутся под C1");
    expect(bodies()).toEqual([["/api/level/guest", {}], ["/api/level/guest", { token: "token-0", index: 0, answer: "is" }]]);
    expect(refresh).not.toHaveBeenCalled();
    // Training needs an account.
    expect(screen.queryByRole("link", { name: ru.level.train })).not.toBeInTheDocument();
    expect(screen.queryByText(/подбираются от уровня/)).not.toBeInTheDocument();
    expect(within(invitation!).getByRole("link", { name: ru.level.guest.signUp })).toHaveAttribute("href", "/sign-up");
  });

  it("shows the result again on the next visit, and a new test starts from zero", async () => {
    localStorage.setItem(KEY, JSON.stringify({ token: "old", done: true }));
    net.request.mockResolvedValueOnce(state(2, null, result)).mockResolvedValueOnce(state(0, choice));
    setup(null, true);
    expect(await screen.findByTestId("level-result")).toHaveTextContent("Ваш уровень: C2");
    fireEvent.click(screen.getByRole("button", { name: ru.level.again }));
    expect(await screen.findByRole("button", { name: "is" })).toBeInTheDocument();
    expect(bodies().map(([, body]) => body)).toEqual([{ token: "old" }, {}]);
  });

  it("gives the run to a new account, and to an existing one only when asked", async () => {
    const save = (more = {}) => localStorage.setItem(KEY, JSON.stringify({ token: "t", done: true, ...more }));
    net.request.mockResolvedValue({ level: "C2" });
    await claimGuestRun({ isNew: true });
    expect(net.request).not.toHaveBeenCalled();

    save();
    await claimGuestRun({ isNew: false });
    expect(net.request).not.toHaveBeenCalled();
    save({ wanted: true });
    await claimGuestRun({ isNew: false });
    save();
    await claimGuestRun({ isNew: true });
    expect(bodies()).toEqual(Array(2).fill(["/api/level/claim", { token: "t" }]));
    expect(localStorage.getItem(KEY)).toBeNull();

    // A failure does not get in the way and loses nothing.
    save();
    net.request.mockRejectedValue(new Error("x"));
    await claimGuestRun({ isNew: true });
    expect(localStorage.getItem(KEY)).not.toBeNull();
  });
});

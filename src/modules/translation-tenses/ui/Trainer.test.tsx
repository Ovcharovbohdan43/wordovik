// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import { Trainer } from "./Trainer";

const api = vi.hoisted(() => ({ fetchNextExercise: vi.fn(), submitAttempt: vi.fn(), reportVerdict: vi.fn() }));
vi.mock("./api", async (orig) => ({ ...(await orig<typeof import("./api")>()), ...api }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

const { ApiError } = await import("./api");

function setup() {
  return render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <Trainer initialTenses={["past_simple"]} />
    </NextIntlClientProvider>,
  );
}

const exercise = { id: "e1", tenseId: "past_simple", level: "A1", sourceText: "Я пришёл.", reason: { kind: "new" }, hints: { marker: "пришёл", start: "I" } };
const feedback = (ok: boolean) => ({
  attemptId: "a1",
  isCorrect: ok,
  checkedBy: "ai",
  accepted: ["I came.", "I arrived."],
  feedback: { is_correct: ok, used_tense: "past_simple", corrected_answer: "I came", errors: ok ? [] : [{ type: "verb_form", fragment: "come", correct_form: "came", explanation: "-", rule_tense: null, rule_section: null }], summary: "" },
});

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  api.fetchNextExercise.mockReset();
  api.submitAttempt.mockReset();
});

it("loads an exercise, checks the answer and shows feedback", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockResolvedValue({
    attemptId: "a1",
    isCorrect: true,
    checkedBy: "exact",
    accepted: ["I came."],
    feedback: { is_correct: true, used_tense: "past_simple", corrected_answer: "I came", errors: [], summary: "" },
  });
  setup();
  expect(await screen.findByTestId("source-text")).toHaveTextContent("Я пришёл.");
  expect(screen.getByTestId("trainer-intro")).toHaveTextContent("Ошибаться можно");
  expect(api.fetchNextExercise).toHaveBeenCalledWith(["past_simple"], "ru", []);

  fireEvent.change(screen.getByLabelText("Ваш перевод"), { target: { value: "I came" } });
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  expect(await screen.findByTestId("feedback")).toHaveTextContent("Верно!");
  expect(api.submitAttempt).toHaveBeenCalledWith("e1", "I came", "ru", { guessedTense: undefined, hinted: undefined });
  expect(screen.getByRole("button", { name: "Следующее предложение" })).toBeInTheDocument();
});

it("shows a localized error message for API error codes", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockRejectedValue(new ApiError("quota_exceeded"));
  setup();
  fireEvent.change(await screen.findByLabelText("Ваш перевод"), { target: { value: "x" } });
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Дневной лимит проверок исчерпан");
});

it("tells the user when there are no exercises or no tenses", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise: null, focus: [], fixed: [] });
  setup();
  expect(await screen.findByText(ru.train.noExercises)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Сбросить" }));
  await waitFor(() => expect(screen.getByText(ru.train.noTenses)).toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Начать" })).toBeDisabled();
});

it("replaces the sentence when its tense is switched off, but not one being answered", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  setup();
  await screen.findByTestId("source-text");
  fireEvent.click(screen.getByLabelText("Present Simple"));
  expect(api.fetchNextExercise).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByLabelText("Past Simple"));
  await waitFor(() => expect(api.fetchNextExercise).toHaveBeenLastCalledWith(["present_simple"], "ru", ["e1"]));
  await waitFor(() => expect(screen.getByLabelText("Ваш перевод")).toBeEnabled());
  fireEvent.change(screen.getByLabelText("Ваш перевод"), { target: { value: "I" } });
  fireEvent.click(screen.getByLabelText("Future Simple"));
  expect(api.fetchNextExercise).toHaveBeenCalledTimes(2);
});

it("lets the learner correct a mistake before moving on", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockResolvedValue(feedback(false));
  setup();
  fireEvent.change(await screen.findByLabelText("Ваш перевод"), { target: { value: "I come" } });
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  const field = await screen.findByLabelText(ru.train.fix.label);
  expect(field).toHaveValue("I come");
  // The answer stays hidden until asked for, and the same text is not a correction.
  expect(screen.queryByTestId("right-answer")).not.toBeInTheDocument();
  expect(screen.getByTestId("feedback")).not.toHaveTextContent("came");
  expect(screen.getByText("come", { selector: "mark" })).toBeInTheDocument();
  await waitFor(() => expect(field).toHaveFocus());
  expect(screen.getByRole("button", { name: ru.train.fix.check })).toBeDisabled();

  fireEvent.change(field, { target: { value: "I comed" } });
  fireEvent.keyDown(field, { key: "Enter" });
  expect(await screen.findByText(ru.train.fix.notYet)).toBeInTheDocument();

  // Another known right answer counts too.
  fireEvent.change(field, { target: { value: "I arrived" } });
  fireEvent.keyDown(field, { key: "Enter" });
  expect(await screen.findByTestId("fixed")).toHaveTextContent("I arrived");
  await waitFor(() => expect(screen.getByRole("button", { name: ru.train.next })).toHaveFocus());
  expect(screen.getByRole("list", { name: ru.train.sessionHistory })).toHaveTextContent(ru.train.fixedAnswer);
  expect(api.submitAttempt).toHaveBeenCalledTimes(1);
});

it("puts the shown answer in place of the learner's own, with the missing words marked", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockResolvedValue(feedback(false));
  setup();
  fireEvent.change(await screen.findByLabelText("Ваш перевод"), { target: { value: "I come" } });
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  fireEvent.click(await screen.findByRole("button", { name: ru.train.fix.reveal }));
  const shown = screen.getByTestId("right-answer");
  expect(shown).toHaveTextContent("I came");
  expect([...shown.querySelectorAll("mark")].map((m) => m.textContent)).toEqual([expect.stringMatching(/^came/)]);
  expect(screen.queryByLabelText(ru.train.fix.label)).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("button", { name: ru.train.next })).toHaveFocus());
  // It was shown, not corrected.
  expect(screen.getByRole("list", { name: ru.train.sessionHistory })).not.toHaveTextContent(ru.train.fixedAnswer);
});

it("ends a set of ten with a summary and starts the next one", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockImplementation(async () => feedback(api.submitAttempt.mock.calls.length > 2));
  setup();
  for (let i = 1; i <= 10; i++) {
    const input = await screen.findByLabelText("Ваш перевод");
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
    fireEvent.click(await screen.findByRole("button", { name: i < 10 ? ru.train.next : ru.train.toSummary }));
  }
  const summary = await screen.findByTestId("set-summary");
  expect(summary).toHaveTextContent("Верно с первого раза: 8 из 10.");
  expect(summary).toHaveTextContent("Форма глагола: 2 предложения");
  expect(summary).toHaveTextContent("2 предложения с ошибками вернутся");
  fireEvent.click(screen.getByRole("button", { name: ru.train.set.more }));
  expect(await screen.findByTestId("source-text")).toBeInTheDocument();
  expect(screen.getByText("0 из 10")).toBeInTheDocument();
});

it("tracks the session, moves on with Enter after feedback and can skip", async () => {
  const second = { ...exercise, id: "e2", sourceText: "Я ушёл." };
  api.fetchNextExercise.mockResolvedValueOnce({ exercise, focus: [], fixed: [] }).mockResolvedValueOnce({ exercise: second, focus: [], fixed: [] }).mockResolvedValueOnce({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockResolvedValue(feedback(false));
  setup();
  const input = await screen.findByLabelText("Ваш перевод");
  await waitFor(() => expect(input).toHaveFocus());

  fireEvent.change(input, { target: { value: "I come" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(await screen.findByTestId("feedback")).toHaveTextContent("Есть ошибки");

  const history = screen.getByRole("list", { name: ru.train.sessionHistory });
  expect(history).toHaveTextContent(ru.train.incorrect);
  expect(screen.getByText(ru.train.sessionAnswers).nextSibling).toHaveTextContent("1");

  // A second Enter does not skip the correction.
  fireEvent.keyDown(window, { key: "Enter" });
  expect(api.fetchNextExercise).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText(ru.train.fix.label), { target: { value: "I came" } });
  fireEvent.click(screen.getByRole("button", { name: ru.train.fix.check }));
  await screen.findByTestId("fixed");
  fireEvent.keyDown(window, { key: "Enter" });
  expect(await screen.findByText("Я ушёл.")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: ru.train.skip }));
  await waitFor(() => expect(api.fetchNextExercise).toHaveBeenCalledTimes(3));
  expect(api.submitAttempt).toHaveBeenCalledTimes(1);
});

it("opens hints step by step, reports only the telling ones, and resets them for the next sentence", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockResolvedValue(feedback(true));
  setup();
  await screen.findByTestId("source-text");
  expect(screen.queryByTestId("tense-hint")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: ru.train.hints.first }));
  expect(screen.getByTestId("marker")).toHaveTextContent("пришёл");
  expect(screen.queryByTestId("tense-hint")).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByLabelText("Ваш перевод")).toHaveFocus());
  fireEvent.click(screen.getByRole("button", { name: ru.train.hints.more }));
  expect(screen.getByTestId("tense-hint")).toHaveTextContent("Past Simple");
  fireEvent.click(screen.getByRole("button", { name: ru.train.hints.more }));
  expect(screen.getByTestId("hints")).toHaveTextContent("Ответ начинается так: I...");
  expect(screen.queryByRole("button", { name: ru.train.hints.more })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: ru.train.skip }));
  await waitFor(() => expect(screen.queryByTestId("tense-hint")).not.toBeInTheDocument());

  // The time word alone does not give the tense away.
  fireEvent.click(screen.getByRole("button", { name: ru.train.hints.first }));
  fireEvent.change(screen.getByLabelText("Ваш перевод"), { target: { value: "I came" } });
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  await waitFor(() => expect(api.submitAttempt).toHaveBeenCalledWith("e1", "I came", "ru", { guessedTense: undefined, hinted: undefined }));
});

it("shows the answer and the reason to a learner who does not know, and asks to copy it", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockResolvedValue({ ...feedback(false), checkedBy: "none", feedback: { is_correct: false, used_tense: null, corrected_answer: "I came.", errors: [], summary: "" } });
  setup();
  await screen.findByTestId("source-text");
  fireEvent.click(screen.getByRole("button", { name: ru.train.dontKnow }));
  expect(await screen.findByTestId("right-answer")).toHaveTextContent("I came.");
  expect(api.submitAttempt).toHaveBeenCalledWith("e1", "", "ru", { guessedTense: undefined, hinted: undefined, gaveUp: true });
  expect(screen.getByTestId("feedback")).not.toHaveTextContent(ru.train.incorrect);
  expect(screen.getByTestId("about-answer")).toHaveTextContent(ru.train.about.why.past_simple);
  expect(screen.getByTestId("about-answer")).toHaveTextContent("I arrived.");
  expect(screen.getByLabelText(ru.train.fix.copyLabel)).toHaveValue("");
  expect(screen.queryByTestId("disagree")).not.toBeInTheDocument();
});

it("lets the learner disagree with the verdict", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockResolvedValue(feedback(false));
  api.reportVerdict.mockResolvedValue({ ok: true });
  setup();
  fireEvent.change(await screen.findByLabelText("Ваш перевод"), { target: { value: "I come" } });
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  fireEvent.click(await screen.findByRole("button", { name: ru.train.disagree.send }));
  expect(await screen.findByText(ru.train.disagree.thanks)).toBeInTheDocument();
  expect(api.reportVerdict).toHaveBeenCalledWith("a1");
});

it("keeps the text and the focus when a check fails", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockRejectedValue(new ApiError("ai_unavailable"));
  setup();
  const input = await screen.findByLabelText("Ваш перевод");
  fireEvent.change(input, { target: { value: "I came" } });
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  await screen.findByRole("alert");
  expect(input).toHaveValue("I came");
  await waitFor(() => expect(input).toHaveFocus());
});

describe("coming back", () => {
  const renderWith = (props: Partial<React.ComponentProps<typeof Trainer>>) =>
    render(
      <NextIntlClientProvider locale="ru" messages={ru}>
        <Trainer initialTenses={["past_simple"]} {...props} />
      </NextIntlClientProvider>,
    );

  it("keeps today's results and goes straight to a sentence, without the introduction", async () => {
    api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
    renderWith({ initialState: { totalAnswers: 40, today: [true, false, true, true], recentTenses: ["past_simple"] } });
    expect(await screen.findByTestId("source-text")).toHaveTextContent("Я пришёл.");
    expect(screen.queryByTestId("trainer-intro")).not.toBeInTheDocument();
    expect(screen.getByText(ru.train.sessionAnswers).nextSibling).toHaveTextContent("4");
    expect(screen.getByText(ru.train.sessionCorrect).nextSibling).toHaveTextContent("3");
  });

  it("goes on with the same set, sentence and text after a reload, for the same learner only", async () => {
    api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
    api.submitAttempt.mockResolvedValue(feedback(true));
    const first = renderWith({ userId: "u1" });
    fireEvent.change(await screen.findByLabelText("Ваш перевод"), { target: { value: "I came" } });
    fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
    fireEvent.click(await screen.findByRole("button", { name: ru.train.next }));
    await waitFor(() => expect(screen.getByLabelText("Ваш перевод")).toHaveValue(""));
    fireEvent.change(screen.getByLabelText("Ваш перевод"), { target: { value: "I ca" } });
    first.unmount();

    const again = renderWith({ userId: "u1" });
    expect(await screen.findByLabelText("Ваш перевод")).toHaveValue("I ca");
    expect(screen.getByText("1 из 10")).toBeInTheDocument();
    expect(api.fetchNextExercise).toHaveBeenCalledTimes(2);
    again.unmount();

    renderWith({ userId: "u2" });
    expect(await screen.findByLabelText("Ваш перевод")).toHaveValue("");
    expect(screen.getByText("0 из 10")).toBeInTheDocument();
  });

  it("remembers the chosen tenses on this device, unless a link chose them", async () => {
    api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
    const first = renderWith({});
    fireEvent.click(screen.getByLabelText("Present Perfect"));
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem("wordovik:train-tenses")!)).toEqual(["past_simple", "present_perfect"]));
    first.unmount();

    const again = renderWith({ initialTenses: ["future_simple"] });
    await waitFor(() => expect(screen.getByLabelText("Present Perfect")).toBeChecked());
    expect(screen.getByLabelText("Future Simple")).not.toBeChecked();
    again.unmount();

    renderWith({ initialTenses: ["future_simple"], fromLink: true });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByLabelText("Future Simple")).toBeChecked();
    expect(screen.getByLabelText("Present Perfect")).not.toBeChecked();
  });
});

it("mixed mode asks for the tense first and explains a wrong guess", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  setup();
  await screen.findByTestId("source-text");
  fireEvent.click(screen.getByRole("button", { name: "Смешанный" }));
  const quiz = await screen.findByTestId("tense-quiz");
  // One tense is not a choice, so the mode switches all of them on.
  expect(JSON.parse(window.localStorage.getItem("wordovik:train-tenses")!)).toHaveLength(12);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

  const wrong = [...quiz.querySelectorAll("button")].find((b) => b.textContent !== "Past Simple")!;
  fireEvent.click(wrong);
  expect(screen.getByTestId("tense-verdict")).toHaveTextContent(`Здесь нужно Past Simple, а не ${wrong.textContent}.`);
  expect(screen.getByTestId("tense-verdict")).toHaveTextContent("Время угадано: 0 из 1");
  await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
});

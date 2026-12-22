// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import { Trainer } from "./Trainer";

const api = vi.hoisted(() => ({ fetchNextExercise: vi.fn(), submitAttempt: vi.fn() }));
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

const exercise = { id: "e1", tenseId: "past_simple", level: "A1", sourceText: "Я пришёл.", reason: { kind: "new" } };

beforeEach(() => {
  window.localStorage.clear();
  api.fetchNextExercise.mockReset();
  api.submitAttempt.mockReset();
});

it("loads an exercise, checks the answer and shows feedback", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockResolvedValue({
    attemptId: "a1",
    isCorrect: true,
    checkedBy: "exact",
    feedback: { is_correct: true, used_tense: "past_simple", corrected_answer: "I came", errors: [], summary: "" },
  });
  setup();
  expect(screen.getByTestId("trainer-intro")).toHaveTextContent("Тренажёр грамматики английских времён");
  fireEvent.click(screen.getByRole("button", { name: "Начать" }));
  expect(await screen.findByTestId("source-text")).toHaveTextContent("Я пришёл.");
  expect(screen.queryByTestId("trainer-intro")).not.toBeInTheDocument();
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
  fireEvent.click(screen.getByRole("button", { name: "Начать" }));
  fireEvent.change(await screen.findByLabelText("Ваш перевод"), { target: { value: "x" } });
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Дневной лимит проверок исчерпан");
});

it("tells the user when there are no exercises or no tenses", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise: null, focus: [], fixed: [] });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Начать" }));
  expect(await screen.findByText(ru.train.noExercises)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Сбросить" }));
  await waitFor(() => expect(screen.getByText(ru.train.noTenses)).toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Начать" })).toBeDisabled();
});

it("tracks the session, moves on with Enter after feedback and can skip", async () => {
  const second = { ...exercise, id: "e2", sourceText: "Я ушёл." };
  api.fetchNextExercise.mockResolvedValueOnce({ exercise, focus: [], fixed: [] }).mockResolvedValueOnce({ exercise: second, focus: [], fixed: [] }).mockResolvedValueOnce({ exercise, focus: [], fixed: [] });
  api.submitAttempt.mockResolvedValue({
    attemptId: "a1",
    isCorrect: false,
    checkedBy: "ai",
    feedback: { is_correct: false, used_tense: "present_simple", corrected_answer: "I came", errors: [], summary: "" },
  });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Начать" }));
  const input = await screen.findByLabelText("Ваш перевод");
  await waitFor(() => expect(input).toHaveFocus());

  fireEvent.change(input, { target: { value: "I come" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(await screen.findByTestId("feedback")).toHaveTextContent("Есть ошибки");

  const history = screen.getByRole("list", { name: ru.train.sessionHistory });
  expect(history).toHaveTextContent(ru.train.incorrect);
  expect(screen.getByText(ru.train.sessionAnswers).nextSibling).toHaveTextContent("1");

  fireEvent.keyDown(window, { key: "Enter" });
  expect(await screen.findByText("Я ушёл.")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: ru.train.skip }));
  await waitFor(() => expect(api.fetchNextExercise).toHaveBeenCalledTimes(3));
  expect(api.submitAttempt).toHaveBeenCalledTimes(1);
});

it("hides the target tense until the hint is requested, and resets it for the next sentence", async () => {
  api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Начать" }));
  await screen.findByTestId("source-text");
  expect(screen.queryByTestId("tense-hint")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: ru.train.showHint }));
  expect(await screen.findByTestId("tense-hint")).toHaveTextContent("Past Simple");
  expect(screen.getByLabelText("Ваш перевод")).toHaveFocus();

  fireEvent.click(screen.getByRole("button", { name: ru.train.skip }));
  await waitFor(() => expect(screen.queryByTestId("tense-hint")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: ru.train.showHint })).toBeInTheDocument();
});

describe("coming back", () => {
  const renderWith = (props: Partial<React.ComponentProps<typeof Trainer>>) =>
    render(
      <NextIntlClientProvider locale="ru" messages={ru}>
        <Trainer initialTenses={["past_simple"]} {...props} />
      </NextIntlClientProvider>,
    );

  it("keeps today's results and offers to continue instead of the introduction", async () => {
    api.fetchNextExercise.mockResolvedValue({ exercise, focus: [], fixed: [] });
    renderWith({ initialState: { totalAnswers: 40, today: [true, false, true, true], recentTenses: ["past_simple"] } });
    expect(screen.queryByTestId("trainer-intro")).not.toBeInTheDocument();
    expect(screen.getByTestId("trainer-welcome")).toHaveTextContent("Сегодня 4 ответа, верно 3");
    expect(screen.getByRole("list", { name: "Результаты сессии" }).querySelectorAll(".bg-success")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));
    expect(await screen.findByTestId("source-text")).toHaveTextContent("Я пришёл.");
  });

  it("says so when there is nothing today yet", () => {
    renderWith({ initialState: { totalAnswers: 5, today: [], recentTenses: [] } });
    expect(screen.getByTestId("trainer-welcome")).toHaveTextContent("Сегодня вы ещё не занимались");
  });

  it("remembers the chosen tenses on this device, unless a link chose them", async () => {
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
  fireEvent.click(screen.getByRole("button", { name: "Смешанный" }));
  fireEvent.click(screen.getByRole("button", { name: "Начать" }));
  const quiz = await screen.findByTestId("tense-quiz");
  // One tense is not a choice, so the mode switches all of them on.
  expect(api.fetchNextExercise.mock.calls[0]![0]).toHaveLength(12);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

  const wrong = [...quiz.querySelectorAll("button")].find((b) => b.textContent !== "Past Simple")!;
  fireEvent.click(wrong);
  expect(screen.getByTestId("tense-verdict")).toHaveTextContent(`Здесь нужно Past Simple, а не ${wrong.textContent}.`);
  expect(screen.getByTestId("tense-verdict")).toHaveTextContent("Время угадано: 0 из 1");
  expect(screen.getByRole("textbox")).toHaveFocus();
});

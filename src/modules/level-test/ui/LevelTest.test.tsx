// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import { LevelTest } from "./LevelTest";

const api = vi.hoisted(() => ({ startLevelTest: vi.fn(), answerLevelQuestion: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("./api", () => api);
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
  useRouter: () => ({ refresh }),
}));

const setup = (current: "B1" | null) =>
  render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <LevelTest current={current} />
    </NextIntlClientProvider>,
  );
const question = (level: string) => ({ level, text: "She ___ a doctor.", options: ["is", "are", "am", "be"] });

it("asks with the fox of the question's level and ends with the level and its fox", async () => {
  api.startLevelTest.mockResolvedValue({ id: "t", answered: 0, total: 2, question: question("A2"), result: null });
  api.answerLevelQuestion
    .mockResolvedValueOnce({ id: "t", answered: 1, total: 2, question: question("C1"), result: null })
    .mockResolvedValueOnce({ id: "t", answered: 2, total: 2, question: null, result: { level: "C2", right: 1, mistakes: [{ text: "He ___ like fish.", answer: "doesn't" }] } });
  const { container } = setup(null);
  fireEvent.click(screen.getByRole("button", { name: ru.level.begin }));
  expect(await screen.findByText("1 из 2")).toBeInTheDocument();
  expect(container.querySelector('[data-fox="test-A2"]')).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "is" }));
  expect(await screen.findByText("2 из 2")).toBeInTheDocument();
  expect(api.answerLevelQuestion).toHaveBeenLastCalledWith("t", 0, "is");
  expect(container.querySelector('[data-fox="test-C1"]')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("button", { name: ru.level.dontKnow })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: ru.level.dontKnow }));
  const result = await screen.findByTestId("level-result");
  expect(api.answerLevelQuestion).toHaveBeenLastCalledWith("t", 1, null);
  expect(result).toHaveTextContent("Ваш уровень: C2");
  // Word lists end at C1.
  expect(result).toHaveTextContent("подбираются от уровня C1");
  expect(container.querySelector('[data-fox="levels-C2"]')).toBeInTheDocument();
  expect(screen.getByText("doesn't")).toBeInTheDocument();
  expect(refresh).toHaveBeenCalled();
});

it("shows the known level and a way to retake the test, and reports errors", async () => {
  api.startLevelTest.mockRejectedValue(new Error("x"));
  setup("B1");
  expect(screen.getByTestId("current-level")).toHaveTextContent("B1, средний");
  fireEvent.click(screen.getByRole("button", { name: ru.level.again }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});

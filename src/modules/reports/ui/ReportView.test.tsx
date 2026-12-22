// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import { report, stats } from "../fixtures";
import { ReportView, signed } from "./ReportView";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));

const setup = (r = report) =>
  render(
    <NextIntlClientProvider locale="ru" messages={ru} timeZone="UTC">
      <ReportView report={r} />
    </NextIntlClientProvider>,
  );

it("shows the text next to the week's numbers", () => {
  setup();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Стабильная неделя");
  expect(screen.getByText("с 7 декабря по 13 декабря")).toBeInTheDocument();
  expect(screen.getByText("75%")).toBeInTheDocument();
  expect(screen.getByText("+25 п.п. к прошлой неделе")).toBeInTheDocument();
  expect(screen.getByText("+6 к прошлой неделе")).toBeInTheDocument();
  expect(screen.getByText("3 из 7")).toBeInTheDocument();
  expect(within(screen.getByTestId("strengths")).getByText("7 из 8 верно.")).toBeInTheDocument();
  expect(within(screen.getByTestId("weaknesses")).getByText("Повторите правило Present Perfect.")).toBeInTheDocument();
  expect(within(screen.getByTestId("next-week")).getByText("Пять заданий на Present Perfect в день.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Тренировать Present Perfect" })).toHaveAttribute("href", "/train?tenses=present_perfect");
  expect(screen.getByRole("link", { name: /К прогрессу/ })).toHaveAttribute("href", "/progress");
});

it("handles a week of words only with no previous week", () => {
  setup({ ...report, stats: { ...stats, answers: 0, correct: 0, tenses: [], previous: { answers: 0, correct: 0 } } });
  expect(screen.getByText("На этой неделе вы занимались только словами.")).toBeInTheDocument();
  expect(screen.getAllByText("На прошлой неделе ответов не было")).toHaveLength(2);
  expect(screen.queryByText(/к прошлой неделе/)).not.toBeInTheDocument();
  expect(screen.getByText("0%")).toBeInTheDocument();
});

it("formats signed deltas with a real minus", () => {
  expect(signed(3)).toBe("+3");
  expect(signed(-2)).toBe("\u22122");
  expect(signed(0)).toBe("0");
});

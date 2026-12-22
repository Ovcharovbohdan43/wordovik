// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TENSES } from "@/modules/tenses/tenses";
import ru from "../../../../messages/ru.json";
import type { TheoryProgress } from "@/modules/grammar/reading";
import { DashboardView, type DashboardViewData } from "./DashboardView";

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/image", () => ({ default: () => null }));

const NOW = "2026-12-20T12:00:00.000Z";

function data(overrides: Partial<DashboardViewData> = {}): DashboardViewData {
  const tenses = TENSES.map((t) => ({
    tenseId: t.id,
    name: t.name,
    group: t.group,
    attempts: t.id === "past_simple" ? 12 : 0,
    correct: t.id === "past_simple" ? 6 : 0,
    accuracy: t.id === "past_simple" ? 0.5 : null,
    level: t.id === "past_simple" ? ("learning" as const) : ("new" as const),
  }));
  return {
    totals: { attempts: 12, correct: 6, accuracy: 0.5 },
    today: { attempts: 5, goal: 20 },
    wordsToday: { introduced: 4, goal: 10, reviewed: 7 },
    due: { words: 0, sentences: 0, sentenceTenses: [] },
    streak: 2,
    week: Array.from({ length: 7 }, (_, i) => ({
      day: `2026-12-${14 + i}`,
      attempts: i === 6 ? 5 : i,
      correct: 1,
    })),
    tenses,
    recommended: ["past_simple", "present_simple", "future_simple"],
    masteredCount: 0,
    recent: [
      {
        id: "a1",
        tenseId: "past_simple",
        sourceText: "Я пришёл.",
        answer: "I came.",
        isCorrect: true,
        createdAt: "2026-12-20T11:50:00.000Z",
      },
      {
        id: "a2",
        tenseId: "past_simple",
        sourceText: "Я ушёл.",
        answer: "I go.",
        isCorrect: false,
        createdAt: "2026-12-20T11:40:00.000Z",
      },
    ],
    ...overrides,
  };
}

const THEORY: TheoryProgress = { readToday: 0, goal: 1, readTotal: 5, total: 58, next: "pronouns" };

function setup(d: DashboardViewData, theory: TheoryProgress = THEORY, level: "B1" | null = null) {
  return render(
    <NextIntlClientProvider locale="ru" messages={ru} timeZone="UTC">
      <TooltipProvider>
        <DashboardView name="Анна" data={d} level={level} theory={theory} now={NOW} />
      </TooltipProvider>
    </NextIntlClientProvider>,
  );
}

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

it("shows greeting, goal progress, recommended tenses and recent answers", () => {
  setup(data());
  expect(
    screen.getByRole("heading", { name: "Привет, Анна!" }),
  ).toBeInTheDocument();
  expect(screen.getByText(/осталось 15/)).toBeInTheDocument();
  expect(
    screen.getByRole("progressbar", { name: "Цель дня: Предложения" }),
  ).toHaveAttribute("aria-valuenow", "5");

  const cta = screen.getByRole("link", { name: /Продолжить тренировку/ });
  expect(cta).toHaveAttribute(
    "href",
    "/train?tenses=past_simple,present_simple,future_simple",
  );

  expect(screen.getByText("I came.")).toBeInTheDocument();
  expect(screen.getByLabelText(ru.dashboard.incorrect)).toBeInTheDocument();

  // The chart has an accessible table twin.
  const table = screen.getByRole("table");
  expect(within(table).getAllByRole("row")).toHaveLength(8);
});

it("shows the empty state for a new learner", () => {
  setup(
    data({
      totals: { attempts: 0, correct: 0, accuracy: null },
      today: { attempts: 0, goal: 20 },
      recent: [],
    }),
  );
  expect(
    screen.getByRole("link", { name: /Начать первую/ }),
  ).toBeInTheDocument();
  expect(screen.getByText(ru.dashboard.emptyTitle)).toBeInTheDocument();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});

it("shows today's progress in the trainer and in words as two rings that link to their sections", () => {
  setup(data());
  const trainer = screen.getByRole("progressbar", {
    name: `${ru.dashboard.dailyGoal}: ${ru.dashboard.planTrainer}`,
  });
  expect(trainer).toHaveAttribute("aria-valuenow", "5");
  const words = screen.getByRole("progressbar", {
    name: `${ru.dashboard.dailyGoal}: ${ru.dashboard.planWords}`,
  });
  expect(words).toHaveAttribute("aria-valuenow", "4");
  expect(words).toHaveAttribute("aria-valuemax", "10");
  expect(screen.getByTestId("ring-words")).toHaveAttribute(
    "href",
    expect.stringContaining("/words"),
  );
  expect(screen.getByTestId("ring-trainer")).toHaveAttribute(
    "href",
    expect.stringContaining("/train"),
  );
  expect(screen.getByText("и 7 повторений")).toBeInTheDocument();
});

it("draws a second lap over a full ring once the goal is passed", () => {
  setup(data({ wordsToday: { introduced: 14, goal: 10, reviewed: 0 } }));
  expect(screen.getByTestId("ring-words-overflow")).toBeInTheDocument();
  expect(screen.queryByTestId("ring-trainer-overflow")).not.toBeInTheDocument();
});

it("congratulates when the daily goal is reached", () => {
  setup(data({ today: { attempts: 20, goal: 20 } }));
  expect(screen.getByText(ru.dashboard.subtitleDone)).toBeInTheDocument();
});

it("shows the theory goal ring that leads to the next unread page", () => {
  setup(data(), { readToday: 1, goal: 1, readTotal: 6, total: 58, next: "there_is_there_are" });
  expect(screen.getByRole("progressbar", { name: "Цель дня: Теория" })).toHaveAttribute("aria-valuenow", "1");
  const ring = screen.getByTestId("ring-theory");
  expect(ring).toHaveAttribute("href", "/reference/there_is_there_are");
  expect(ring).toHaveTextContent("6 из 58 прочитано");
});

it("sends the theory ring to the reference index when everything is read", () => {
  setup(data(), { readToday: 0, goal: 1, readTotal: 58, total: 58, next: null });
  expect(screen.getByTestId("ring-theory")).toHaveAttribute("href", "/reference");
});

it("puts repetitions into the plan and links sentences to their tenses too", () => {
  setup(data({ due: { words: 3, sentences: 2, sentenceTenses: ["past_perfect", "past_simple"] } }));
  const plan = screen.getByTestId("day-plan");
  expect(within(plan).getByTestId("ring-words")).toHaveTextContent("Повторить: 3, новых: 6");
  const trainer = within(plan).getByTestId("ring-trainer");
  expect(trainer).toHaveTextContent("Осталось: 15, на повторение: 2");
  expect(trainer).toHaveAttribute("href", "/train?tenses=past_perfect,past_simple,present_simple,future_simple");
});

it("marks a finished step, but not while repetitions wait", () => {
  setup(data({ wordsToday: { introduced: 10, goal: 10, reviewed: 0 }, today: { attempts: 20, goal: 20 }, due: { words: 1, sentences: 0, sentenceTenses: [] } }));
  expect(screen.getByTestId("ring-trainer")).toHaveTextContent(ru.dashboard.planDone);
  expect(screen.getByTestId("ring-words")).toHaveTextContent("Повторить: 1, новых: 0");
});

it("invites to the level test until the level is known, then shows it with its fox", () => {
  const { unmount } = setup(data());
  expect(screen.getByTestId("level-invite")).toHaveAttribute("href", "/level");
  unmount();
  setup(data(), THEORY, "B1");
  expect(screen.queryByTestId("level-invite")).not.toBeInTheDocument();
  expect(screen.getByTestId("user-level")).toHaveTextContent("B1, средний");
});

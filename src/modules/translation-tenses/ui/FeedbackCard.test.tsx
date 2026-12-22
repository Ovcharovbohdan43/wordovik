// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import uk from "../../../../messages/uk.json";
import { FeedbackCard } from "./FeedbackCard";
import type { CheckResult } from "../schema";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const wrong: CheckResult = {
  is_correct: false,
  used_tense: "past_simple",
  corrected_answer: "I have already read this book.",
  summary: "Нужен Present Perfect.",
  errors: [
    {
      type: "wrong_tense",
      fragment: "already read",
      explanation: "Со словом already используется Present Perfect.",
      correct_form: "have already read",
      rule_tense: "present_perfect",
      rule_section: "markers",
    },
  ],
};

function renderWith(locale: "ru" | "uk", feedback: CheckResult) {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "ru" ? ru : uk}>
      <FeedbackCard feedback={feedback} answer="I already read this book" />
    </NextIntlClientProvider>,
  );
}

describe("FeedbackCard", () => {
  it("shows the verdict, correct answer, error and a link to the rule", () => {
    renderWith("ru", wrong);
    expect(screen.getByText("Есть ошибки")).toBeInTheDocument();
    expect(screen.getByText("I have already read this book.")).toBeInTheDocument();
    expect(screen.getByText("Неверное время")).toBeInTheDocument();
    expect(screen.getByText(/Со словом already/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Открыть правило" })).toHaveAttribute(
      "href",
      "/reference/present_perfect#markers",
    );
  });

  it("uses Ukrainian labels and hides the diff for correct answers", () => {
    renderWith("uk", { ...wrong, is_correct: true, errors: [], summary: "" });
    expect(screen.getByText("Правильно!")).toBeInTheDocument();
    expect(screen.queryByText("Правильний варіант")).not.toBeInTheDocument();
  });
});

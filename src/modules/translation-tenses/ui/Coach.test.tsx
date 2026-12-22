// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import type { PickReason } from "../policy";
import { FocusPanel, ReasonBadge } from "./Coach";

vi.mock("@/i18n/navigation", () => ({ Link: ({ children, ...p }: React.ComponentProps<"a">) => <a {...p}>{children}</a> }));
const show = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="ru" messages={ru}>{ui}</NextIntlClientProvider>);

it("says why a sentence came up without naming the tense", () => {
  const reasons: PickReason[] = [{ kind: "retry" }, { kind: "review" }, { kind: "error", type: "article" }, { kind: "confusion" }, { kind: "easier" }, { kind: "harder" }];
  show(reasons.map((r) => <ReasonBadge key={r.kind} reason={r} />));
  expect(screen.getAllByTestId("pick-reason").map((x) => x.textContent)).toEqual([
    "Ещё раз после ошибки",
    "Повторение",
    "Ваше слабое место: артикль",
    "Похожие времена",
    "Попроще, чтобы закрепить",
    "Сложнее: у вас получается",
  ]);
});

it("shows nothing for an ordinary new sentence or without repeated mistakes", () => {
  const { container } = show(<><ReasonBadge reason={{ kind: "new" }} /><FocusPanel patterns={[]} /></>);
  expect(container).toBeEmptyDOMElement();
});

it("names the repeated mistakes and links to both confused tenses", () => {
  show(<FocusPanel patterns={[{ kind: "error", type: "article", strength: 2, count: 3, cues: ["the"] }, { kind: "confusion", tenses: ["past_simple", "present_perfect"], strength: 1, count: 2 }]} fixed={[{ kind: "error", type: "preposition" }]} />);
  expect(screen.getByTestId("focus-panel")).toHaveTextContent("артикль the (ошибок: 3)путаница Past Simple и Present Perfect (ошибок: 2)");
  expect(screen.getByTestId("fixed-mistakes")).toHaveTextContent("Уже получается:предлог");
  expect(screen.getByRole("link", { name: "Present Perfect" })).toHaveAttribute("href", "/reference/present_perfect#comparison");
});

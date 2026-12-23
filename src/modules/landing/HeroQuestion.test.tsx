// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../messages/ru.json";
import { HeroQuestion } from "./HeroQuestion";

it.each([
  ["rains", ru.landing.hero.right],
  ["will rain", ru.landing.hero.wrong],
])("explains the answer %s", (answer, verdict) => {
  render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <HeroQuestion />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: answer }));
  expect(screen.getByRole("status")).toHaveTextContent(verdict);
  expect(screen.getByRole("status")).toHaveTextContent("if it rains");
  for (const b of screen.getAllByRole("button")) expect(b).toBeDisabled();
});

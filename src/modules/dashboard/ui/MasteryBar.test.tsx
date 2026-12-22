// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import { MasteryBadge } from "./MasteryBadge";
import { MasteryBar } from "./MasteryBar";

const wrap = (ui: React.ReactNode) =>
  render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      {ui}
    </NextIntlClientProvider>,
  );

it("describes progress toward mastery and splits correct from wrong answers", () => {
  const { container } = wrap(<MasteryBar attempts={4} correct={1} />);
  expect(screen.getByRole("img")).toHaveAccessibleName("4 ответа из 10 для освоения, верно 1");
  const fill = container.querySelector("[role=img] > div")!;
  expect(fill.children).toHaveLength(2);
});

it("renders no segments without answers", () => {
  const { container } = wrap(<MasteryBar attempts={0} correct={0} />);
  expect(container.querySelector("[role=img] > div")!.children).toHaveLength(0);
});

it("shows no icon on the New badge but icons on the others", () => {
  const { container, rerender } = wrap(<MasteryBadge level="new" />);
  expect(screen.getByText("Новое")).toBeInTheDocument();
  expect(container.querySelector("svg")).toBeNull();
  rerender(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <MasteryBadge level="mastered" />
    </NextIntlClientProvider>,
  );
  expect(container.querySelector("svg")).not.toBeNull();
});

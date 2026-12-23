// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../messages/ru.json";
import { DEMO_SENTENCES } from "./sentences";
import { TryIt } from "./TryIt";

vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

it("uses sentences of the checked bank that can be built from the tiles", () => {
  for (const s of DEMO_SENTENCES) {
    const bank = JSON.parse(readFileSync(`src/content/bank/generated/${s.tenseId}.json`, "utf8")) as Array<{ ru: string; uk: string; accepted: string[] }>;
    expect(bank.find((b) => b.ru === s.ru)).toMatchObject({ uk: s.uk, accepted: expect.arrayContaining([s.accepted[0]]) });
    const tiles = s.tiles.map((x) => x.toLowerCase());
    for (const a of s.accepted) for (const w of a.toLowerCase().replace(".", "").split(" ")) expect(tiles).toContain(w);
  }
});

it("goes through three sentences, explains each and invites to the level test", () => {
  render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <TryIt />
    </NextIntlClientProvider>,
  );
  const build = (words: string) => {
    for (const w of words.split(" ")) fireEvent.click(within(screen.getByTestId("tiles")).getByRole("button", { name: w }));
    fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  };
  build("yesterday I bought a new jacket");
  expect(screen.getByTestId("try-verdict")).toHaveTextContent("Верно");
  fireEvent.click(screen.getByRole("button", { name: ru.landing.try.next }));
  build("She was never");
  expect(screen.getByTestId("try-verdict")).toHaveTextContent("She has never been to London.");
  fireEvent.click(screen.getByRole("button", { name: ru.landing.try.next }));
  build("We are watching a film now");
  fireEvent.click(screen.getByRole("button", { name: ru.landing.try.finish }));
  expect(screen.getByTestId("try-done")).toHaveTextContent("2 из 3");
  expect(screen.getByRole("link")).toHaveAttribute("href", "/level");
});

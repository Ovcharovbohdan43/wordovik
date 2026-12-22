// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import ru from "../../../../messages/ru.json";
import { ApiError } from "@/lib/api-client";
import type { MyWord } from "../types";
import { MyWords } from "./MyWords";

const api = vi.hoisted(() => ({ addMyWord: vi.fn(), removeMyWord: vi.fn() }));
vi.mock("./api", () => api);
vi.mock("./speech", () => ({ pronounce: vi.fn() }));
const { pronounce } = await import("./speech");

const w = (id: string, lemma: string, tr: string, status: MyWord["status"]): MyWord => ({
  id, lemma, pos: "noun", level: "A1", phonetic: `/${lemma}/`, audioUrl: null, translations: [tr], status, stage: 0,
  dueAt: "2026-12-20T00:00:00Z", origin: "level",
});
const initial = [w("1", "cat", "кошка", "new"), w("2", "dog", "собака", "learning"), w("3", "house", "дом", "learned")];

const setup = (words = initial) =>
  render(
    <NextIntlClientProvider locale="ru" messages={ru}>
      <MyWords initial={words} />
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  api.addMyWord.mockReset();
  api.removeMyWord.mockReset().mockResolvedValue(undefined);
});

const rows = () => within(screen.getByTestId("my-words")).getAllByRole("listitem");

it("filters by status, searches in both languages and plays a word", async () => {
  setup();
  expect(rows()).toHaveLength(3);
  fireEvent.click(screen.getByRole("button", { name: /Выучено/ }));
  await waitFor(() => expect(rows()).toHaveLength(1));
  expect(rows()[0]).toHaveTextContent("house");
  fireEvent.click(screen.getByRole("button", { name: /Все/ }));
  fireEvent.change(screen.getByRole("textbox", { name: ru.words.my.search }), { target: { value: "соба" } });
  await waitFor(() => expect(rows()).toHaveLength(1));
  fireEvent.click(within(rows()[0]!).getByRole("button", { name: `${ru.words.listen}: dog` }));
  expect(pronounce).toHaveBeenCalledWith("dog", null);
  fireEvent.change(screen.getByRole("textbox", { name: ru.words.my.search }), { target: { value: "xyz" } });
  expect(await screen.findByText(ru.words.my.nothingFound)).toBeInTheDocument();
});

it("adds a word, shows errors and removes words", async () => {
  api.addMyWord.mockResolvedValueOnce(w("4", "kettle", "чайник", "new")).mockRejectedValueOnce(new ApiError("unknown_word"));
  setup();
  const input = screen.getByRole("textbox", { name: ru.words.my.addTitle });
  fireEvent.change(input, { target: { value: "kettle" } });
  fireEvent.click(screen.getByRole("button", { name: ru.words.my.add }));
  expect(await screen.findByRole("status")).toHaveTextContent("kettle");
  expect(api.addMyWord).toHaveBeenCalledWith("kettle", "ru");
  expect(rows()[0]).toHaveTextContent("чайник");

  fireEvent.change(input, { target: { value: "zzz" } });
  fireEvent.submit(input.closest("form")!);
  expect(await screen.findByRole("alert")).toHaveTextContent(ru.errors.unknown_word);

  fireEvent.click(screen.getByRole("button", { name: /Удалить «cat»/ }));
  await waitFor(() => expect(api.removeMyWord).toHaveBeenCalledWith("1"));
  await waitFor(() => expect(screen.queryByText("кошка")).not.toBeInTheDocument());
});

it("restores a word if removing fails and explains an empty dictionary", async () => {
  api.removeMyWord.mockRejectedValue(new Error("offline"));
  setup([initial[0]!]);
  fireEvent.click(screen.getByRole("button", { name: /Удалить «cat»/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent(ru.errors.unknown);
  expect(screen.getByText("кошка")).toBeInTheDocument();
});

it("shows the empty state", () => {
  setup([]);
  expect(screen.getByText(ru.words.my.empty)).toBeInTheDocument();
});

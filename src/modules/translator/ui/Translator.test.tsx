// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uk from "../../../../messages/uk.json";
import { ApiError } from "@/lib/api-client";
import { openTranslator } from "./api";
import { Translator } from "./Translator";

const auth = vi.hoisted(() => ({ session: { user: { id: "u1" } } as unknown }));
const api = vi.hoisted(() => ({ translate: vi.fn() }));
const words = vi.hoisted(() => ({ addMyWord: vi.fn() }));
vi.mock("@/lib/auth/client", () => ({ authClient: { useSession: () => ({ data: auth.session }) } }));
vi.mock("./api", async (orig) => ({ ...(await orig<typeof import("./api")>()), translate: api.translate }));
vi.mock("@/modules/words/ui/api", () => words);

const setup = () =>
  render(
    <NextIntlClientProvider locale="uk" messages={uk}>
      <Translator />
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  auth.session = { user: { id: "u1" } };
  api.translate.mockReset();
  words.addMyWord.mockReset();
});

it("opens with Alt+T, translates and adds an English word to the dictionary", async () => {
  api.translate.mockResolvedValue({ text: "здаватися", from: "en", to: "uk", canAddToDictionary: true });
  words.addMyWord.mockResolvedValue({ lemma: "give up" });
  setup();
  expect(screen.queryByTestId("translator")).toBeNull();

  fireEvent.keyDown(window, { code: "KeyT", key: "е", altKey: true });
  const input = await screen.findByLabelText("Текст для перекладу");
  fireEvent.change(input, { target: { value: "give up" } });
  fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });

  expect(await screen.findByTestId("translation")).toHaveTextContent("здаватися");
  expect(api.translate).toHaveBeenCalledWith("give up", "uk");
  expect(screen.getByText("англійська → українська")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /Додати в мій словник/ }));
  expect(await screen.findByText("Слово «give up» додано у ваш словник.")).toBeInTheDocument();
  expect(words.addMyWord).toHaveBeenCalledWith("give up", "uk");

  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(screen.queryByTestId("translator")).toBeNull());
});

it("opens from anywhere with text and translates it at once", async () => {
  api.translate.mockResolvedValue({ text: "cat", from: "uk", to: "en", canAddToDictionary: false });
  setup();
  act(() => openTranslator("кіт"));
  expect(await screen.findByTestId("translation")).toHaveTextContent("cat");
  expect(screen.queryByRole("button", { name: /Додати в мій словник/ })).toBeNull();
});

it("shows a readable error", async () => {
  api.translate.mockRejectedValue(new ApiError("quota_exceeded"));
  setup();
  act(() => openTranslator("hello"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Денний ліміт перекладу вичерпано");
});

it("is not there for guests", () => {
  auth.session = null;
  setup();
  act(() => openTranslator("hello"));
  expect(screen.queryByTestId("translator")).toBeNull();
});

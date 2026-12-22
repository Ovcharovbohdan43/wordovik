import { AppError } from "@/lib/errors";
import { DeepLTranslator, deeplBaseUrl } from "./deepl";

const reply = (status: number, body: unknown = {}) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

it("uses the free host for free-plan keys", () => {
  expect(deeplBaseUrl("abc:fx")).toBe("https://api-free.deepl.com");
  expect(deeplBaseUrl("abc")).toBe("https://api.deepl.com");
});

it("sends the text with the key and returns the translation", async () => {
  const fetchImpl = reply(200, { translations: [{ text: "кіт", detected_source_language: "EN" }] });
  const out = await new DeepLTranslator("k:fx", fetchImpl as unknown as typeof fetch).translate("cat", "UK", "EN");
  expect(out).toEqual({ text: "кіт", detected: "en" });
  const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("https://api-free.deepl.com/v2/translate");
  expect((init.headers as Record<string, string>).Authorization).toBe("DeepL-Auth-Key k:fx");
  expect(JSON.parse(init.body as string)).toEqual({ text: ["cat"], target_lang: "UK", source_lang: "EN" });
});

it("leaves the source out for auto-detection", async () => {
  const fetchImpl = reply(200, { translations: [{ text: "cat", detected_source_language: "UK" }] });
  await new DeepLTranslator("k", fetchImpl as unknown as typeof fetch).translate("кіт", "EN-US", null);
  const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
  expect(JSON.parse(init.body as string)).toEqual({ text: ["кіт"], target_lang: "EN-US" });
});

it.each([
  [429, "rate_limited"],
  [456, "budget_exceeded"],
  [403, "translator_unavailable"],
  [500, "translator_unavailable"],
])("maps DeepL status %i to %s", async (status, code) => {
  const t = new DeepLTranslator("k", reply(status) as unknown as typeof fetch);
  await expect(t.translate("cat", "UK", "EN")).rejects.toMatchObject({ code });
});

it("reports network failures and odd responses as unavailable", async () => {
  const failing = vi.fn(async () => {
    throw new TypeError("fetch failed");
  });
  await expect(new DeepLTranslator("k", failing as unknown as typeof fetch).translate("a", "UK", "EN")).rejects.toBeInstanceOf(AppError);
  await expect(new DeepLTranslator("k", reply(200, { nope: 1 }) as unknown as typeof fetch).translate("a", "UK", "EN")).rejects.toMatchObject({
    code: "translator_unavailable",
  });
});

import fs from "node:fs";
import path from "node:path";
import ru from "../../messages/ru.json";
import uk from "../../messages/uk.json";
import { LOCALES } from "@/i18n/locales";
import { ERROR_TYPES } from "@/modules/translation-tenses/schema";
import type { AppErrorCode } from "@/lib/errors";

function keys(obj: unknown, prefix = ""): string[] {
  if (typeof obj !== "object" || obj === null) return [prefix];
  return Object.entries(obj).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe("UI messages", () => {
  it("ru and uk have the same keys", () => {
    expect(keys(uk).sort()).toEqual(keys(ru).sort());
  });

  it("have no empty strings, em/en dashes or emoji", () => {
    for (const messages of [ru, uk]) {
      for (const key of keys(messages)) {
        const value = key.split(".").reduce<any>((o, k) => o[k], messages);
        expect(value, key).not.toBe("");
        expect(value, key).not.toMatch(/[\u2013\u2014]|\p{Extended_Pictographic}/u);
      }
    }
  });

  it("translate every error type and every API error code", () => {
    const codes: Array<AppErrorCode | "unknown"> = [
      "invalid_input", "unauthorized", "not_found", "rate_limited",
      "quota_exceeded", "budget_exceeded", "ai_unavailable", "unknown",
    ];
    for (const messages of [ru, uk]) {
      for (const t of ERROR_TYPES) expect(messages.errorTypes).toHaveProperty(t);
      for (const c of codes) expect(messages.errors).toHaveProperty(c);
    }
  });

  it("has a messages file per locale", () => {
    for (const l of LOCALES) expect(fs.existsSync(path.join("messages", `${l}.json`))).toBe(true);
  });
});

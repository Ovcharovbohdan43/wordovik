import { eq } from "drizzle-orm";
import { exercise } from "@/lib/db/schema";
import demo from "@/content/bank/demo.json";
import { TENSE_IDS } from "@/modules/tenses/tenses";
import { createTestDb } from "../../../tests/helpers/db";
import { BankFileSchema, bankItemId, cleanBankItems, importBank, mergeBankItems, seedDemoBankIfEmpty } from "./bank";
import { matchesAccepted } from "./normalize";

describe("exercise bank", () => {
  it("demo bank is valid and covers every tense", () => {
    const items = BankFileSchema.parse(demo);
    for (const t of TENSE_IDS) expect(items.some((i) => i.tenseId === t)).toBe(true);
  });

  it("generates deterministic ids", () => {
    const a = bankItemId({ tenseId: "past_simple", ru: "Я пришёл." });
    expect(a).toBe(bankItemId({ tenseId: "past_simple", ru: " Я пришёл. " }));
    expect(a).not.toBe(bankItemId({ tenseId: "future_simple", ru: "Я пришёл." }));
  });

  it("re-import updates instead of duplicating", async () => {
    const db = await createTestDb();
    const item = { tenseId: "past_simple" as const, level: "A1" as const, ru: "Я пришёл.", uk: "Я прийшов.", accepted: ["I came."] };
    await importBank(db, [item]);
    await importBank(db, [{ ...item, accepted: ["I came.", "I arrived."] }]);
    const rows = await db.select().from(exercise).where(eq(exercise.id, bankItemId(item)));
    expect(rows).toHaveLength(1);
    expect(matchesAccepted("I arrived", rows[0]!.acceptedAnswers)).toBe(true);
  });

  it("seeds the demo bank only into an empty database", async () => {
    const db = await createTestDb();
    await seedDemoBankIfEmpty(db);
    await seedDemoBankIfEmpty(db);
    const rows = await db.select().from(exercise);
    expect(rows).toHaveLength(BankFileSchema.parse(demo).length);
  });

  it("cleans generated items", () => {
    const base = { tenseId: "past_simple" as const, level: "A1" as const, uk: "Я прийшов." };
    const out = cleanBankItems([
      { ...base, ru: "Я пришёл.", accepted: ["I came.", "i came", " I arrived. "] },
      { ...base, ru: " я пришёл.", accepted: ["I came."] },
      { ...base, ru: "Он ушёл \u2014 вчера.", accepted: ["He left yesterday."] },
      { ...base, ru: "Пусто.", accepted: ["  "] },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]!.accepted).toEqual(["I came.", "I arrived."]);
  });
});

describe("generated bank files", () => {
  const files = import.meta.glob("@/content/bank/generated/*.json", { eager: true, import: "default" });
  it.each(Object.entries(files))("%s is valid and clean", (_file, data) => {
    const items = BankFileSchema.parse(data);
    expect(items.length).toBeGreaterThan(0);
    expect(cleanBankItems(items)).toHaveLength(items.length);
  });
});

it("adds only new sentences and leaves the old ones as they are", () => {
  const old = { tenseId: "past_simple" as const, level: "A1" as const, ru: "Я спал.", uk: "Я спав.", accepted: ["I slept."] };
  const fresh = { ...old, ru: "Я ел.", uk: "Я їв.", accepted: ["I ate."] };
  const merged = mergeBankItems([old], [{ ...old, ru: "я спал", accepted: ["I was sleeping."] }, { ...old, ru: "Я поспал.", uk: "Я спав!" }, fresh, fresh]);
  expect(merged).toEqual([old, fresh]);
});

import type { Db } from "@/lib/db/client";
import { attempt } from "@/lib/db/schema";
import { createTestDb, createTestUser } from "../../../tests/helpers/db";
import { bankItemId, importBank, type BankItem } from "./bank";
import { pickNextExercise } from "./selection";

describe("pickNextExercise", () => {
  const items: BankItem[] = [
    { tenseId: "past_simple", level: "A1", ru: "Я пришёл.", uk: "Я прийшов.", accepted: ["I came."] },
    { tenseId: "past_simple", level: "A1", ru: "Он ушёл.", uk: "Він пішов.", accepted: ["He left."] },
    { tenseId: "future_simple", level: "A1", ru: "Я приду.", uk: "Я прийду.", accepted: ["I will come."] },
  ];
  let db: Db;
  let userId: string;

  beforeAll(async () => {
    db = await createTestDb();
    userId = await createTestUser(db);
    await importBank(db, items);
  });

  it("returns null when no tenses are selected", async () => {
    expect(await pickNextExercise(db, { userId, tenseIds: [], locale: "ru" })).toEqual({ exercise: null, focus: [], fixed: [] });
  });

  it("returns the source text in the requested locale", async () => {
    const { exercise: ex } = await pickNextExercise(db, { userId, tenseIds: ["future_simple"], locale: "uk" });
    expect(ex).toMatchObject({ tenseId: "future_simple", sourceText: "Я прийду." });
  });

  it("serves new sentences before one solved a moment ago", async () => {
    const solvedId = bankItemId(items[0]!);
    await db.insert(attempt).values({
      id: "a1",
      userId,
      exerciseId: solvedId,
      tenseId: "past_simple",
      answer: "I came.",
      normalizedAnswer: "i came",
      isCorrect: true,
      feedbackLocale: "ru",
      checkedBy: "exact",
    });
    for (let i = 0; i < 10; i++) {
      const { exercise: ex } = await pickNextExercise(db, { userId, tenseIds: ["past_simple"], locale: "ru" });
      expect(ex!.id).toBe(bankItemId(items[1]!));
    }
  });

  it("brings a solved sentence back when its interval is over, marked as a repetition", async () => {
    const tomorrow = new Date(Date.now() + 25 * 3600 * 1000);
    const { exercise: ex } = await pickNextExercise(db, { userId, tenseIds: ["past_simple"], locale: "ru", now: tomorrow, random: () => 0 });
    expect(ex).toMatchObject({ id: bankItemId(items[0]!), reason: { kind: "review" } });
  });

  it("does not repeat the sentence on the screen while there is another one", async () => {
    for (let i = 0; i < 10; i++) {
      const { exercise: ex } = await pickNextExercise(db, { userId: "nobody", tenseIds: ["past_simple"], locale: "ru", excludeIds: [bankItemId(items[1]!)] });
      expect(ex!.id).toBe(bankItemId(items[0]!));
    }
    // The only sentence of a tense is still better than nothing.
    const only = bankItemId(items[2]!);
    expect(await pickNextExercise(db, { userId: "nobody", tenseIds: ["future_simple"], locale: "ru", excludeIds: [only] })).toMatchObject({ exercise: { id: only } });
  });

  it("falls back to solved exercises when nothing else is left", async () => {
    const { exercise: ex } = await pickNextExercise(db, { userId: "nobody", tenseIds: ["future_simple"], locale: "ru" });
    expect(ex).not.toBeNull();
  });

  it("reports a repeated mistake right after the answers that show it", async () => {
    const id = await createTestUser(db, "habit");
    const answer = (n: number, itemIndex: number, guessed?: string) =>
      db.insert(attempt).values({
        id: `h${n}`,
        userId: id,
        exerciseId: bankItemId(items[itemIndex]!),
        tenseId: items[itemIndex]!.tenseId,
        answer: "x",
        normalizedAnswer: "x",
        isCorrect: Boolean(guessed),
        errorTypes: guessed ? [] : ["wrong_tense"],
        feedback: guessed ? { used_tense: "past_simple", guessed_tense: guessed } : { used_tense: "present_perfect" },
        feedbackLocale: "ru",
        checkedBy: "ai",
        createdAt: new Date(Date.now() - 60_000 + n * 1000),
      });
    await answer(1, 0);
    expect((await pickNextExercise(db, { userId: id, tenseIds: ["past_simple"], locale: "ru" })).focus).toEqual([]);
    // Naming the wrong tense in the mixed mode counts even though the translation was right.
    await answer(2, 1, "present_perfect");
    const { focus } = await pickNextExercise(db, { userId: id, tenseIds: ["past_simple"], locale: "ru" });
    expect(focus).toMatchObject([{ kind: "confusion", tenses: ["past_simple", "present_perfect"], count: 2 }]);
  });

  it("reads the exact missed word from stored feedback", async () => {
    const id = await createTestUser(db, "articles");
    await db.insert(attempt).values(
      [0, 1].map((n) => ({
        id: `art${n}`,
        userId: id,
        exerciseId: bankItemId(items[n]!),
        tenseId: "past_simple",
        answer: "x",
        normalizedAnswer: "x",
        isCorrect: false,
        errorTypes: ["article"],
        feedback: { used_tense: "past_simple", errors: [{ type: "article", fragment: "Children", correct_form: "The children", explanation: "..." }] },
        feedbackLocale: "ru",
        checkedBy: "ai",
        createdAt: new Date(Date.now() - 60_000 + n * 1000),
      })),
    );
    const { focus } = await pickNextExercise(db, { userId: id, tenseIds: ["past_simple"], locale: "ru" });
    expect(focus).toMatchObject([{ kind: "error", type: "article", cues: ["the"] }]);
  });
});

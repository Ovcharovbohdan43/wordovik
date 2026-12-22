import { LOCALES } from "@/i18n/locales";
import { CATALOG, GRAMMAR_LEVELS, TOPIC_IDS } from "@/modules/grammar/catalog";
import { TENSE_IDS } from "@/modules/tenses/tenses";
import { findTopicReference, loadTopicReference } from ".";

// The catalog may list topics before their articles are generated: those show as "soon" on the site.
const written = (
  await Promise.all(TOPIC_IDS.map(async (id) => ((await findTopicReference("ru", id)) && (await findTopicReference("uk", id)) ? id : null)))
).filter((id) => id !== null);
const missing = TOPIC_IDS.filter((id) => !written.includes(id));

describe("grammar catalog", () => {
  it("lists every topic and every tense exactly once", () => {
    const ids = CATALOG.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...TOPIC_IDS, ...TENSE_IDS].sort());
  });

  it("has topics on every level and a scope for every article", () => {
    for (const level of GRAMMAR_LEVELS) expect(CATALOG.some((e) => e.level === level), level).toBe(true);
    for (const e of CATALOG.filter((x) => x.kind === "topic")) expect(e.scope.length, e.id).toBeGreaterThan(40);
  });
});

it("every catalog topic has its article in both languages", () => {
  expect(missing).toEqual([]);
});

describe.each(LOCALES)("topic articles (%s)", (locale) => {
  it.each(written)("%s is complete and valid", async (id) => {
    const ref = await loadTopicReference(locale, id);
    expect(ref.sections.length).toBeGreaterThanOrEqual(3);
    expect(ref.mistakes.length).toBeGreaterThanOrEqual(2);
    for (const s of ref.sections) {
      expect(s.blocks.length, s.heading).toBeGreaterThanOrEqual(1);
      for (const b of s.blocks) if (b.type === "table") for (const row of b.rows) expect(row.length, b.caption).toBe(b.headers.length);
    }
    expect(JSON.stringify(ref)).not.toMatch(/[\u2013\u2014]|\p{Extended_Pictographic}/u);
  });
});

it("ru and uk articles have the same structure and English examples", async () => {
  for (const id of written) {
    const [ru, uk] = await Promise.all([loadTopicReference("ru", id), loadTopicReference("uk", id)]);
    const shape = (r: typeof ru) => r.sections.map((s) => s.blocks.map((b) => b.type).join(","));
    expect(shape(uk), id).toEqual(shape(ru));
    expect(uk.mistakes.map((m) => m.right), id).toEqual(ru.mistakes.map((m) => m.right));
    const ukText = JSON.stringify(uk);
    const ruText = JSON.stringify(ru);
    expect(ukText, id).toMatch(/[іїєґ]/);
    expect(ruText, id).toMatch(/[ыэъё]/);
    expect(ruText, id).not.toMatch(/[іїєґ]/);
  }
});

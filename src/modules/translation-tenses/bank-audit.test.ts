import fs from "node:fs";
import path from "node:path";
import { REFERENCE_SECTIONS } from "@/modules/tenses/tenses";
import { BankFileSchema, type BankItem } from "./bank";
import { auditBank } from "./bank-audit";

const item = (over: Partial<BankItem>): BankItem => ({ tenseId: "future_continuous", level: "B1", ru: "Я буду спать.", uk: "Я спатиму.", accepted: ["I'll be sleeping."], ...over });
const problems = (...items: BankItem[]) => auditBank(items).map((i) => i.problem);

it("accepts a clean sentence", () => {
  expect(problems(item({}))).toEqual([]);
});

it.each<[string, Partial<BankItem>]>([
  ["wrong_tense_form", { accepted: ["I will sleep."] }],
  ["wrong_tense_form", { tenseId: "past_simple", accepted: ["I have slept."] }],
  ["wrong_tense_form", { tenseId: "present_perfect", accepted: ["I have been sleeping."] }],
  ["leftover_text", { accepted: ["Are you... no; Will you be sleeping?"] }],
  ["foreign_letters", { accepted: ["I'll be sleeping, сон."] }],
  ["duplicate_answer", { accepted: ["I'll be sleeping.", "I will be sleeping"] }],
  ["mixed_language", { uk: "Я буду спати, как завжди." }],
  ["mixed_language", { ru: "Я буду спать, але не сейчас." }],
  ["mixed_language", { ru: "Мама дома.", uk: "Мама дома." }],
  ["untranslated", { uk: "Я буду спать, это." }],
  ["partial_answer", { ru: "Мой поезд ночной. Я буду спать.", uk: "Мій потяг нічний. Я спатиму." }],
])("finds %s", (problem, over) => {
  expect(problems(item(over))).toContain(problem);
});

it("finds one sentence used for two tenses", () => {
  expect(problems(item({}), item({ tenseId: "future_simple", accepted: ["I will sleep."] }))).toContain("duplicate_source");
});

it("does not take the main verb have for a perfect tense", () => {
  expect(problems(item({ tenseId: "past_simple", accepted: ["She didn't have coffee.", "She did not have any coffee."] }))).toEqual([]);
});

it("the whole bank in the repository is clean", () => {
  const dir = "src/content/bank";
  const files = [path.join(dir, "demo.json"), ...fs.readdirSync(path.join(dir, "generated")).map((f) => path.join(dir, "generated", f))];
  expect(auditBank(files.flatMap((f) => BankFileSchema.parse(JSON.parse(fs.readFileSync(f, "utf8")))))).toEqual([]);
});

it("every section a mistake can link to exists on the tense page", () => {
  const page = fs.readFileSync("src/app/[locale]/reference/[topic]/page.tsx", "utf8");
  for (const id of REFERENCE_SECTIONS) expect(page).toContain(`<section id="${id}"`);
});

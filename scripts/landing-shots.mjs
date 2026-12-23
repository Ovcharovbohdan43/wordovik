/**
 * Phone screenshots for the landing page: public/landing/<test|reference>-<ru|uk>-<light|dark>.webp.
 * Needs a running app. Opens public pages only, so nothing is written to the database.
 * Usage: node scripts/landing-shots.mjs [http://localhost:3000]
 */
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const BASE = process.argv[2] ?? "http://localhost:3000";
const OUT = "public/landing";
const VIEW = { width: 390, height: 520 };
const START = { ru: "Начать тест", uk: "Почати тест" };
const DONT_KNOW = { ru: "Не знаю", uk: "Не знаю" };

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
await Promise.all(
  ["ru", "uk"].flatMap((locale) =>
    ["light", "dark"].map(async (theme) => {
      const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: 2, colorScheme: theme });
      page.setDefaultTimeout(40_000);
      const save = async (name, target, above) => {
        await page.mouse.move(0, 0);
        await page.addStyleTag({ content: "nextjs-portal,header{display:none!important}" });
        await target.evaluate((el, y) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - y), above);
        await page.waitForTimeout(700);
        await sharp(await page.screenshot()).webp({ quality: 82 }).toFile(`${OUT}/${name}-${locale}-${theme}.webp`);
      };
      await page.goto(`${BASE}/${locale}/reference/present_perfect`);
      await save("reference", page.getByRole("heading", { level: 1 }), 44);
      await page.goto(`${BASE}/${locale}/level`);
      await page.getByRole("button", { name: START[locale] }).click();
      const question = page.getByTestId("level-question");
      // The first recording.
      for (let i = 0; i < 30 && !(await question.locator("audio").count()); i++) {
        const [res] = await Promise.all([
          page.waitForResponse((r) => r.url().includes("/api/level/guest")),
          question.getByRole("button", { name: DONT_KNOW[locale] }).click(),
        ]);
        await res.finished();
        await page.waitForTimeout(250);
      }
      await save("test", question, 16);
    }),
  ),
);
await browser.close();

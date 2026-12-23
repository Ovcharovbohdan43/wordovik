/** Installable-app icons and link-preview pictures, made from the mascot. Needs a system font with Cyrillic. */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const BG = "#f3dcd6";
await mkdir("public/icons", { recursive: true });
await mkdir("public/og", { recursive: true });

async function icon(size, share, file) {
  const inner = Math.round(size * share);
  const head = await sharp("src/app/icon.png").resize(inner, inner, { kernel: "lanczos3" }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: BG } }).composite([{ input: head }]).png({ palette: true, quality: 90 }).toFile(file);
}
await icon(192, 0.86, "public/icons/icon-192.png");
await icon(512, 0.86, "public/icons/icon-512.png");
// Maskable: Android crops to a circle, the head stays inside the safe zone.
await icon(512, 0.66, "public/icons/maskable-512.png");

const TEXT = {
  ru: ["Какой у вас", "уровень английского?", "Бесплатный тест с разбором ошибок"],
  uk: ["Який у вас", "рівень англійської?", "Безкоштовний тест із розбором помилок"],
};
const fox = await sharp("public/mascot/landing/explain.webp").resize({ height: 560 }).toBuffer();
for (const [locale, [a, b, c]] of Object.entries(TEXT)) {
  const svg = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI, Arial, sans-serif">
    <text x="80" y="170" font-size="40" font-weight="800" fill="#c4353b">Wordovik</text>
    <text x="80" y="275" font-size="62" font-weight="800" fill="#1a1c22">${a}</text>
    <text x="80" y="350" font-size="62" font-weight="800" fill="#1a1c22">${b}</text>
    <text x="80" y="430" font-size="32" fill="#4a4d57">${c}</text></svg>`;
  await sharp({ create: { width: 1200, height: 630, channels: 3, background: BG } })
    .composite([{ input: Buffer.from(svg) }, { input: fox, left: 770, top: 35 }])
    .png({ palette: true, quality: 90 })
    .toFile(`public/og/${locale}.png`);
}

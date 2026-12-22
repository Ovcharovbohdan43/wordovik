/**
 * Cuts the mascot sheet (six foxes, transparent PNG) into public/mascot/states/*.webp.
 * Usage: node scripts/cut-mascots.mjs <sheet.png>
 */
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const sheet = process.argv[2];
if (!sheet) throw new Error("Usage: node scripts/cut-mascots.mjs <sheet.png>");
const OUT = "public/mascot/states";
/** Left to right, top to bottom. */
const STATES = ["confused", "searching", "fixing", "success", "waiting", "offline"];
const COLS = 3;
const ROWS = 2;
const MIN_ALPHA = 16;
const PAD = 4;

const { data, info } = await sharp(sheet).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const cw = Math.floor(info.width / COLS);
const ch = Math.floor(info.height / ROWS);
await mkdir(OUT, { recursive: true });
for (const [i, state] of STATES.entries()) {
  const ox = (i % COLS) * cw;
  const oy = Math.floor(i / COLS) * ch;
  let [x0, y0, x1, y1] = [cw, ch, 0, 0];
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      if (data[((oy + y) * info.width + ox + x) * 4 + 3] < MIN_ALPHA) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  const left = Math.max(0, x0 - PAD);
  const top = Math.max(0, y0 - PAD);
  const width = Math.min(cw, x1 + PAD + 1) - left;
  const height = Math.min(ch, y1 + PAD + 1) - top;
  const file = `${OUT}/${state}.webp`;
  const r = await sharp(sheet).extract({ left: ox + left, top: oy + top, width, height }).webp({ quality: 90, alphaQuality: 100 }).toFile(file);
  console.log(file, r.width, r.height, r.size);
}

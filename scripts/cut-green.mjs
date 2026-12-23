/**
 * Cuts the landing foxes from a flat green background into public/mascot/landing/*.webp
 * and turns their orange fur to the red of the other pictures.
 * Usage: node scripts/cut-green.mjs <folder with 1..4.jpg|jpeg|png>
 */
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const NAMES = ["hero", "explain", "listen", "run"];
const OUT = "public/mascot/landing";
/** How much greener than its other channels a pixel is: below LOW it is the fox, above HIGH the background. */
const LOW = 18;
const HIGH = 190;
/** Fur between these hues (degrees) is moved by SHIFT. */
const FUR = [8, 40];
const SHIFT = Number(process.env.SHIFT ?? 11);
const PAD = 4;
/** Pixels this near to the cut may not be more yellow than this part of the way from red. */
const EDGE = 4;
const OLIVE = 0.45;

const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));

function shiftFur(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (max !== r || g < b || d < 60) return [r, g, b];
  const hue = (60 * (g - b)) / d;
  if (hue < FUR[0] || hue > FUR[1]) return [r, g, b];
  // Full strength on saturated fur, fading out towards cream and dark brown.
  const strength = Math.min(1, (d - 60) / 60);
  const next = Math.max(4, hue - SHIFT * strength);
  return [r, b + (next / 60) * d, b];
}

const folder = process.argv[2];
if (!folder) throw new Error("Usage: node scripts/cut-green.mjs <folder>");
await mkdir(OUT, { recursive: true });
for (const [i, name] of NAMES.entries()) {
  const file = ["jpg", "jpeg", "png"].map((e) => path.join(folder, `${i + 1}.${e}`)).find(existsSync);
  if (!file) throw new Error(`No picture ${i + 1}`);
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const bg = [data[0], data[1], data[2]];
  let [x0, y0, x1, y1] = [info.width, info.height, 0, 0];
  for (let p = 0; p < data.length; p += 4) {
    const px = [data[p], data[p + 1], data[p + 2]];
    const a = 1 - Math.max(0, Math.min(1, (px[1] - Math.max(px[0], px[2]) - LOW) / (HIGH - LOW)));
    if (a < 0.06) {
      data.fill(0, p, p + 4);
      continue;
    }
    // Take the green light out of half-transparent edges.
    let [r, g, b] = px.map((v, c) => clamp((v - (1 - a) * bg[c]) / a));
    g = Math.min(g, Math.max(r, b));
    [r, g, b] = shiftFur(r, g, b);
    data[p] = clamp(r);
    data[p + 1] = clamp(g);
    data[p + 2] = clamp(b);
    data[p + 3] = clamp(a * 255);
    const x = (p / 4) % info.width;
    const y = Math.floor(p / 4 / info.width);
    if (a > 0.5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  // Close to the cut the green light also colours solid pixels: an olive line around the fur.
  const alphaAt = (x, y) => (x < 0 || y < 0 || x >= info.width || y >= info.height ? 0 : data[(y * info.width + x) * 4 + 3]);
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++) {
      const p = (y * info.width + x) * 4;
      const [r, g, b] = [data[p], data[p + 1], data[p + 2]];
      if (!data[p + 3] || r - b < 25 || g - b < (r - b) * OLIVE) continue;
      let edge = false;
      for (let dy = -EDGE; dy <= EDGE && !edge; dy++) for (let dx = -EDGE; dx <= EDGE && !edge; dx++) edge = alphaAt(x + dx, y + dy) < 128;
      if (edge) data[p + 1] = clamp(b + (r - b) * OLIVE);
    }
  const left = Math.max(0, x0 - PAD);
  const top = Math.max(0, y0 - PAD);
  const box = { left, top, width: Math.min(info.width, x1 + PAD + 1) - left, height: Math.min(info.height, y1 + PAD + 1) - top };
  const r = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).extract(box).webp({ quality: 88, alphaQuality: 100 }).toFile(`${OUT}/${name}.webp`);
  console.log(name, r.width, r.height, r.size);
}

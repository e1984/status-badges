/**
 * Draws public/badges/*.webp: a dark disc, a coloured ring and the silhouette from art/<condition>.svg or .png.
 * Anything not in art/ yet gets a stand-in icon from Lucide.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as icons from 'lucide-react';
import sharp from 'sharp';

const root = new URL('..', import.meta.url).pathname;
const rings = JSON.parse(readFileSync(`${root}src/data/rings.json`, 'utf8'));
const STAND_INS = {
  blinded: 'EyeOff', charmed: 'Heart', deafened: 'EarOff', exhaustion: 'Hourglass', frightened: 'TriangleAlert', grappled: 'HandGrab', incapacitated: 'ZapOff', invisible: 'Ghost',
  paralyzed: 'Lock', petrified: 'Mountain', poisoned: 'Skull', prone: 'BedSingle', restrained: 'Link', stunned: 'Sparkles', unconscious: 'Moon',
};
const PX = 256, REACH = 94, LONGEST = 176, INK = { r: 245, g: 247, b: 250 };
const out = `${root}public/badges`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const art = existsSync(`${root}art`) ? readdirSync(`${root}art`) : [];

/** Any artwork becomes one flat colour: its transparency is the shape, or its brightness if it has no transparency. */
async function silhouette(id) {
  const file = ['svg', 'png', 'webp'].map((e) => `${id}.${e}`).find((f) => art.includes(f));
  const source = file ? readFileSync(`${root}art/${file}`) : Buffer.from(renderToStaticMarkup(createElement(icons[STAND_INS[id]], { size: 512, strokeWidth: 2.4, color: '#fff' })));
  const { data, info } = await sharp(source, file?.endsWith('.svg') ? { density: 300 } : {}).resize(1024, 1024, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const count = info.width * info.height;
  let clear = 0;
  for (let i = 0; i < count; i++) if (data[i * 4 + 3] < 16) clear++;
  const seeThrough = clear > count * 0.05;
  const mask = Buffer.alloc(count);
  for (let i = 0; i < count; i++) mask[i] = seeThrough ? data[i * 4 + 3] : (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
  // White paper with a dark drawing: the drawing is the shape
  if (!seeThrough && mask[0] > 127) for (let i = 0; i < count; i++) mask[i] = 255 - mask[i];
  let x0 = info.width, y0 = info.height, x1 = -1, y1 = -1;
  for (let i = 0; i < count; i++) if (mask[i] > 40) { const x = i % info.width, y = (i / info.width) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) throw new Error(`art/${file} looks empty`);
  // As big as fits the disc, judged by the shape's farthest point rather than its box
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let far = 0;
  for (let i = 0; i < count; i++) if (mask[i] > 40) far = Math.max(far, Math.hypot((i % info.width) - cx, ((i / info.width) | 0) - cy));
  const zoom = Math.min(REACH / far, LONGEST / Math.max(x1 - x0 + 1, y1 - y0 + 1));
  const width = Math.round((x1 - x0 + 1) * zoom), height = Math.round((y1 - y0 + 1) * zoom);
  const rgba = Buffer.alloc(count * 4);
  for (let i = 0; i < count; i++) rgba.set([INK.r, INK.g, INK.b, mask[i]], i * 4);
  const cut = await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toBuffer();
  return { real: !!file, glyph: await sharp(cut).resize(width, height, { fit: 'fill' }).png().toBuffer(), width, height };
}

const disc = (color) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${PX}" height="${PX}">
  <defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter></defs>
  <circle cx="128" cy="134" r="114" fill="#000" opacity=".55" filter="url(#s)"/>
  <circle cx="128" cy="128" r="113" fill="#1E242B" stroke="${color}" stroke-width="13"/></svg>`);
const DIGITS = ['M-7-14 L2-20 V20', 'M-11-11 C-9-24 12-23 10-8 C9 2-6 9-11 19 H12', 'M-11-19 H10 L-2-4 C14-5 14 19-1 19 Q-9 19-12 12', 'M5 20 V-20 L-13 8 H13', 'M10-19 H-8 L-10-1 C2-9 13-2 12 8 C11 21-8 22-12 11', 'M8-20 C-6-13-12-2-11 8 A11 11 0 1 0 0-3 Q-8-3-11 6'];
// Drawn as strokes, so the build needs no fonts
const pip = (n, color) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${PX}" height="${PX}"><circle cx="196" cy="196" r="46" fill="#F5F7FA" stroke="${color}" stroke-width="9"/><path transform="translate(196 196) scale(1.15)" d="${DIGITS[n - 1]}" fill="none" stroke="#1E242B" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>`);

const waiting = [];
await Promise.all(Object.entries(rings).map(async ([id, color]) => {
  const { real, glyph, width, height } = await silhouette(id);
  if (!real) waiting.push(id);
  const base = [{ input: glyph, left: Math.round((PX - width) / 2), top: Math.round((PX - height) / 2) }];
  const save = (name, layers) => sharp(disc(color)).composite(layers).webp({ quality: 92 }).toFile(`${out}/${name}.webp`);
  await save(id, base);
  if (id === 'exhaustion') for (let n = 1; n <= 6; n++) await save(`${id}-${n}`, [...base, { input: pip(n, color) }]);
}));
console.log(waiting.length ? `Badges drawn. Still using stand-ins for: ${waiting.sort().join(', ')}` : 'Badges drawn from your artwork.');

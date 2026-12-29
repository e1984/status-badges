import OBR, { buildCurve, buildShape, buildText, type AttachmentBehavior, type Image, type Item, type Vector2 } from '@owlbear-rodeo/sdk';
import { frameOf } from './layout';
import { isToken, readLocks, readStats } from './stats';

const FREE: AttachmentBehavior[] = ['ROTATION', 'VISIBLE', 'COPY', 'SCALE'];
const FONT = 'Roboto, sans-serif';
const idFor = (token: string, part: string) => `${token}-status-badges-${part}`;

/** A bar with round ends, cut off at `fill` of its width */
export function pill(width: number, height: number, fill = 1): Vector2[] {
  const r = Math.min(height, width) / 2, cut = width * Math.min(1, Math.max(0, fill));
  const end = (cx: number, from: number) => Array.from({ length: 13 }, (_, i) => {
    const a = from + (Math.PI * i) / 12;
    return { x: Math.min(cut, cx + r * Math.cos(a)), y: height / 2 + (height / 2) * Math.sin(a) };
  });
  return [...end(width - r, -Math.PI / 2), ...end(r, Math.PI / 2)];
}

/** The health bar and the AC and temporary HP bubbles, in the places the condition badges leave clear */
export function drawingFor(token: Image, dpi: number, isGM: boolean): Item[] {
  const { hp, max, temp, ac } = readStats(token);
  const hidden = readLocks(token).numbers;
  if (hidden && !isGM) return [];
  const { center, width, height } = frameOf(token, dpi);
  const u = dpi / 150;
  const right = center.x + width / 2, bottom = center.y + height / 2;
  const out: Item[] = [];
  const fix = <T extends { attachedTo(id: string): T; locked(v: boolean): T; disableHit(v: boolean): T; visible(v: boolean): T; disableAttachmentBehavior(b: AttachmentBehavior[]): T; id(v: string): T }>(b: T, part: string) =>
    b.id(idFor(token.id, part)).attachedTo(token.id).locked(true).disableHit(true).visible(token.visible).disableAttachmentBehavior(FREE);
  const text = (part: string, words: string, x: number, y: number, w: number, h: number, size: number) =>
    out.push(fix(buildText(), part).layer('TEXT').textType('PLAIN').plainText(words).position({ x, y }).width(w).height(h).textAlign('CENTER').textAlignVertical('MIDDLE')
      .fontFamily(FONT).fontSize(size).fontWeight(500).lineHeight(1).fillColor('#FFFFFF').build());

  const tall = 20 * u;
  if (max > 0) {
    const w = width - 4 * u, at = { x: center.x - w / 2, y: bottom - 22 * u };
    const bar = (part: string, color: string, opacity: number, fill: number, z: number) =>
      fix(buildCurve(), part).layer('ATTACHMENT').zIndex(z).position(at).points(pill(w, tall, fill)).tension(0).closed(true).fillColor(color).fillOpacity(opacity);
    // An amber edge tells the GM that players can't see these numbers
    out.push(bar('bar', '#1E242B', 0.8, 1, 1).strokeColor('#E09F3E').strokeWidth(hidden ? 2 * u : 0).build());
    if (hp > 0) out.push(bar('fill', '#C9353B', 0.92, hp / max, 2).strokeWidth(0).build());
    const words = `${hp}/${max}`;
    text('hp', words, at.x, at.y, w, tall, Math.min(19 * u, (w - 8 * u) / (words.length * 0.56)));
  }
  const d = Math.min(30 * u, Math.min(width, height) * 0.4);
  let x = right - 2 * u - d / 2;
  const y = bottom - 4 * u - d / 2 - (max > 0 ? tall : 0);
  for (const [part, value, color] of [['ac', ac, '#3D6DB5'], ['temp', temp, '#56782F']] as const) {
    if (value <= 0) continue;
    out.push(fix(buildShape(), part).layer('ATTACHMENT').zIndex(1).shapeType('CIRCLE').width(d).height(d).position({ x, y }).fillColor(color).fillOpacity(0.92).strokeWidth(0).build());
    text(`${part}-text`, String(value), x - d / 2, y - d / 2, d, d, d * (value > 99 ? 0.5 : 0.68));
    x -= d + 2 * u;
  }
  return out;
}

/** Tokens that the Stat Bubbles extension is drawing on. Its bars stay in charge until it's turned off. */
export const drawnByStatBubbles = (local: Item[]) =>
  new Set(local.flatMap((i) => /^(.+)-(health-background|ac-background|temp-hp-background)$/.exec(i.id)?.[1] ?? []));

const drawn = new Map<string, { looks: string; size: string; ids: string[] }>();
let busy = false, again = false;

/** A newly opened scene starts with none of them */
export const forgetBars = () => drawn.clear();

/** Bars are drawn separately in each person's own view, which needs no permissions and keeps hidden numbers hidden */
export async function drawBars() {
  if (busy) return void (again = true);
  busy = true;
  try {
    if (!(await OBR.scene.isReady())) return void drawn.clear();
    const [items, local, dpi, role] = await Promise.all([OBR.scene.items.getItems(isToken), OBR.scene.local.getItems(), OBR.scene.grid.getDpi(), OBR.player.getRole()]);
    const theirs = drawnByStatBubbles(local);
    const remove: string[] = [], add: Item[] = [], seen = new Set<string>();
    for (const token of items) {
      seen.add(token.id);
      const want = theirs.has(token.id) ? [] : drawingFor(token, dpi, role === 'GM');
      const before = drawn.get(token.id);
      const frame = frameOf(token, dpi);
      const looks = JSON.stringify([frame, token.visible, role === 'GM', want.length && [readStats(token), readLocks(token).numbers], want.length]);
      const size = `${frame.width},${frame.height}`;
      if (before?.looks === looks) continue;
      const ids = want.map((i) => i.id);
      // Resizing in place leaves the old outline behind, so those are drawn afresh
      remove.push(...(before?.ids ?? []).filter((id) => before!.size !== size || !ids.includes(id)));
      add.push(...want);
      drawn.set(token.id, { looks, size, ids });
    }
    for (const [id, { ids }] of drawn) if (!seen.has(id)) { remove.push(...ids); drawn.delete(id); }
    if (remove.length) await OBR.scene.local.deleteItems(remove);
    if (add.length) await OBR.scene.local.addItems(add);
  } catch (e) {
    drawn.clear();
    console.error('[Status Badges]', e);
  } finally {
    busy = false;
    if (again) { again = false; void drawBars(); }
  }
}

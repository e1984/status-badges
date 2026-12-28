import type { Image, Vector2 } from '@owlbear-rodeo/sdk';

export interface Frame { center: Vector2; width: number; height: number }
export interface Slot { position: Vector2; size: number }

const turn = ({ x, y }: Vector2, degrees: number): Vector2 => {
  const a = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
};

/** Where a token really sits, in scene units, allowing for its own grid size, anchor point, scale and rotation */
export function frameOf(token: Pick<Image, 'position' | 'rotation' | 'scale' | 'image' | 'grid'>, dpi: number): Frame {
  const unit = dpi / token.grid.dpi;
  const { width, height } = token.image;
  const off = turn({ x: (width / 2 - token.grid.offset.x) * unit * token.scale.x, y: (height / 2 - token.grid.offset.y) * unit * token.scale.y }, token.rotation);
  return {
    center: { x: token.position.x + off.x, y: token.position.y + off.y },
    width: Math.abs(width * unit * token.scale.x),
    height: Math.abs(height * unit * token.scale.y),
  };
}

/** How much of a badge picture is badge; the rest is room for its shadow */
export const DISC = 239 / 256;

/**
 * Matches the look of the popular Stat Bubbles extension: badges are the size of its AC bubble and share its column.
 * They fill the right side above AC, then the left side, then the top. The AC, temporary HP and health bar
 * at the bottom stay clear. Badges shrink only when a token has more than fit.
 */
export function layout({ center, width: w, height: h }: Frame, count: number, dpi: number): Slot[] {
  const unit = dpi / 150;
  const edge = 2 * unit, gap = 3 * unit, bubble = 30 * unit;
  // On tokens under about half a square, bubbles cover everything anyway
  const roomy = Math.min(w, h) >= dpi * 0.6;
  let d = Math.min(bubble, Math.min(w, h) * 0.4);
  for (;;) {
    const inset = d / 2 + edge;
    const last = roomy ? h - 39 * unit : h - inset;
    const drop = last - inset;
    const left = Math.max(1, Math.floor(drop / (d + gap)));
    // The right column's last place belongs to AC
    const beside = roomy ? (d + bubble) / 2 + edge : 0;
    let right = left;
    while (right > 1 && drop / right < beside) right--;
    const across = Math.max(1, Math.floor((w - 2 * inset) / (d + gap)));
    const spots: [number, number][] = [];
    for (let r = 0; r < right + (roomy ? 0 : 1); r++) spots.push([w - inset, inset + (r * drop) / right]);
    for (let r = 0; r <= left; r++) spots.push([inset, inset + (r * drop) / left]);
    for (let c = across - 1; c > 0; c--) spots.push([inset + (c * (w - 2 * inset)) / across, inset]);
    if (spots.length >= count) {
      return spots.slice(0, count).map(([x, y]) => ({ size: d / DISC, position: { x: center.x - w / 2 + x, y: center.y - h / 2 + y } }));
    }
    d *= 0.95;
  }
}

/** Middle of the token's bottom edge */
export const under = (f: Frame): Vector2 => ({ x: f.center.x, y: f.center.y + f.height / 2 });

export function wrap(text: string, max = 44): string {
  const lines = [''];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && last.length + word.length + 1 > max) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines.join('\n');
}

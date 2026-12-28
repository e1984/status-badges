import type { Image, Vector2 } from '@owlbear-rodeo/sdk';

export interface Frame { center: Vector2; width: number; height: number; rotation: number }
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
    rotation: token.rotation,
  };
}

/**
 * Badges run clockwise around the token's edge from the top right, so the middle stays clear.
 * They are 28% of a square, and only shrink when a small token has more than fit.
 */
export function layout(frame: Frame, count: number, dpi: number): Slot[] {
  const { width: w, height: h } = frame;
  let size = Math.min(dpi, w, h) * 0.28;
  if (Math.min(w, h) < dpi) size = Math.max(size, dpi * 0.18);
  let cols = 2, rows = 2;
  for (;;) {
    const gap = size * 1.06;
    cols = Math.max(2, Math.floor((w - size) / gap) + 1);
    rows = Math.max(2, Math.floor((h - size) / gap) + 1);
    if (2 * (cols + rows) - 4 >= count) break;
    size *= 0.92;
  }
  const ring: [number, number][] = [];
  for (let r = 0; r < rows; r++) ring.push([cols - 1, r]);
  for (let c = cols - 2; c >= 0; c--) ring.push([c, rows - 1]);
  for (let r = rows - 2; r >= 0; r--) ring.push([0, r]);
  for (let c = 1; c < cols - 1; c++) ring.push([c, 0]);
  return ring.slice(0, count).map(([c, r]) => {
    const at = turn({ x: -w / 2 + size / 2 + (c * (w - size)) / (cols - 1), y: -h / 2 + size / 2 + (r * (h - size)) / (rows - 1) }, frame.rotation);
    return { size, position: { x: frame.center.x + at.x, y: frame.center.y + at.y } };
  });
}

/** Middle of the token's bottom edge */
export const under = (f: Frame): Vector2 => {
  const at = turn({ x: 0, y: f.height / 2 }, f.rotation);
  return { x: f.center.x + at.x, y: f.center.y + at.y };
};

export function wrap(text: string, max = 44): string {
  const lines = [''];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && last.length + word.length + 1 > max) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines.join('\n');
}

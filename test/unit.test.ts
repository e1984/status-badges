import { describe, expect, it } from 'vitest';
import { clampLevel, CONDITIONS, oneLine, rulesFor } from '../src/data/conditions';
import { DISC, frameOf, layout, wrap } from '../src/obr/layout';

const token = (squares: number, extra = {}) => ({ position: { x: 300, y: 300 }, rotation: 0, scale: { x: 1, y: 1 }, image: { width: 400 * squares, height: 400 * squares, url: '', mime: '' }, grid: { dpi: 400, offset: { x: 200 * squares, y: 200 * squares } }, ...extra });

describe('rules', () => {
  it('has all 15 conditions in both rule sets', () => {
    expect(CONDITIONS).toHaveLength(15);
    for (const c of CONDITIONS) for (const r of ['2024', '2014'] as const) expect(c.summary[r].length, c.id).toBeGreaterThan(0);
  });
  it('marks a change only where the two texts differ', () => {
    for (const c of CONDITIONS) if (c.change) expect(c.summary['2024']).not.toEqual(c.summary['2014']);
  });
  it('works out Exhaustion for its level', () => {
    expect(rulesFor('exhaustion', '2024', 3).slice(0, 2)).toEqual(['Subtract 6 from its D20 Tests.', 'Speed drops by 15 feet.']);
    expect(rulesFor('exhaustion', '2014', 2).slice(0, 2)).toEqual(['Disadvantage on ability checks.', 'Speed halved.']);
    expect(rulesFor('exhaustion', '2014', 5)).toContain('Speed 0.');
    expect(rulesFor('exhaustion', '2014', 5)).not.toContain('Speed halved.');
    expect([clampLevel(9), clampLevel('x'), clampLevel(-2)]).toEqual([6, 1, 1]);
  });
  it('says what a condition brings along', () => expect(oneLine('paralyzed', '2024')).toMatch(/^Paralyzed \(2024\): Also Incapacitated\. /));
});

describe('badge placement', () => {
  it('finds the token whatever its own grid, scale and flip', () => {
    expect(frameOf(token(1), 150)).toEqual({ center: { x: 300, y: 300 }, width: 150, height: 150 });
    expect(frameOf(token(1, { scale: { x: -2, y: 2 } }), 150)).toMatchObject({ width: 300, height: 300 });
    const corner = frameOf(token(1, { rotation: 90, grid: { dpi: 400, offset: { x: 0, y: 0 } } }), 150);
    expect([Math.round(corner.center.x), Math.round(corner.center.y)]).toEqual([225, 375]);
  });
  it('matches the AC bubble: same size, same column, evenly spaced above it', () => {
    const f = frameOf(token(1), 150);
    const slots = layout(f, 2, 150);
    const ac = { x: 375 - 17, y: 375 - 39 };
    for (const s of slots) {
      expect(s.size * DISC).toBeCloseTo(30);
      expect(s.position.x).toBeCloseTo(ac.x);
    }
    expect(slots[1].position.y - slots[0].position.y).toBeCloseTo(ac.y - slots[1].position.y);
  });
  it('ignores rotation, as the AC bubble does', () => expect(layout(frameOf(token(1, { rotation: 90 }), 150), 5, 150)).toEqual(layout(frameOf(token(1), 150), 5, 150)));
  it.each([0.5, 0.65, 0.94, 1, 2, 4])('keeps 1 to 15 badges apart, inside a %s-square token and off its stats', (squares) => {
    const f = frameOf(token(squares), 150);
    const right = 300 + f.width / 2, bottom = 300 + f.height / 2;
    for (let n = 1; n <= 15; n++) {
      const slots = layout(f, n, 150).map((s) => ({ ...s.position, r: (s.size * DISC) / 2 }));
      expect(slots).toHaveLength(n);
      slots.forEach((a, i) => {
        for (const v of [a.x, a.y]) expect(Math.abs(v - 300) + a.r).toBeLessThanOrEqual(f.width / 2);
        for (const b of slots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r * 2);
        if (squares < 0.6) return;
        expect(a.y + a.r, 'health bar').toBeLessThanOrEqual(bottom - 22);
        for (const x of [right - 17, ...(squares > 0.7 ? [right - 49] : [])]) expect(Math.hypot(a.x - x, a.y - (bottom - 39)), 'AC or temporary HP').toBeGreaterThan(a.r + 15);
      });
    }
  });
  it('wraps label text', () => expect(wrap('one two three four', 9)).toBe('one two\nthree\nfour'));
});

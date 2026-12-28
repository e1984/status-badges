import { describe, expect, it } from 'vitest';
import { clampLevel, CONDITIONS, oneLine, rulesFor } from '../src/data/conditions';
import { frameOf, layout, wrap } from '../src/obr/layout';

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
    expect(frameOf(token(1), 150)).toEqual({ center: { x: 300, y: 300 }, width: 150, height: 150, rotation: 0 });
    expect(frameOf(token(1, { scale: { x: -2, y: 2 } }), 150)).toMatchObject({ width: 300, height: 300 });
    const corner = frameOf(token(1, { rotation: 90, grid: { dpi: 400, offset: { x: 0, y: 0 } } }), 150);
    expect([Math.round(corner.center.x), Math.round(corner.center.y)]).toEqual([225, 375]);
  });
  it('starts top right at 28% of a square', () => {
    const [first] = layout(frameOf(token(1), 150), 1, 150);
    expect(first.size).toBeCloseTo(42);
    expect(first.position.x).toBeCloseTo(300 + 75 - 21);
    expect(first.position.y).toBeCloseTo(300 - 75 + 21);
  });
  it.each([0.5, 1, 2, 4])('never overlaps or leaves a %s-square token, for 1 to 15 badges', (squares) => {
    const f = frameOf(token(squares), 150);
    for (let n = 1; n <= 15; n++) {
      const slots = layout(f, n, 150);
      expect(slots).toHaveLength(n);
      slots.forEach((a, i) => {
        for (const v of [a.position.x, a.position.y]) expect(Math.abs(v - 300) + a.size / 2).toBeLessThanOrEqual(f.width / 2 + 0.01);
        for (const b of slots.slice(i + 1)) expect(Math.max(Math.abs(a.position.x - b.position.x), Math.abs(a.position.y - b.position.y))).toBeGreaterThanOrEqual(a.size);
      });
    }
  });
  it('wraps label text', () => expect(wrap('one two three four', 9)).toBe('one two\nthree\nfour'));
});

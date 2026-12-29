import OBR, { type Image } from '@owlbear-rodeo/sdk';
import { describe, expect, it, vi } from 'vitest';
import { drawingFor, drawnByStatBubbles, pill } from '../src/obr/bars';
import { allowed, readJob } from '../src/obr/jobs';
import { change, heal, hurt, readLocks, readStats, writeLock, writeStats } from '../src/obr/stats';

// The Owlbear kit reads the page address as it loads
vi.hoisted(() => { (globalThis as Record<string, unknown>).window = { location: { search: '' }, addEventListener() {} }; });

const STORE = 'com.owlbear-rodeo-bubbles-extension/metadata';
(OBR.player as unknown as { messageBus: { userId: string } }).messageBus.userId = 'me';
const s = { hp: 38, max: 38, temp: 0, ac: 16 };
const set = (stat: 'hp' | 'max' | 'temp' | 'ac', to: string) => ({ do: 'set', stat, to }) as const;

describe('stats', () => {
  it('reads what Stat Bubbles saved, and keeps its other settings when saving', () => {
    const token = { metadata: { [STORE]: { health: 20, 'max health': 38, 'armor class': 16, hide: true, group: 2 } } };
    expect(readStats(token)).toEqual({ hp: 20, max: 38, temp: 0, ac: 16 });
    expect(readLocks(token).numbers).toBe(true);
    writeStats(token, { ...s, hp: 5 });
    expect(token.metadata[STORE]).toMatchObject({ health: 5, hide: true, group: 2 });
    writeLock(token, 'numbers', false);
    writeLock(token, 'stats', true);
    expect(readLocks(token)).toEqual({ numbers: false, stats: true, conditions: false });
    expect(readStats({ metadata: { [STORE]: { health: 'x', 'max health': -4, 'armor class': NaN } } })).toEqual({ hp: 0, max: 0, temp: 0, ac: 0 });
  });
  it('takes damage from temporary HP first, stops at 0, and heals no higher than the maximum', () => {
    expect(hurt({ ...s, temp: 5 }, 8)).toMatchObject({ temp: 0, hp: 35 });
    expect(hurt({ ...s, temp: 5 }, 3)).toMatchObject({ temp: 2, hp: 38 });
    expect(hurt(s, 99).hp).toBe(0);
    expect(heal({ ...s, hp: 30 }, 20).hp).toBe(38);
    expect(heal({ ...s, hp: 45 }, 5).hp).toBe(45);
  });
  it('understands plain numbers and + or -', () => {
    expect(change(s, set('hp', '12')).hp).toBe(12);
    expect(change({ ...s, temp: 4 }, set('hp', '-10'))).toMatchObject({ hp: 32, temp: 0 });
    expect(change(s, set('ac', '+2')).ac).toBe(18);
    expect(change(s, set('temp', '-3')).temp).toBe(0);
    expect(change(s, set('ac', '')).ac).toBe(0);
    for (const junk of ['', 'abc', '1+1', '--4']) expect(change(s, set('hp', junk))).toEqual(s);
    expect(change({ hp: 0, max: 0, temp: 0, ac: 0 }, set('max', '20')).hp).toBe(20);
    expect(change({ hp: 0, max: 0, temp: 0, ac: 0 }, set('hp', '20')).max).toBe(20);
  });
});

describe('who may change what', () => {
  const token = (...locks: ('stats' | 'conditions' | 'numbers')[]) => { const t = { metadata: {} }; locks.forEach((l) => writeLock(t, l, true)); return t; };
  it('lets players change everything but the locks until the GM says otherwise', () => {
    for (const j of [set('hp', '5'), set('ac', '5'), { do: 'clear' } as const]) expect(allowed(token(), j)).toBe(true);
    expect(allowed(token(), { do: 'lock', lock: 'stats', on: false })).toBe(false);
  });
  it('keeps health open when stats are locked', () => {
    expect([set('hp', '5'), set('temp', '5'), set('max', '5'), set('ac', '5')].map((j) => allowed(token('stats'), j))).toEqual([true, true, false, false]);
    expect(allowed(token('conditions'), { do: 'clear' })).toBe(false);
    expect(allowed(token('conditions'), set('ac', '1'))).toBe(true);
  });
  it('takes damage but not guesses while numbers are hidden', () => {
    expect(allowed(token('numbers', 'stats', 'conditions'), { do: 'damage', by: 3 })).toBe(true);
    expect(allowed(token('numbers'), set('hp', '-3'))).toBe(true);
    expect(allowed(token('numbers'), set('hp', '3'))).toBe(false);
  });
  it('drops malformed requests', () => {
    for (const j of [null, {}, { do: 'lock', lock: 'hp', on: false }, { do: 'damage', by: -5 }, { do: 'damage', by: 1.5 }, { do: 'set', stat: '__proto__', to: '1' }, { do: 'set', stat: 'hp', to: 'x'.repeat(13) }, { do: 'condition', id: 'nope', on: true }]) expect(readJob(j)).toBeNull();
    expect(readJob({ do: 'damage', by: 5, more: 1 })).toEqual({ do: 'damage', by: 5 });
  });
});

describe('bars', () => {
  const token = (stats: typeof s, squares = 1) => {
    const t = { id: 'a', type: 'IMAGE', layer: 'CHARACTER', visible: true, position: { x: 300, y: 300 }, rotation: 45, scale: { x: 1, y: 1 }, metadata: {}, image: { width: 400 * squares, height: 400 * squares }, grid: { dpi: 400, offset: { x: 200 * squares, y: 200 * squares } } } as unknown as Image;
    writeStats(t, stats);
    return t;
  };
  const parts = (t: Image, gm = false) => drawingFor(t, 150, gm).map((i) => i.id.replace('a-status-badges-', ''));
  it('draws only what the token has', () => {
    expect(parts(token(s))).toEqual(['bar', 'fill', 'hp', 'ac', 'ac-text']);
    expect(parts(token({ ...s, hp: 0, temp: 3 }))).toEqual(['bar', 'hp', 'ac', 'ac-text', 'temp', 'temp-text']);
    expect(parts(token({ hp: 0, max: 0, temp: 0, ac: 0 }))).toEqual([]);
  });
  it('shows hidden numbers to the GM alone', () => {
    const t = token(s);
    writeLock(t, 'numbers', true);
    expect(parts(t)).toEqual([]);
    expect(parts(t, true)).toHaveLength(5);
  });
  it('cuts the bar at the right width', () => {
    for (const f of [0.01, 0.3, 0.97, 1]) {
      const p = pill(146, 20, f);
      expect(Math.max(...p.map((q) => q.x))).toBeCloseTo(146 * f);
      expect(Math.min(...p.map((q) => q.x))).toBeCloseTo(0);
    }
  });
  it('leaves tokens that Stat Bubbles is drawing on alone', () => expect([...drawnByStatBubbles([{ id: 't-1-ac-background' }, { id: 't-1-ac-text' }, { id: 'a-status-badges-bar' }] as Image[])]).toEqual(['t-1']));
});

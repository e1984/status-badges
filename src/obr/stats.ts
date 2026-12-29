import type { Image, Item } from '@owlbear-rodeo/sdk';
import { ID } from '../env';

/**
 * Stats live where the Stat Bubbles extension keeps them, in the same form. Numbers already on tokens
 * carry over with nothing to retype, and the two agree if a room has both.
 */
const STORE = 'com.owlbear-rodeo-bubbles-extension/metadata';
const FIELDS = { hp: 'health', max: 'max health', temp: 'temporary health', ac: 'armor class' } as const;
const LOCKS = `${ID}/locks`;
const LIMIT: Stats = { hp: 9999, max: 9999, temp: 999, ac: 999 };

export type Stat = keyof typeof FIELDS;
export type Stats = Record<Stat, number>;
/** What players may not do with a token */
export interface Locks { stats: boolean; conditions: boolean; numbers: boolean }
export type Lock = keyof Locks;
export const STATS = Object.keys(FIELDS) as Stat[];

export type StatJob = { do: 'set'; stat: Stat; to: string } | { do: 'damage' | 'heal'; by: number };

type Holder = Pick<Item, 'metadata'>;
const storeOf = (i: Holder) => (i.metadata[STORE] ?? {}) as Record<string, unknown>;
const whole = (v: unknown, limit: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(limit, Math.max(0, Math.trunc(v))) : 0);

export const isToken = (i: Item): i is Image => (i.layer === 'CHARACTER' || i.layer === 'MOUNT') && i.type === 'IMAGE';

export const readStats = (i: Holder) => Object.fromEntries(STATS.map((s) => [s, whole(storeOf(i)[FIELDS[s]], LIMIT[s])])) as Stats;

export function readLocks(i: Holder): Locks {
  const own = (i.metadata[LOCKS] ?? {}) as Partial<Locks>;
  return { stats: own.stats === true, conditions: own.conditions === true, numbers: storeOf(i).hide === true };
}

/** These two change the item they are given, for use inside updateItems */
export function writeStats(i: Holder, stats: Stats) {
  i.metadata[STORE] = { ...storeOf(i), ...Object.fromEntries(STATS.map((s) => [FIELDS[s], stats[s]])) };
}
export function writeLock(i: Holder, lock: Lock, on: boolean) {
  if (lock === 'numbers') i.metadata[STORE] = { ...storeOf(i), hide: on };
  else i.metadata[LOCKS] = { ...(i.metadata[LOCKS] as object | undefined), [lock]: on };
}

/** Temporary hit points go first, and healing stops at the maximum */
export function hurt(s: Stats, by: number): Stats {
  const soaked = Math.min(s.temp, by);
  return { ...s, temp: s.temp - soaked, hp: Math.max(0, s.hp - (by - soaked)) };
}
export const heal = (s: Stats, by: number): Stats => ({ ...s, hp: Math.max(s.hp, Math.min(s.max || LIMIT.hp, s.hp + by)) });

/** "38" sets a number, "+5" and "-7" change it. Null means it can't be understood. */
export function parse(text: string): { sign: '' | '+' | '-'; n: number } | null {
  const m = /^\s*([+-]?)\s*(\d{1,4})\s*$/.exec(text);
  return m && { sign: m[1] as '' | '+' | '-', n: Number(m[2]) };
}

export function change(s: Stats, job: StatJob): Stats {
  if (job.do !== 'set') return job.do === 'damage' ? hurt(s, job.by) : heal(s, job.by);
  const typed = parse(job.to || (job.stat === 'hp' ? '?' : '0'));
  if (!typed) return s;
  const { sign, n } = typed;
  if (job.stat === 'hp' && sign) return sign === '-' ? hurt(s, n) : heal(s, n);
  const next = { ...s, [job.stat]: whole(sign === '-' ? s[job.stat] - n : sign ? s[job.stat] + n : n, LIMIT[job.stat]) };
  // A first maximum starts the creature at full health
  if (job.stat === 'max' && !s.max && !s.hp) next.hp = next.max;
  if (job.stat === 'hp' && !s.max) next.max = next.hp;
  return next;
}

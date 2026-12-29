import OBR, { type Item, type Permission } from '@owlbear-rodeo/sdk';
import { isCondition, type ConditionId } from '../data/conditions';
import { ID } from '../env';
import { clearAll, setCondition, stepLevel } from './badgeManager';
import { change, isToken, readLocks, readStats, STATS, writeLock, writeStats, type Lock, type StatJob } from './stats';

/** Every change to a token, in a form that can be sent to the GM */
export type Job =
  | StatJob
  | { do: 'condition'; id: ConditionId; on: boolean }
  | { do: 'level'; by: 1 | -1 }
  | { do: 'clear' }
  | { do: 'lock'; lock: Lock; on: boolean };

/** An error whose message is meant for the person at the table */
export class Refused extends Error {}

const ASK = `${ID}/ask`;
const ANSWER = `${ID}/answer`;

/** Anyone can change health. The GM can lock everything else, one token at a time. */
export function allowed(item: Pick<Item, 'metadata'>, job: Job): boolean {
  const locks = readLocks(item);
  switch (job.do) {
    case 'damage': case 'heal': return true;
    case 'set': {
      const health = job.stat === 'hp' || job.stat === 'temp';
      return (!locks.numbers || (job.stat === 'hp' && /^\s*[+-]/.test(job.to))) && (health || !locks.stats);
    }
    case 'condition': case 'level': case 'clear': return !locks.conditions;
    case 'lock': return false;
  }
}

async function run(ids: string[], job: Job) {
  switch (job.do) {
    case 'condition': return setCondition(ids, job.id, job.on);
    case 'level': return stepLevel(ids, job.by);
    case 'clear': return clearAll(ids);
  }
  // Worked out from what's on the token at that moment, so two people's hits both count
  await OBR.scene.items.updateItems((i) => ids.includes(i.id) && isToken(i), (drafts) => {
    for (const d of drafts) {
      if (job.do === 'lock') writeLock(d, job.lock, job.on);
      else {
        const now = readStats(d);
        if (job.do !== 'set' && !now.max && !now.hp) continue;
        writeStats(d, change(now, job));
      }
    }
  });
}

const LOCKED = 'The GM has locked that for this token.';

/**
 * While a GM is in the room, their background page makes every change, one at a time. Each save replaces
 * the whole number, so two people saving for themselves could undo each other.
 */
export async function perform(ids: string[], job: Job) {
  const [role, others] = await Promise.all([OBR.player.getRole(), OBR.party.getPlayers()]);
  const isGM = role === 'GM';
  if (!isGM) {
    // Said straight away, though the GM's copy is what enforces it
    const open = (await OBR.scene.items.getItems(ids)).filter((i) => isToken(i) && allowed(i, job));
    if (!open.length) throw new Refused(LOCKED);
    ids = open.map((i) => i.id);
    if (!others.some((p) => p.role === 'GM')) {
      if (await mayDirectly(open, job)) return run(ids, job);
      throw new Refused('The GM needs to be in the room for you to change this.');
    }
  }
  return ask(ids, job);
}

async function mayDirectly(items: Item[], job: Job) {
  const has = new Set(await OBR.room.getPermissions());
  if (job.do === 'condition' || job.do === 'level' || job.do === 'clear') {
    return (['ATTACHMENT_CREATE', 'ATTACHMENT_UPDATE', 'ATTACHMENT_DELETE'] as const).every((p) => has.has(p));
  }
  return items.every((i) => has.has(`${i.layer}_UPDATE` as Permission) && (!has.has('CHARACTER_OWNER_ONLY') || i.createdUserId === OBR.player.id));
}

/** Owlbear says who sent a message, so a player can't claim to be the GM */
async function sentByGM(connectionId: string) {
  const [me, role, others] = await Promise.all([OBR.player.getConnectionId(), OBR.player.getRole(), OBR.party.getPlayers()]);
  return connectionId === me ? role === 'GM' : others.some((p) => p.connectionId === connectionId && p.role === 'GM');
}

function ask(ids: string[], job: Job) {
  const request = crypto.randomUUID();
  return new Promise<void>((resolve, reject) => {
    const finish = (error?: string) => {
      clearTimeout(timer);
      stop();
      if (error) reject(new Refused(error));
      else resolve();
    };
    const timer = setTimeout(() => finish("No answer from the GM's browser. Check the token before trying again."), 6000);
    const stop = OBR.broadcast.onMessage(ANSWER, async ({ data, connectionId }) => {
      const answer = data as { request?: unknown; error?: string } | undefined;
      // Everyone in the room sees the request, so another player could try to answer it
      if (answer?.request === request && (await sentByGM(connectionId))) finish(answer.error);
    });
    OBR.broadcast.sendMessage(ASK, { request, ids, job }, { destination: 'ALL' }).catch(() => finish("That couldn't be sent. Try again."));
  });
}

/** Messages come from other people's browsers, so only well-formed requests get through */
export function readJob(v: unknown): Job | null {
  const j = (v ?? {}) as Record<string, unknown>;
  switch (j.do) {
    case 'damage': case 'heal': return Number.isInteger(j.by) && (j.by as number) > 0 && (j.by as number) <= 9999 ? { do: j.do, by: j.by as number } : null;
    case 'set': return STATS.includes(j.stat as never) && typeof j.to === 'string' && j.to.length <= 12 ? { do: 'set', stat: j.stat as (typeof STATS)[number], to: j.to } : null;
    case 'condition': return isCondition(j.id) && typeof j.on === 'boolean' ? { do: 'condition', id: j.id, on: j.on } : null;
    case 'level': return j.by === 1 || j.by === -1 ? { do: 'level', by: j.by } : null;
    case 'clear': return { do: 'clear' };
    case 'lock': return ['stats', 'conditions', 'numbers'].includes(j.lock as string) && typeof j.on === 'boolean' ? { do: 'lock', lock: j.lock as Lock, on: j.on } : null;
    default: return null;
  }
}

let queue: Promise<unknown> = Promise.resolve();
/** Work in this page that changes tokens or badges, one piece at a time */
export function inTurn(work: () => Promise<unknown>) {
  queue = queue.then(work).catch((e) => console.error('[Status Badges]', e));
  return queue;
}

/** Runs in every background page. With several GMs in the room, exactly one acts, or damage would count twice. */
export function listenForJobs() {
  return OBR.broadcast.onMessage(ASK, ({ data, connectionId }) => {
    const { request, ids, job: raw } = (data ?? {}) as { request?: unknown; ids?: unknown; job?: unknown };
    const job = readJob(raw);
    if (typeof request !== 'string' || !job || !Array.isArray(ids) || ids.length > 200 || !ids.every((i) => typeof i === 'string')) return;
    void inTurn(async () => {
      if ((await OBR.player.getRole()) !== 'GM') return;
      const [me, others] = await Promise.all([OBR.player.getConnectionId(), OBR.party.getPlayers()]);
      if (others.some((p) => p.role === 'GM' && p.connectionId < me)) return;
      const fromGM = await sentByGM(connectionId);
      let error: string | undefined;
      try {
        const open = (await OBR.scene.items.getItems(ids as string[])).filter((i) => isToken(i) && (fromGM || (i.visible && allowed(i, job)))); // Players can't touch what's hidden from them
        if (open.length) await run(open.map((i) => i.id), job);
        else error = LOCKED;
      } catch (e) {
        console.error('[Status Badges]', e);
        error = "That didn't save. Try again.";
      }
      await OBR.broadcast.sendMessage(ANSWER, { request, error }, { destination: 'ALL' });
    });
  });
}

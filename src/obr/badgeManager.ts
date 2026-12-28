import OBR, { buildImage, buildLabel, isImage, type AttachmentBehavior, type Image, type Item } from '@owlbear-rodeo/sdk';
import { clampLevel, isCondition, oneLine, titleOf, type ConditionId, type Ruleset } from '../data/conditions';
import { badgeUrl, ID } from '../env';
import { frameOf, layout, under, wrap } from './layout';

export const DATA_KEY = `${ID}/data`;
const PIN_KEY = `${ID}/pin`;
/** Badge pictures are this many pixels across, and fill one square at scale 1 */
const PX = 256;
/** Badges stay upright and in place when their token turns, as AC and HP bubbles do */
const UPRIGHT: AttachmentBehavior[] = ['ROTATION'];

export interface Active { id: ConditionId; level?: number }
export interface TokenState { token: Image; active: Active[]; pinned: ConditionId[] }
interface Pin { conditions: ConditionId[]; ruleset: Ruleset }

const dataOf = (i: Item): Active | null => {
  const d = i.metadata[DATA_KEY] as { conditionId?: unknown; level?: unknown } | undefined;
  if (!d || !isCondition(d.conditionId)) return null;
  return d.conditionId === 'exhaustion' ? { id: d.conditionId, level: clampLevel(d.level) } : { id: d.conditionId };
};
const pinOf = (i: Item) => i.metadata[PIN_KEY] as Pin | undefined;
const isToken = (i: Item): i is Image => i.layer === 'CHARACTER' && isImage(i);

/** Two people adding the same condition at once can leave a double; only the first counts. */
const badgesOn = (items: Item[], tokenId: string) => {
  const seen = new Map<ConditionId, { item: Item; active: Active }>();
  const extra: Item[] = [];
  for (const item of items) {
    const active = item.attachedTo === tokenId ? dataOf(item) : null;
    if (!active) continue;
    if (seen.has(active.id)) extra.push(item);
    else seen.set(active.id, { item, active });
  }
  return { badges: [...seen.values()], extra };
};

export function readTokens(items: Item[], ids: string[]): TokenState[] {
  const chosen = new Set(ids);
  return items.filter((i): i is Image => chosen.has(i.id) && isToken(i)).map((token) => ({
    token,
    active: badgesOn(items, token.id).badges.map((b) => b.active),
    pinned: items.filter((i) => i.attachedTo === token.id).map(pinOf).find(Boolean)?.conditions ?? [],
  }));
}

export const tokenName = (t: Image) => t.text?.plainText?.trim() || t.name || 'Token';

const NEEDED = ['ATTACHMENT_CREATE', 'ATTACHMENT_UPDATE', 'ATTACHMENT_DELETE'] as const;
export const mayEdit = async () => (await Promise.all(NEEDED.map((p) => OBR.player.hasPermission(p)))).every(Boolean);

type Change = (now: { active: Active[]; pin: Pin | null }) => { active: Active[]; pin: Pin | null };

/** Reads what's on each token, applies the change, then adds, removes and re-stacks only what differs. */
async function apply(tokenIds: string[], change: Change) {
  const [items, dpi] = await Promise.all([OBR.scene.items.getItems(), OBR.scene.grid.getDpi()]);
  const add: Item[] = [];
  const remove: string[] = [];
  const move = new Map<string, { position: Item['position']; scale: number; active: Active; relevel: boolean }>();

  for (const token of items.filter((i): i is Image => tokenIds.includes(i.id) && isToken(i))) {
    const { badges, extra } = badgesOn(items, token.id);
    const labels = items.filter((i) => i.attachedTo === token.id && pinOf(i));
    const next = change({ active: badges.map((b) => b.active), pin: labels[0] ? pinOf(labels[0])! : null });
    remove.push(...extra.map((i) => i.id), ...badges.filter((b) => !next.active.some((a) => a.id === b.active.id)).map((b) => b.item.id));

    const frame = frameOf(token, dpi);
    layout(frame, next.active.length, dpi).forEach(({ position, size }, n) => {
      const active = next.active[n];
      const scale = size / dpi;
      const had = badges.find((b) => b.active.id === active.id);
      if (!had) add.push(buildBadge(token, active, position, scale));
      else if (had.active.level !== active.level || Math.abs(had.item.position.x - position.x) + Math.abs(had.item.position.y - position.y) > 0.5 || Math.abs(had.item.scale.x - scale) > 0.001 || (had.item as Image).image.url !== badgeUrl(had.active) || had.item.rotation !== 0 || !had.item.disableAttachmentBehavior?.includes('ROTATION')) {
        move.set(had.item.id, { position, scale, active, relevel: had.active.level !== active.level });
      }
    });

    const pinned = next.active.filter((a) => next.pin?.conditions.includes(a.id));
    const text = next.pin ? pinned.map((a) => wrap(oneLine(a.id, next.pin!.ruleset, a.level))).join('\n') : '';
    const same = labels.length === 1 && text !== '' && (labels[0] as unknown as { text: { plainText: string } }).text.plainText === text;
    if (!same) {
      remove.push(...labels.map((i) => i.id));
      if (text) add.push(buildPin(token, text, { conditions: pinned.map((a) => a.id), ruleset: next.pin!.ruleset }, under(frame), dpi));
    }
  }

  if (remove.length) await OBR.scene.items.deleteItems(remove);
  if (move.size) {
    await OBR.scene.items.updateItems((i): i is Image => move.has(i.id), (drafts) => {
      for (const d of drafts) {
        const { position, scale, active, relevel } = move.get(d.id)!;
        d.position = position;
        d.scale = { x: scale, y: scale };
        d.rotation = 0;
        d.disableAttachmentBehavior = UPRIGHT;
        // Re-stacking alone mustn't undo a level someone else just changed
        if (!relevel) {
          d.image.url = badgeUrl(dataOf(d) ?? active);
          continue;
        }
        d.name = titleOf(active.id, active.level);
        d.image.url = badgeUrl(active);
        d.metadata[DATA_KEY] = { conditionId: active.id, level: active.level };
      }
    });
  }
  if (add.length) await OBR.scene.items.addItems(add);
}

function buildBadge(token: Image, active: Active, position: Item['position'], scale: number): Item {
  return buildImage({ width: PX, height: PX, url: badgeUrl(active), mime: 'image/webp' }, { dpi: PX, offset: { x: PX / 2, y: PX / 2 } })
    .name(titleOf(active.id, active.level))
    .description(`${titleOf(active.id, active.level)} on ${tokenName(token)}`)
    .position(position)
    .scale({ x: scale, y: scale })
    .disableAttachmentBehavior(UPRIGHT)
    .attachedTo(token.id)
    .layer('ATTACHMENT')
    // Clicks go through to the token
    .locked(true)
    .disableHit(true)
    .visible(token.visible)
    .metadata({ [DATA_KEY]: { conditionId: active.id, level: active.level } })
    .build();
}

function buildPin(token: Image, text: string, pin: Pin, position: Item['position'], dpi: number): Item {
  return buildLabel()
    .name('Pinned rule')
    .plainText(text)
    .fontSize(dpi * 0.11)
    .fillColor('#F5F7FA')
    .padding(dpi * 0.05)
    .backgroundColor('#1E242B')
    .backgroundOpacity(0.92)
    .cornerRadius(dpi * 0.05)
    .pointerDirection('UP')
    .disableAttachmentBehavior(UPRIGHT)
    .pointerWidth(dpi * 0.08)
    .pointerHeight(dpi * 0.06)
    .position(position)
    .attachedTo(token.id)
    .layer('ATTACHMENT')
    .locked(true)
    .disableHit(true)
    .visible(token.visible)
    .metadata({ [PIN_KEY]: pin })
    .build();
}

export const setCondition = (tokenIds: string[], id: ConditionId, on: boolean) =>
  apply(tokenIds, ({ active, pin }) => {
    if (!on) return { active: active.filter((a) => a.id !== id), pin };
    return { active: active.some((a) => a.id === id) ? active : [...active, id === 'exhaustion' ? { id, level: 1 } : { id }], pin };
  });

/** Steps from the level on the map, not the one on screen, so quick clicks all count. Below 1 removes it. */
export const stepLevel = (tokenIds: string[], by: 1 | -1) =>
  apply(tokenIds, ({ active, pin }) => ({
    active: active.flatMap((a) => (a.id !== 'exhaustion' ? [a] : a.level! + by < 1 ? [] : [{ ...a, level: clampLevel(a.level! + by) }])),
    pin,
  }));

export const setPinned = (tokenIds: string[], id: ConditionId, on: boolean, ruleset: Ruleset) =>
  apply(tokenIds, ({ active, pin }) => ({
    active,
    pin: { ruleset, conditions: [...(pin?.conditions ?? []).filter((c) => c !== id), ...(on ? [id] : [])] },
  }));

export const clearAll = (tokenIds: string[]) => apply(tokenIds, () => ({ active: [], pin: null }));

/** Puts badges back in line after their token is resized, or after an update changes where they go */
export async function tidy() {
  const items = await OBR.scene.items.getItems((i) => dataOf(i) !== null);
  const ids = [...new Set(items.flatMap((i) => i.attachedTo ?? []))];
  if (ids.length) await apply(ids, (now) => now);
}

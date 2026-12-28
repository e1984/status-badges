import OBR from '@owlbear-rodeo/sdk';
import { clampLevel, isCondition, oneLine, type ConditionId, type Ruleset } from '../data/conditions';
import { ID } from '../env';

const CHANNEL = `${ID}/share`;

export const shareRule = (conditionId: ConditionId, ruleset: Ruleset, level?: number) =>
  OBR.broadcast.sendMessage(CHANNEL, { conditionId, ruleset, level }, { destination: 'ALL' });

/** Only the condition's id travels. Each player's own copy supplies the words, so nobody can send made-up text. */
export const listenForRules = () =>
  OBR.broadcast.onMessage(CHANNEL, ({ data }) => {
    const { conditionId, ruleset, level } = (data ?? {}) as { conditionId?: unknown; ruleset?: unknown; level?: unknown };
    if (!isCondition(conditionId)) return;
    void OBR.notification.show(oneLine(conditionId, ruleset === '2014' ? '2014' : '2024', conditionId === 'exhaustion' && level ? clampLevel(level) : undefined), 'INFO');
  });

import OBR from '@owlbear-rodeo/sdk';
import { ID, siteUrl } from '../env';

const TOKENS = [{ key: 'type', value: 'IMAGE' }, { key: 'layer', value: 'CHARACTER', coordinator: '||' as const }, { key: 'layer', value: 'MOUNT' }];

export async function registerContextMenu() {
  // Two, because the GM's has the locks and needs more room
  for (const [role, height] of [['GM', 246], ['PLAYER', 142]] as const) {
    await OBR.contextMenu.create({
      id: `${ID}/stats-${role.toLowerCase()}`,
      icons: [{ icon: siteUrl('stats.svg'), label: 'Edit Stats', filter: { every: TOKENS, roles: [role] } }],
      embed: { url: siteUrl('?mode=stats'), height },
    });
  }
  await OBR.contextMenu.create({
    id: `${ID}/menu`,
    icons: [{ icon: siteUrl('toolbar.svg'), label: 'Conditions', filter: { every: TOKENS } }],
    embed: { url: siteUrl('?mode=menu'), height: 360 },
  });
}

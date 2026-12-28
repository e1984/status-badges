import OBR from '@owlbear-rodeo/sdk';
import { ID, siteUrl } from '../env';

export const registerContextMenu = () =>
  OBR.contextMenu.create({
    id: `${ID}/menu`,
    icons: [{ icon: siteUrl('toolbar.svg'), label: 'Conditions', filter: { every: [{ key: 'layer', value: 'CHARACTER' }, { key: 'type', value: 'IMAGE' }] } }],
    embed: { url: siteUrl('?mode=menu'), height: 360 },
  });

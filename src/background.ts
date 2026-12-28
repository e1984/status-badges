import OBR from '@owlbear-rodeo/sdk';
import { tidy } from './obr/badgeManager';
import { listenForRules } from './obr/broadcast';
import { registerContextMenu } from './obr/contextMenu';

OBR.onReady(async () => {
  listenForRules();
  void registerContextMenu();

  // Only a GM is sure to be allowed to change every token's badges. Waits for a drag or resize to finish.
  let timer = 0;
  const soon = () => {
    clearTimeout(timer);
    timer = window.setTimeout(async () => {
      try {
        if ((await OBR.player.getRole()) === 'GM' && (await OBR.scene.isReady())) await tidy();
      } catch (e) {
        console.error('[Status Badges]', e);
      }
    }, 500);
  };
  OBR.scene.items.onChange(soon);
  OBR.scene.onReadyChange(soon);
  soon();
});

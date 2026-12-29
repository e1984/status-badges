import OBR from '@owlbear-rodeo/sdk';
import { tidy } from './obr/badgeManager';
import { drawBars, forgetBars } from './obr/bars';
import { listenForRules } from './obr/broadcast';
import { registerContextMenu } from './obr/contextMenu';
import { inTurn, listenForJobs } from './obr/jobs';

OBR.onReady(async () => {
  listenForRules();
  listenForJobs();
  void registerContextMenu();

  // Only a GM is sure to be allowed to change every token's badges. Waits for a drag or resize to finish.
  let timer = 0;
  const soon = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      void inTurn(async () => {
        if ((await OBR.player.getRole()) === 'GM' && (await OBR.scene.isReady())) await tidy();
      });
    }, 500);
  };
  const bars = () => void drawBars();
  OBR.scene.items.onChange(() => { bars(); soon(); });
  OBR.scene.onReadyChange(() => { forgetBars(); bars(); soon(); });
  OBR.scene.grid.onChange(bars);
  OBR.scene.local.onChange(bars);
  let role = await OBR.player.getRole();
  OBR.player.onChange((p) => { if (p.role !== role) { role = p.role; bars(); } });
  bars();
  soon();
});

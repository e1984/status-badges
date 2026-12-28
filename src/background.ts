import OBR from '@owlbear-rodeo/sdk';
import { listenForRules } from './obr/broadcast';
import { registerContextMenu } from './obr/contextMenu';

OBR.onReady(() => {
  listenForRules();
  void registerContextMenu();
});

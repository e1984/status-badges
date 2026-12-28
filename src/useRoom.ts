import { useEffect, useState } from 'react';
import OBR, { type Item } from '@owlbear-rodeo/sdk';
import type { Ruleset } from './data/conditions';
import { mayEdit, readTokens, type TokenState } from './obr/badgeManager';

/** The selected tokens and what's on them, kept up to date */
export function useTokens(): TokenState[] {
  const [items, setItems] = useState<Item[]>([]);
  const [selection, setSelection] = useState<string[]>([]);
  useEffect(() => {
    const load = (ready: boolean) => void (ready ? OBR.scene.items.getItems().then(setItems) : setItems([]));
    void OBR.scene.isReady().then(load);
    void OBR.player.getSelection().then((s) => setSelection(s ?? []));
    const stops = [OBR.scene.onReadyChange(load), OBR.scene.items.onChange(setItems), OBR.player.onChange((p) => setSelection(p.selection ?? []))];
    return () => stops.forEach((stop) => stop());
  }, []);
  return readTokens(items, selection);
}

export function useRights() {
  const [rights, setRights] = useState({ edit: false, isGM: false, loaded: false });
  useEffect(() => {
    const load = async () => {
      const [edit, role] = await Promise.all([mayEdit(), OBR.player.getRole()]);
      setRights({ edit, isGM: role === 'GM', loaded: true });
    };
    void load();
    return OBR.room.onPermissionsChange(() => void load());
  }, []);
  return rights;
}

const KEY = 'status-badges-ruleset';
const read = (): Ruleset => {
  try { return localStorage.getItem(KEY) === '2014' ? '2014' : '2024'; } catch { return '2024'; }
};
/** Remembered in this browser, and shared between the menu and the toolbar panel */
export function useRuleset() {
  const [ruleset, set] = useState(read);
  useEffect(() => {
    const sync = () => set(read());
    addEventListener('storage', sync);
    return () => removeEventListener('storage', sync);
  }, []);
  return [ruleset, (r: Ruleset) => {
    try { localStorage.setItem(KEY, r); } catch { /* private browsing: lasts until the panel closes */ }
    set(r);
  }] as const;
}

/** Runs one change at a time, so quick clicks can't trip over each other, and reports a failure in plain words */
let queue: Promise<unknown> = Promise.resolve();
export const useRun = () => (job: () => Promise<unknown>) => {
  queue = queue.then(job).catch((e) => {
    console.error('[Status Badges]', e);
    void OBR.notification.show("That didn't save. Check that a scene is open and that you're allowed to change attachments.", 'ERROR');
  });
};

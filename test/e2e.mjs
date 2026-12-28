/**
 * Drives the built extension as a GM and a player inside a stand-in Owlbear room. Run `npm run build` first.
 * SHOTS=/some/dir saves pictures. EXT_URL=https://... (no trailing slash) tests a published copy.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');

const ext = await preview({ preview: { port: 4831, strictPort: true }, logLevel: 'error' });
const host = createServer((_, res) => res.setHeader('content-type', 'text/html').end(readFileSync(new URL('./host.html', import.meta.url)))).listen(4832);
const browser = await chromium.launch(process.env.EXT_URL && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {});
const errors = [];
const step = (s) => console.log('✓', s);
let page;
const until = async (what, fn) => {
  for (const end = Date.now() + 8000; !(await fn()); ) {
    if (Date.now() > end) throw new Error(`Timed out: ${what}`);
    await new Promise((r) => setTimeout(r, 40));
  }
};
const shot = (name, sel) => process.env.SHOTS && page.waitForTimeout(150).then(() => page.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }));
try {
  page = await (await browser.newContext({ viewport: { width: 1700, height: 640 }, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(`http://localhost:4832/?ext=${process.env.EXT_URL ?? 'http://localhost:4831'}`);
  const [gm, p1] = ['gm', 'p1'].map((k) => page.frameLocator(`iframe[name="${k}-pop"]`));
  const btn = (f, name) => f.getByRole('button', { name, exact: true });
  const room = (fn, arg) => page.evaluate(fn, arg);
  const KEY = 'io.github.e1984.status-badges/data';
  const on = (id) => room(([id, KEY]) => window.room.items.filter((i) => i.attachedTo === id && i.metadata[KEY]).map((i) => i.metadata[KEY].conditionId + (i.metadata[KEY].level ?? '')), [id, KEY]);
  const has = (id, list) => until(`${id}: ${list}`, async () => (await on(id)).join() === list);

  await gm.getByText('Select a token to see').waitFor();
  await btn(gm, 'Restrained').click();
  await gm.getByText('Disadvantage on Dexterity saves.').waitFor();
  await shot('lookup', 'iframe[name="gm-pop"]');
  await btn(gm, 'Share Restrained with the room').click();
  await until('everyone told', () => room(() => ['Greta', 'Pip'].every((n) => window.room.toasts.some((t) => t[0] === n && t[2].startsWith('Restrained (2024): Speed is 0')))));
  await room(() => window.forge({ conditionId: '<b>made up</b>', ruleset: 'x' }));
  step('with nothing selected it is a rules reference, and sharing reaches everyone');

  await until('menu', () => room(() => window.room.menus.Greta));
  const menu = await room(() => window.room.menus.Greta);
  assert.deepEqual(menu.icons[0].filter.every.map((f) => f.value), ['CHARACTER', 'IMAGE']);
  await room(() => window.select('gm', ['t1']));
  await room((url) => window.open_('gm', 'menu', url), menu.embed.url);
  const m = page.frameLocator('iframe[name="gm-menu"]');
  await btn(m, 'Grappled').click();
  await has('t1', 'grappled');
  await m.getByText('Disadvantage on attacks against anyone but the grappler.').waitFor();
  const badge = await room(() => window.room.items.find((i) => i.attachedTo === 't1'));
  assert.ok(badge.layer === 'ATTACHMENT' && badge.locked && badge.disableHit && badge.image.url.startsWith('http'));
  assert.ok(Math.abs(badge.position.x - (225 + 70.5 - 17)) < 0.01 && Math.abs(badge.position.y - (225 - 70.5 + 17)) < 0.01, JSON.stringify(badge.position));
  await shot('one', '#map');
  await btn(m, 'Compare Grappled with 2014').click();
  await m.getByText('Changed in 2024: It now has').waitFor();
  await shot('menu', 'iframe[name="gm-menu"]');
  step('right-click menu adds a badge at the top right, shows the rule and compares editions');

  await btn(gm, 'Remove Grappled').waitFor();
  for (const c of ['Poisoned', 'Exhaustion', 'Stunned', 'Prone']) await btn(m, c).click();
  await has('t1', 'grappled,poisoned,exhaustion1,stunned,prone');
  await btn(gm, 'Raise Exhaustion level').evaluate((b) => { b.click(); b.click(); });
  await has('t1', 'grappled,poisoned,exhaustion3,stunned,prone');
  await gm.getByText('Subtract 6 from its D20 Tests.').waitFor();
  assert.ok(await room(() => window.room.items.some((i) => i.image?.url.includes('/exhaustion-3.webp?v='))));
  await btn(m, 'Grappled').click();
  await has('t1', 'poisoned,exhaustion3,stunned,prone');
  await until('stack closes up', () => room(() => window.room.items.find((i) => i.attachedTo === 't1').position.y < 172));
  await shot('panel', 'iframe[name="gm-pop"]');
  step('quick clicks all land, Exhaustion counts levels, and the stack closes up after a removal');

  await btn(m, '2014').click();
  await gm.getByText('Speed halved.').waitFor();
  await btn(m, '2024').click();
  await gm.getByText('Subtract 6 from its D20 Tests.').waitFor();
  step('switching editions updates the menu and the panel together');

  await room(() => window.select('gm', ['t1', 't2', 'map']));
  await gm.getByRole('heading', { name: '2 tokens' }).waitFor();
  assert.equal(await btn(m, 'Stunned').getAttribute('aria-pressed'), 'mixed');
  await btn(m, 'Stunned').click();
  await has('t2', 'stunned');
  await btn(m, 'Stunned').click();
  await has('t2', '');
  await has('t1', 'poisoned,exhaustion3,prone');
  assert.equal((await on('map')).length, 0);
  step('several tokens at once: a mixed state fills in, then clears; props are left alone');

  await room(() => window.select('gm', ['t2']));
  for (const c of ['Restrained', 'Blinded']) await btn(m, c).click();
  await btn(m, 'Pin Restrained rule on the map').click();
  await until('pinned', () => room(() => window.room.items.some((i) => i.type === 'LABEL' && i.attachedTo === 't2' && /^Restrained \(2024\)/.test(i.text.plainText))));
  await room(() => window.select('gm', ['t3']));
  for (const c of ['Invisible', 'Charmed', 'Paralyzed', 'Petrified', 'Unconscious', 'Deafened', 'Frightened', 'Incapacitated']) await btn(m, c).click();
  await until('eight', async () => (await on('t3')).length === 8);
  await shot('map', '#map');
  await room(() => window.select('gm', ['t2']));
  await btn(m, 'Remove Restrained').click();
  await until('unpinned', () => room(() => !window.room.items.some((i) => i.type === 'LABEL')));
  step('a rule pins to the map and goes when its condition does');

  const spots = () => room(() => window.room.items.filter((i) => i.attachedTo === 't2').map((i) => [i.position.x, i.position.y, i.rotation, i.scale.x]));
  const before = await spots();
  await room(() => window.resize('t2', 0.5, 90));
  await until('re-stacked', async () => (await spots())[0][0] < before[0][0] - 50);
  assert.deepEqual((await spots()).map((s) => s.slice(2)), before.map((s) => s.slice(2)));
  step('badges move with a resized token, and keep their size and stay upright');

  await room(() => window.staleArt('t2'));
  await until('art refreshed', () => room(() => window.room.items.filter((i) => i.attachedTo === 't2').every((i) => /\?v=\w{8}$/.test(i.image.url))));
  step('badges already on tokens switch to new artwork');

  await room(() => window.select('p1', ['t1']));
  await p1.getByText('ask the GM to let players').waitFor();
  await p1.getByText('Disadvantage on attacks and ability checks.').waitFor();
  assert.equal(await btn(p1, 'Remove Poisoned').count() + await btn(p1, 'Pin Poisoned rule on the map').count(), 0);
  await room(() => window.setPermissions(['ATTACHMENT_CREATE', 'ATTACHMENT_UPDATE', 'ATTACHMENT_DELETE']));
  await btn(p1, 'Remove Poisoned').click();
  await has('t1', 'exhaustion3,prone');
  await btn(p1, 'Remove all conditions').click();
  await has('t1', '');
  step('players can always read; they can change badges only with permission');
  assert.equal(await room(() => window.room.toasts.length), 2);
  assert.deepEqual(errors, []);
  step('no errors, and a forged share was ignored');
} catch (e) {
  console.error(e, errors);
  await page?.screenshot({ path: `${process.env.SHOTS ?? '.'}/failure.png` });
  process.exitCode = 1;
} finally {
  await browser.close();
  host.close();
  await ext.close();
}
process.exit();

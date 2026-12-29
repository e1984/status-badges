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

  await until('menus', () => room(() => Object.keys(window.room.menus).length === 6));
  const menus = await room(() => window.room.menus);
  const menu = menus['Greta Conditions'];
  assert.deepEqual(menu.icons[0].filter.every.map((f) => f.value), ['IMAGE', 'CHARACTER', 'MOUNT']);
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

  // --- Stats
  const STORE = 'com.owlbear-rodeo-bubbles-extension/metadata';
  const stats = (id) => room(([id, S]) => { const m = window.room.items.find((i) => i.id === id).metadata[S] ?? {}; return [m.health, m['max health'], m['temporary health'], m['armor class']].map((n) => n ?? 0).join(); }, [id, STORE]);
  const reads = (id, want) => until(`${id} at ${want}`, async () => (await stats(id)) === want);
  const drawn = (who, id) => room(([who, id]) => window.local[who].filter((i) => i.attachedTo === id && i.type === 'TEXT').map((i) => i.text.plainText).join(), [who, id]);
  const draws = (who, id, want) => until(`${who} sees ${want} on ${id}`, async () => (await drawn(who, id)) === want);
  const [sg, sp] = ['gm', 'p1'].map((k) => page.frameLocator(`iframe[name="${k}-stats"]`));
  await page.evaluate(() => document.querySelector('iframe.menu').remove());
  await room(([a, b]) => { window.open_('gm', 'stats', a); window.open_('p1', 'stats', b); }, [menus['Greta Edit Stats GM'].embed.url, menus['Pip Edit Stats PLAYER'].embed.url]);
  const type = async (f, label, text) => { await f.getByLabel(label, { exact: true }).fill(text); await f.getByLabel(label, { exact: true }).press('Enter'); };
  const hit = async (f, n, how) => { await f.getByLabel('Amount of damage or healing').fill(String(n)); await btn(f, how).click(); };

  await room(() => window.select('gm', ['t1']));
  await type(sg, 'Max HP', '38');
  await reads('t1', '38,38,0,0');
  await type(sg, 'AC', '16');
  await type(sg, 'Temp HP', '5');
  await draws('gm', 't1', '38/38,16,5');
  await draws('p1', 't1', '38/38,16,5');
  await type(sg, 'HP', '-8');
  await reads('t1', '35,38,0,16');
  await draws('p1', 't1', '35/38,16');
  await sg.getByLabel('AC', { exact: true }).fill('99');
  await sg.getByLabel('AC', { exact: true }).press('Escape');
  assert.equal(await sg.getByLabel('AC', { exact: true }).inputValue(), '16');
  step('typing stats draws them for everyone, damage uses up temporary HP first, and Escape cancels');

  await room(() => window.setPermissions([]));
  await room(() => window.select('p1', ['t1']));
  await hit(sp, 10, 'Damage');
  await reads('t1', '25,38,0,16');
  await type(sp, 'AC', '17');
  await reads('t1', '25,38,0,17');
  await btn(p1, 'Remove Prone').waitFor();
  await btn(p1, 'Remove Poisoned').click();
  await has('t1', 'exhaustion3,prone');
  await btn(p1, 'Raise Exhaustion level').click();
  await has('t1', 'exhaustion4,prone');
  assert.equal(await btn(p1, 'Pin Prone rule on the map').count() + await sp.getByLabel('Players can edit conditions').count(), 0);
  step('a player with no permissions at all edits stats and conditions through the GM');

  await sg.getByLabel('Players can edit max HP and AC').click();
  await sg.getByLabel('Players can edit conditions').click();
  await until('AC locked', () => sp.getByLabel('AC', { exact: true }).isDisabled());
  await p1.getByText('The GM has locked conditions here.').waitFor();
  assert.equal(await btn(p1, 'Remove Prone').count(), 0);
  await type(sp, 'HP', '30');
  await reads('t1', '30,38,0,17');
  const ask = (job) => room((job) => window.forge({ request: 'x', ids: ['t1'], job }, 'ask'), job);
  for (const job of [{ do: 'set', stat: 'ac', to: '1' }, { do: 'clear' }, { do: 'lock', lock: 'stats', on: false }]) await ask(job);
  await hit(sp, 5, 'Heal');
  await reads('t1', '35,38,0,17');
  await has('t1', 'exhaustion4,prone');
  // A hidden token can't be changed by a player who somehow knows its id
  await room(() => { window.room.items.find((i) => i.id === 't1').visible = false; });
  await ask({ do: 'damage', by: 9 });
  await page.waitForTimeout(300);
  await reads('t1', '35,38,0,17');
  await room(() => { window.room.items.find((i) => i.id === 't1').visible = true; });
  // Nor can a player answer in the GM's place
  await room(() => { window.faked = 0; window.onAsk = (request) => { window.faked++; window.forge({ request, error: 'Fooled you' }, 'answer'); }; });
  await hit(sp, 1, 'Damage');
  await reads('t1', '34,38,0,17');
  assert.equal(await sp.getByText('Fooled you').count(), 0);
  assert.ok(!(await room(() => window.room.toasts?.some((t) => String(t).includes('Fooled you')))));
  assert.equal(await room(() => { window.onAsk = null; return window.faked; }), 1);
  await hit(sp, 1, 'Heal');
  await reads('t1', '35,38,0,17');
  step('locks hold, even against doctored requests and answers, and health stays open to everyone');

  await sg.getByLabel('Players can see HP and AC').click();
  await draws('p1', 't1', '');
  await draws('gm', 't1', '35/38,17');
  await sp.getByText('The GM is hiding these numbers.').waitFor();
  assert.equal(await sp.getByLabel('HP', { exact: true }).count(), 0);
  await hit(sp, 5, 'Damage');
  await reads('t1', '30,38,0,17');
  await shot('stats-hidden', 'iframe[name="p1-stats"]');
  step('hidden numbers leave the players’ map and menu, but their damage still counts');

  await room(() => window.select('gm', ['t2', 't3']));
  await type(sg, 'Max HP', '60');
  await reads('t3', '60,60,0,0');
  await room(() => { window.room.guests.push({ connectionId: 'a-first', role: 'GM' }); });
  await room(() => window.select('p1', ['t3']));
  await hit(sp, 9, 'Damage');
  await room(() => new Promise((r) => setTimeout(r, 400)));
  assert.equal(await stats('t3'), '60,60,0,0');
  await room(() => { window.room.guests.length = 0; });
  await until('told', async () => (await room(() => window.room.toasts.some((t) => t[0] === 'Pip' && t[2].startsWith('No answer from the GM')))));
  for (let i = 0; i < 6; i++) {
    for (const f of [sp, sg]) await f.getByLabel('Amount of damage or healing').fill('2');
    await Promise.all([btn(sp, 'Damage').click(), btn(sg, 'Damage').click()]);
  }
  await reads('t3', '36,60,0,0');
  await reads('t2', '48,60,0,0');
  step('several tokens change together, two people’s hits both count, and with two GMs only one answers');

  await room(() => window.setPermissions(['CHARACTER_UPDATE']));
  await room(() => { window.room.gmAway = true; });
  await hit(sp, 1, 'Damage');
  await reads('t3', '35,60,0,0');
  await room(() => window.setPermissions([]));
  await hit(sp, 1, 'Damage');
  await until('told the GM is needed', () => room(() => window.room.toasts.some((t) => t[2].startsWith('The GM needs to be in the room'))));
  await room(() => { window.room.gmAway = false; });
  step('with no GM in the room, a player who may edit tokens still can, and others are told why not');

  for (const n of ['t1', 't2', 't3']) await room((n) => window.select('gm', [n]), n);
  await room(() => window.select('gm', ['t2']));
  await type(sg, 'AC', '11');
  await type(sg, 'Temp HP', '112');
  await draws('gm', 't2', '48/60,11,112');
  await shot('stats', 'iframe[name="gm-stats"]');
  await shot('stats-player', 'iframe[name="p1-stats"]');
  await shot('panel-stats', 'iframe[name="gm-pop"]');
  await shot('map-stats', '#map');
  for (const k of ['gm', 'p1']) {
    const spare = await page.frame({ name: `${k}-stats` }).evaluate(() => innerHeight - document.querySelector('main').getBoundingClientRect().bottom);
    assert.ok(spare >= 0 && spare < 14, `${k} menu has ${spare}px to spare`);
  }

  await room(() => window.statBubbles(true));
  await draws('gm', 't1', '');
  await draws('p1', 't1', '');
  await gm.getByText('Stat Bubbles is still on in this room').waitFor();
  await room(() => window.statBubbles(false));
  await draws('gm', 't1', '30/38,17');
  step('where Stat Bubbles is on, its bars are left to it and the GM is told');

  assert.ok(await room(() => !window.room.toasts.some((t) => t[2].includes('made up'))));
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

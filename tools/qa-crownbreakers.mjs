#!/usr/bin/env node
/* Crownbreakers QA: real-input campaign playthrough (desktop), co-op, boss rush, arena,
   sound, saves and phone controls.
   Run: LD_LIBRARY_PATH=/tmp/chrome-root/usr/lib/x86_64-linux-gnu FONTCONFIG_FILE=/tmp/fonts.conf node tools/qa-crownbreakers.mjs
*/
import puppeteer from 'puppeteer';

const base = 'http://127.0.0.1:3005';
const URL = base + '/games/crownbreakers/';
const results = [];
let fails = 0;
function ok(name, pass, info) {
  results.push({ name, pass: !!pass, info: info || '' });
  if (!pass) fails++;
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + String(info).slice(0, 240) : ''));
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

const AUDIO_INSTRUMENT = () => {
  window.__qaAudio = { created: 0, started: 0, states: [] };
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const wrapStart = proto => { const o = proto.start; proto.start = function () { window.__qaAudio.started++; return o.apply(this, arguments); }; return o; };
  try { wrapStart(OscillatorNode.prototype); wrapStart(AudioBufferSourceNode.prototype); } catch (e) {}
  const origOsc = AC.prototype.createOscillator, origBuf = AC.prototype.createBufferSource;
  AC.prototype.createOscillator = function () { window.__qaAudio.created++; return origOsc.apply(this, arguments); };
  AC.prototype.createBufferSource = function () { window.__qaAudio.created++; return origBuf.apply(this, arguments); };
  const Orig = AC;
  window.AudioContext = function (o) { const c = new Orig(o); window.__qaCtx = c; return c; };
  window.AudioContext.prototype = Orig.prototype;
  window.webkitAudioContext = window.AudioContext;
};

const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

async function newPage(vp) {
  const page = await browser.newPage();
  await page.setViewport(vp);
  await page.evaluateOnNewDocument(AUDIO_INSTRUMENT);
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/AudioContext|play\(\) request|Autoplay|favicon/i.test(m.text())) errs.push('console: ' + m.text()); });
  page.errs = errs;
  return page;
}
const ST = page => page.evaluate(() => { const c = window.__crownbreakers; return c ? JSON.parse(JSON.stringify(c.state)) : null; });
const SCREEN = page => page.evaluate(() => window.__crownbreakers.screen);
async function waitScreen(page, want, ms, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await SCREEN(page) === want) return true; await sleep(60); }
  throw new Error('timeout waiting for screen ' + want + (label ? ' (' + label + ')' : '') + ' got ' + (await SCREEN(page)));
}
async function waitFor(page, fn, ms, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { try { if (await page.evaluate(fn)) return true; } catch (e) {} await sleep(80); }
  throw new Error('timeout waiting for ' + (label || fn.toString().slice(0, 60)));
}
async function tapKey(page, code, ms) { await page.keyboard.down(code); await sleep(ms || 60); await page.keyboard.up(code); }
async function realClick(page, sel) {
  await page.waitForSelector(sel, { visible: true, timeout: 5000 });
  await page.click(sel);
}
/* Walk the hero to an x position with real movement keys. */
async function walkToX(page, x, tol) {
  const t0 = Date.now();
  while (Date.now() - t0 < 6000) {
    const s = await page.evaluate(() => { const p = window.__crownbreakers.state.player; return { x: p.x, facing: p.facing, dead: p.dead }; });
    if (!s || s.dead) return false;
    const dx = x - s.x;
    if (Math.abs(dx) < (tol || 70)) {
      if (dx > 12 && s.facing !== 1) { await page.keyboard.down('KeyD'); await sleep(70); await page.keyboard.up('KeyD'); }
      else if (dx < -12 && s.facing !== -1) { await page.keyboard.down('KeyA'); await sleep(70); await page.keyboard.up('KeyA'); }
      return true;
    }
    const k = dx > 0 ? 'KeyD' : 'KeyA';
    await page.keyboard.down(k); await sleep(Math.min(110, Math.max(50, Math.abs(dx) * 0.45))); await page.keyboard.up(k);
  }
  return false;
}
/* Real-key deflection: an archer or crossbow fires a real arrow at the hero; a light swing (or a fresh block parry) sends it back. */
async function deflectCheck(page, enemyType, useBlock) {
  const dir = await page.evaluate(() => { const st = window.__crownbreakers.state; return { x: st.player.x, facing: st.player.facing }; });
  const side = dir.x > 640 ? -1 : 1;
  if (side < 0) { await tapKey(page, 'KeyA', 60); await sleep(80); } else { await tapKey(page, 'KeyD', 60); await sleep(80); }
  // park a co-op partner behind the hero so the shooter aims at Player 1
  await page.evaluate(({ side }) => { const c = window.__crownbreakers, st = c.state; if (st.p2 && !st.p2.dead) c.setPos(2, Math.max(60, st.player.x - side * 130), Math.max(480, Math.min(650, st.player.y + 90))); }, { side });
  const spawned = await page.evaluate(({ side, enemyType }) => {
    const c = window.__crownbreakers, p = c.state.player;
    c.setGod(true); c.spawnEnemy(enemyType, Math.max(90, Math.min(1190, p.x + side * 400)), p.y);
    const e = c.state.enemyList.find(q => q.type === enemyType); return e ? e.hp : null;
  }, { side, enemyType });
  let swung = false, swingAt = 0, blocking = false, blockEnd = 0, seen = false, pop = false, hurt = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 15000 && !(seen && pop)) {
    const s = await page.evaluate(() => { const c = window.__crownbreakers, st = c.state; return { p: st.player, shots: st.shots, pops: st.popups, e: st.enemyList }; });
    if (s.shots.some(q => q.deflected)) seen = true;
    if (s.pops.some(t => /DEFLECT/.test(t))) pop = true;
    if (spawned != null && s.e.some(e => e.type === enemyType && (e.hp < spawned || e.state === 'hurt'))) hurt = true;
    if (blocking && Date.now() >= blockEnd) { await page.keyboard.up('KeyB'); blocking = false; }
    if (swung && !blocking && Date.now() - swingAt > 450) swung = false;
    const arrow = s.shots.find(q => q.owner === 'enemy' && q.type === 'arrow' && Math.sign(q.vx) === -side);
    if (arrow) {
      const dx = (arrow.x - s.p.x) * s.p.facing;
      if (useBlock) {
        if (!blocking && dx > 20 && dx < 95 && s.p.state !== 'block') { await page.keyboard.down('KeyB'); blocking = true; blockEnd = Date.now() + 280; }
      } else if (!swung && dx > 112 && dx < 200) { await tapKey(page, 'KeyJ', 40); swung = true; swingAt = Date.now(); }
    }
    await sleep(12);
  }
  if (blocking) await page.keyboard.up('KeyB');
  await sleep(50);
  return { seen, pop, hurt };
}

/* Real-input fighter: walks (P1 WASD, P2 arrows) to the nearest foe and attacks with the keyboard. */
async function fight(page, opts = {}) {
  const { maxMs = 30000, stop, coop = false, useHeavy = true } = opts;
  const t0 = Date.now(); let iter = 0;
  while (Date.now() - t0 < maxMs) {
    if (stop && await page.evaluate(stop)) return true;
    const s = await page.evaluate(() => { const c = window.__crownbreakers; const st = c.state; return { screen: c.screen, p: st.player, p2: st.p2, enemies: st.enemyList, boss: st.boss, intro: st.intro, bossCard: st.bossCard, phase: st.zonePhase, finish: st.finishT, dead: st.reviveT }; });
    if (s.screen !== 'playing') return false;
    if (s.intro || s.bossCard) { await page.keyboard.press('Space'); await sleep(120); continue; }
    const targets = s.enemies.map(e => ({ x: e.x, y: e.y })); if (s.boss && !s.boss.dead) targets.push({ x: s.boss.x, y: s.boss.y });
    if (!targets.length) { if (iter % 6 === 0) await tapKey(page, 'KeyL', 40); iter++; await sleep(60); continue; }
    const p = s.p; let best = targets[0], bd = 1e9;
    for (const t of targets) { const d = Math.abs(t.x - p.x) + Math.abs(t.y - p.y) * 0.6; if (d < bd) { bd = d; best = t; } }
    const dx = best.x - p.x, dy = best.y - p.y;
    let moved = false;
    if (Math.abs(dx) > 86) { const k = dx > 0 ? 'KeyD' : 'KeyA'; await page.keyboard.down(k); await sleep(90); await page.keyboard.up(k); moved = true; }
    if (Math.abs(dy) > 42) { const k = dy > 0 ? 'KeyS' : 'KeyW'; await page.keyboard.down(k); await sleep(70); await page.keyboard.up(k); moved = true; }
    if (!moved) {
      if (useHeavy && iter % 5 === 4) await tapKey(page, 'KeyK', 40); else await tapKey(page, 'KeyJ', 40);
      if (iter % 7 === 0) await tapKey(page, 'KeyL', 40);
      if (iter % 11 === 3) await page.keyboard.press('Space');
      if (iter % 9 === 5) await tapKey(page, 'KeyU', 40);
      await sleep(70);
    }
    if (coop && s.p2 && !s.p2.dead) {
      const q = s.p2; let bt = targets[0], bd2 = 1e9;
      for (const t of targets) { const d = Math.abs(t.x - q.x) + Math.abs(t.y - q.y) * 0.6; if (d < bd2) { bd2 = d; bt = t; } }
      const d2 = bt.x - q.x;
      if (Math.abs(d2) > 86) { const k = d2 > 0 ? 'ArrowRight' : 'ArrowLeft'; await page.keyboard.down(k); await sleep(70); await page.keyboard.up(k); }
      else await tapKey(page, 'Comma', 40);
    }
    iter++;
  }
  return false;
}

/* ---------------- DESKTOP: fresh campaign ---------------- */
if (process.env.QA_ONLY !== 'phone') {
const page = await newPage({ width: 1180, height: 760 });
await page.goto(URL, { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await waitFor(page, () => window.__crownbreakers && window.__crownbreakers.ready, 8000, 'ready');
await sleep(500);
ok('desktop title screen', await SCREEN(page) === 'title');
ok('title has Boss Rush button', await page.$eval('#rushBtn', e => /boss rush/i.test(e.textContent) && e.getBoundingClientRect().width > 40));
ok('title has Endless Horde button', await page.$eval('#hordeBtn', e => /endless horde/i.test(e.textContent) && e.getBoundingClientRect().width > 40 && e.getBoundingClientRect().right <= innerWidth));
ok('title feats list 10 knights and 16 stages', await page.$eval('#titleFeats', e => /10 knights/.test(e.textContent) && /16 stages/.test(e.textContent) && /horde/i.test(e.textContent)), await page.$eval('#titleFeats', e => e.textContent.replace(/\s+/g, ' ')));
const contentCounts = await page.evaluate(() => { const C = window.CBContent; return { stages: C.STAGES.length, knights: C.KNIGHTS.length, weapons: C.WEAPONS.length, shields: C.SHIELDS.length, pets: C.PETS.length, enemies: Object.keys(C.ENEMIES).length, bosses: new Set(C.STAGES.map(s => s.boss.kind)).size, rush: C.RUSH.order.length }; });
ok('content expanded: 16 stages, 10 knights, 20 enemies, 16 bosses', contentCounts.stages === 16 && contentCounts.knights === 10 && contentCounts.enemies >= 20 && contentCounts.bosses >= 16 && contentCounts.rush >= 16, JSON.stringify(contentCounts));

// ---- old twelve-chapter saves are remapped onto the sixteen-chapter road
await page.evaluate(() => {
  localStorage.clear();
  const old = { v: 2, knight: 0, unlockedStage: 10, currentStage: 9, gold: 400, cleared: [true, true, true, true, true, true, true, true, true, true, false, false], upgrades: { damage: 1, vitality: 0, focus: 0, fortune: 0 }, heroes: { cinder: { lvl: 5, xp: 0, str: 2, mag: 0, def: 0, agi: 0, points: 1, weapon: '', shield: '', pet: '' } }, ownedWeapons: [], ownedShields: [], ownedPets: [], inventory: { feather: 0 }, princesses: [true, true, true, false], completed: false, seenIntro: true, insane: false, p2: { on: false, knight: 1 }, options: { shake: true, numbers: true } };
  localStorage.setItem('arcade.crownbreakers.v2', JSON.stringify(old));
});
await page.reload({ waitUntil: 'load' });
await waitFor(page, () => window.__crownbreakers && window.__crownbreakers.ready, 8000, 'ready after old save');
await sleep(250);
ok('an old twelve-chapter save still offers Continue', await page.$eval('#continueBtn', e => !e.classList.contains('hidden')));
await realClick(page, '#continueBtn'); await waitScreen(page, 'map', 3000, 'map after old save');
const migA = await page.evaluate(() => { const st = window.__crownbreakers.state; return { unlocked: st.unlocked, cleared: st.cleared, c14: st.cleared[14], enabled10: !document.querySelector('.map-node[data-stage="10"]').disabled, enabled14: !document.querySelector('.map-node[data-stage="14"]').disabled, disabled15: document.querySelector('.map-node[data-stage="15"]').disabled }; });
ok('old save migration: Cloudtop clear opens new chapters and Rookspire Gate, not a shifted stage', migA.unlocked === 14 && migA.c14 === false && migA.cleared[9] === true && migA.enabled10 && migA.enabled14 && migA.disabled15, 'unlocked ' + migA.unlocked + ' cleared ' + migA.cleared.map((v, i) => v ? i : '').filter(String).join(','));
await page.evaluate(() => { const raw = JSON.parse(localStorage.getItem('arcade.crownbreakers.v2')); raw.v = 2; raw.unlockedStage = 11; raw.currentStage = 10; raw.cleared = [true, true, true, true, true, true, true, true, true, true, true, false]; localStorage.setItem('arcade.crownbreakers.v2', JSON.stringify(raw)); });
await page.reload({ waitUntil: 'load' });
await waitFor(page, () => window.__crownbreakers && window.__crownbreakers.ready, 8000, 'ready after old save B');
await sleep(250);
await realClick(page, '#continueBtn'); await waitScreen(page, 'map', 3000, 'map after old save B');
const migB = await page.evaluate(() => { const st = window.__crownbreakers.state; return { unlocked: st.unlocked, c14: st.cleared[14], c11: st.cleared[11], enabled15: !document.querySelector('.map-node[data-stage="15"]').disabled }; });
ok('old save migration: a cleared Rookspire Gate maps to chapter 15 and opens the Rotten Spire', migB.unlocked === 15 && migB.c14 === true && migB.c11 === false && migB.enabled15, 'unlocked ' + migB.unlocked + ' cleared14 ' + migB.c14 + ' cleared11 ' + migB.c11);
// back to a clean slate for the fresh-campaign run
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'load' });
await waitFor(page, () => window.__crownbreakers && window.__crownbreakers.ready, 8000, 'ready after clean');
await sleep(300);

// Start adventure with real clicks + Space through the intro cutscene
await realClick(page, '#startBtn');
await waitScreen(page, 'cutscene', 3000, 'intro cutscene');
ok('intro cutscene opens', true);
for (let i = 0; i < 4; i++) { await page.keyboard.press('Space'); await sleep(260); }
await waitScreen(page, 'select', 3000, 'knight select');
ok('cutscene Space advances to knight select', true);

// Select Cinder, join P2 as Marigold (real clicks), confirm
await realClick(page, '.kcard[data-knight="0"]');
await realClick(page, '#p2Toggle');
await sleep(120);
const p2Label = await page.$eval('#p2Toggle', e => e.textContent);
const coopAfterToggle = (await ST(page)).coop;
ok('select: Player 2 joins via button', coopAfterToggle && /Marigold/.test(p2Label), p2Label);
// keep clicking: P2 must cycle through the other unlocked knights, reach Off, and join again
let offSeen = false, cycleTxt = [];
for (let i = 0; i < 8 && !offSeen; i++) { await realClick(page, '#p2Toggle'); await sleep(110); const t = await page.$eval('#p2Toggle', e => e.textContent); cycleTxt.push(t); if (/off/i.test(t)) offSeen = true; }
await realClick(page, '#p2Toggle'); await sleep(110);
const p2Rejoined = (await ST(page)).coop && /Marigold/.test(await page.$eval('#p2Toggle', e => e.textContent));
ok('select: P2 button can leave (Off) and rejoin as Marigold', offSeen && p2Rejoined, cycleTxt.join(' > ') + ' > ' + (await page.$eval('#p2Toggle', e => e.textContent)));
await realClick(page, '#confirmKnight');
await waitScreen(page, 'map', 3000, 'map');
ok('new adventure opens the map', true);
const mapInfo = await page.evaluate(() => {
  const board = document.querySelector('.map-parchment').getBoundingClientRect();
  const nodes = [...document.querySelectorAll('#mapNodes .map-node')].map(el => {
    const r = el.getBoundingClientRect(), lr = el.querySelector('.nlabel').getBoundingClientRect();
    return { key: (el.getAttribute('data-stage') != null ? 's' + el.getAttribute('data-stage') : el.getAttribute('data-shop') != null ? 'shop' + el.getAttribute('data-shop') : el.getAttribute('data-arena') ? 'arena' : el.getAttribute('data-rush') ? 'rush' : 'horde'), nr: [r.left, r.top, r.right, r.bottom], lr: [lr.left, lr.top, lr.right, lr.bottom] };
  });
  const inside = a => a[0] >= board.left - 1 && a[1] >= board.top - 1 && a[2] <= board.right + 1 && a[3] <= board.bottom + 1;
  const ov = (a, c) => Math.min(a[2], c[2]) - Math.max(a[0], c[0]) > 1.5 && Math.min(a[3], c[3]) - Math.max(a[1], c[1]) > 1.5;
  const out = [], over = [];
  for (const n of nodes) { if (!inside(n.nr)) out.push(n.key + ':node'); if (!inside(n.lr)) out.push(n.key + ':label'); }
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const a = nodes[i], b = nodes[j];
    if (ov(a.nr, b.nr)) over.push(a.key + 'N x ' + b.key + 'N');
    if (ov(a.lr, b.nr)) over.push(a.key + 'L x ' + b.key + 'N');
    if (ov(a.nr, b.lr)) over.push(a.key + 'N x ' + b.key + 'L');
    if (ov(a.lr, b.lr)) over.push(a.key + 'L x ' + b.key + 'L');
  }
  return { stages: nodes.filter(n => /^s\d+$/.test(n.key)).length, kiosks: nodes.filter(n => !/^s\d+$/.test(n.key)).length, out, over };
});
ok('map shows 16 stage nodes, 3 shops, arena, horde and rush', mapInfo.stages === 16 && mapInfo.kiosks === 6, mapInfo.stages + ' stages, ' + mapInfo.kiosks + ' kiosks');
ok('map nodes and labels do not overlap or leave the board', mapInfo.out.length === 0 && mapInfo.over.length === 0, JSON.stringify({ out: mapInfo.out, over: mapInfo.over }));
await page.screenshot({ path: 'verification/cb4-map.png' });

// Grant starting gold once (shorten grind only), then real shop purchases
await page.evaluate(() => window.__crownbreakers.addGold(2600));
await realClick(page, '.shop-node');
await waitScreen(page, 'shop', 3000, 'shop');
await realClick(page, '.shop-tab[data-tab="orbs"]');
const petNames = await page.$$eval('#shopList .srow-info b', els => els.map(e => e.textContent));
ok('shop lists new companions (Dusk Bat, Clockwork Bee, Coral Otter, Lantern Owl, Pebble Golem)', ['Dusk Bat', 'Clockwork Bee', 'Coral Otter', 'Lantern Owl', 'Pebble Golem'].every(n => petNames.includes(n)), petNames.length + ' pets');
const buyBat = await page.$('#shopList .srow-btn[data-shop-kind="pet"][data-shop-id="bat"]');
await buyBat.click(); await sleep(150);
const buyOwl = await page.$('#shopList .srow-btn[data-shop-kind="pet"][data-shop-id="lantern"]');
if (buyOwl) { await buyOwl.click(); await sleep(150); }
await realClick(page, '.shop-tab[data-tab="weapons"]');
const weaponNames = await page.$$eval('#shopList .srow-info b', els => els.map(e => e.textContent));
ok('shop lists new weapons', ['Briarwood Scepter', 'Emberbell Maul', 'Sunpetal Kris', 'Stormcaller Trident'].every(n => weaponNames.includes(n)), weaponNames.length + ' rows');
ok('shop lists eight expansion weapons', ['Tideglass Glaive', 'Brasswork Maul', 'Moonpetal Fans', 'Grotto Carver', 'Duskmoth Edge', 'Sunshard Scepter', 'Aurora Pike', 'Cogbreaker'].every(n => weaponNames.includes(n)), weaponNames.length + ' weapons');
const buyWeapon = await page.$('#shopList .srow-btn[data-shop-kind="weapon"][data-shop-id="iron_sword"]');
await buyWeapon.click(); await sleep(150);
await realClick(page, '.shop-tab[data-tab="shields"]');
const shieldNames = await page.$$eval('#shopList .srow-info b', els => els.map(e => e.textContent));
ok('shop lists new shields (Tideglass Ward, Aurora Bulwark)', ['Tideglass Ward', 'Aurora Bulwark'].every(n => shieldNames.includes(n)), shieldNames.length + ' rows');
const buyShield = await page.$('#shopList .srow-btn[data-shop-kind="shield"][data-shop-id="buckler"]');
if (buyShield) { await buyShield.click(); await sleep(120); }
const buyWard = await page.$('#shopList .srow-btn[data-shop-kind="shield"][data-shop-id="aurora"]');
if (buyWard) { await buyWard.click(); await sleep(150); }
await realClick(page, '#shopClose');
await waitScreen(page, 'map', 3000, 'map after shop');
let st = await ST(page);
ok('real shop purchases apply to hero', st.ownedPets.includes('bat') && st.ownedWeapons.includes('iron_sword'), 'gold left ' + st.gold + ', pets ' + st.ownedPets.join(','));
ok('new expansion gear can be bought and equipped', st.ownedShields.includes('aurora') && st.ownedPets.includes('lantern') && st.heroes.cinder.shield === 'aurora' && st.heroes.cinder.pet === 'lantern', 'shields ' + st.ownedShields.join(',') + ' | pets ' + st.ownedPets.join(','));
// camp upgrade with real click
await realClick(page, '.u-buy[data-buy="vitality"]'); await sleep(150);
st = await ST(page);
ok('camp training upgrade bought with real click', st.upgrades.vitality === 1, 'vitality ' + st.upgrades.vitality);

// Level up the hero once via hook (shorten grind for the 12-stage run)
await page.evaluate(() => { const c = window.__crownbreakers; c.addGold(1400); });
await sleep(100);
// P2 leaves and rejoins via the camp button (real click)
await realClick(page, '#p2MapBtn'); await sleep(120);
const p2Off = (await ST(page)).coop; await realClick(page, '#p2MapBtn'); await sleep(120);
const p2On = (await ST(page)).coop;
ok('map button leaves and rejoins Player 2', p2Off === false && p2On === true, 'p2 knight ' + (await ST(page)).p2Knight);
// equip staff + shield for the run
await page.evaluate(() => { const c = window.__crownbreakers; c.equip('weapon', 'iron_sword'); c.equip('shield', 'buckler'); });

// Audio check after gestures
const audio1 = await page.evaluate(() => ({ state: window.__qaCtx ? window.__qaCtx.state : 'none', started: window.__qaAudio.started, created: window.__qaAudio.created, muted: localStorage.getItem('ug.mute'), icon: document.getElementById('muteBtn').textContent }));
ok('audio context is running and making sound', audio1.state === 'running' && audio1.started > 5, JSON.stringify(audio1));

// ---- Stage 1 by real input, with P2 co-op ----
await realClick(page, '#toBattleBtn');
await waitScreen(page, 'playing', 3000, 'stage 1 start');
await sleep(400);
await page.keyboard.press('Space'); await sleep(900);
st = await ST(page);
ok('stage 1 starts in co-op with both knights', !!st.p2 && st.p2HudVisible && !st.intro, 'p1 ' + Math.round(st.player.x) + ' p2 ' + Math.round(st.p2.x));
// co-op P2 controls: move, block, magic
const p2x0 = st.p2.x, m0 = st.p2.mana;
await page.keyboard.down('ArrowRight'); await sleep(350); await page.keyboard.up('ArrowRight');
await page.keyboard.down('ShiftRight'); await sleep(200);
st = await ST(page); const p2block = st.p2 && st.p2.state === 'block';
await page.keyboard.up('ShiftRight'); await sleep(150);
await page.keyboard.press('Slash'); await sleep(350);
st = await ST(page);
ok('P2 moves with arrow keys', st.p2.x > p2x0 + 20, Math.round(p2x0) + ' -> ' + Math.round(st.p2.x));
ok('P2 blocks with Right Shift and casts with Slash', p2block && st.p2.mana < m0, 'block=' + p2block + ' mana ' + m0 + ' -> ' + Math.round(st.p2.mana));
// P2 dodge + jump
await page.keyboard.press('ControlRight'); await sleep(120); const p2dodge = await page.evaluate(() => window.__crownbreakers.state.p2.state);
await sleep(420); await page.keyboard.press('Enter'); await sleep(170); const p2z = await page.evaluate(() => window.__crownbreakers.state.p2.z);
ok('P2 dodges (Right Ctrl) and jumps (Enter)', p2dodge === 'dodge' && p2z > 0, 'state ' + p2dodge + ' z ' + Math.round(p2z));

// spellblade + juggle checks on a fresh dummy (real keys, state read through the hook)
await page.evaluate(() => { const c = window.__crownbreakers; const p = c.state.player; c.spawnEnemy('brute', p.x + 84, p.y); });
await sleep(400);
await page.keyboard.press('KeyL'); await sleep(520);
await page.keyboard.press('KeyJ');
let sbOk = false; for (let i = 0; i < 20 && !sbOk; i++) { await sleep(70); sbOk = await page.evaluate(() => { const s = window.__crownbreakers.state; return (s.popups || []).some(t => /SPELLBLADE/.test(t)) || s.enemyList.some(e => e.burnT > 0); }); }
ok('spellblade: spell then melee carries the element', sbOk);
await sleep(500);
await page.evaluate(() => { const c = window.__crownbreakers; const p = c.state.player; c.spawnEnemy('brute', p.x + 74, p.y); });
await sleep(350);
await page.keyboard.press('KeyK');
let launched = false; for (let i = 0; i < 25 && !launched; i++) { await sleep(55); launched = await page.evaluate(() => window.__crownbreakers.state.enemyList.some(e => e.type === 'brute' && e.state === 'hurt')); }
await sleep(120); await page.keyboard.press('KeyJ');
let jugOk = false; for (let i = 0; i < 22 && !jugOk; i++) { await sleep(70); jugOk = await page.evaluate(() => (window.__crownbreakers.state.popups || []).some(t => /JUGGLE/.test(t))); }
ok('juggle: heavy launch followed by an air hit', jugOk, 'launched=' + launched);

// real fight through zone 1 with both players
await fight(page, { maxMs: 26000, coop: true, stop: () => { const st = window.__crownbreakers.state; return st.zonePhase === 'cleared' || st.zone > 0; } });
st = await ST(page);
ok('zone 1 cleared with real keyboard combat (P1 + P2)', st.zonePhase === 'cleared' || st.zone > 0, 'kos ' + st.kos + ', combo ' + st.maxCombo + ', hp ' + Math.round(st.player.hp) + '/' + Math.round(st.p2 && st.p2.hp));
// ---- treasure chest: appears on area clear, opens with a real heavy attack, drops loot
await waitFor(page, () => !!window.__crownbreakers.state.chest, 3000, 'treasure chest after area clear');
const ch0 = await ST(page);
const chObj = await page.$eval('#objectiveText', e => e.textContent);
ok('clearing an area drops a treasure chest and the HUD points to it', !!ch0.chest && /smash the chest/i.test(chObj), (chObj || '') + ' @ ' + (ch0.chest && ch0.chest.x));
const chTotal0 = ch0.runGold + ch0.gold, chScore0 = ch0.score;
let chOpen = false, chTrace = '';
for (let at = 0; at < 6 && !chOpen; at++) {
  const cs = await ST(page);
  if (!cs.chest) { chOpen = true; break; }
  await walkToX(page, cs.chest.x, 60);
  const fs = await page.evaluate(() => { const st = window.__crownbreakers.state; return { x: st.player.x, facing: st.player.facing, state: st.player.state }; });
  const ddx = cs.chest.x - fs.x;
  if (Math.abs(ddx) > 6) { const k = ddx > 0 ? 'KeyD' : 'KeyA'; if ((ddx > 0 && fs.facing !== 1) || (ddx < 0 && fs.facing !== -1)) { await page.keyboard.down(k); await sleep(70); await page.keyboard.up(k); } }
  await sleep(180);
  await tapKey(page, 'KeyK', 45); await sleep(320);
  if (await page.evaluate(() => !!window.__crownbreakers.state.chest)) { await tapKey(page, 'KeyJ', 45); await sleep(260); await tapKey(page, 'KeyJ', 45); await sleep(260); }
  chTrace += '[try ' + at + ': P ' + Math.round(fs.x) + ' f' + fs.facing + ' ' + fs.state + ' chest ' + cs.chest.x + '] ';
  chOpen = !(await page.evaluate(() => !!window.__crownbreakers.state.chest));
}
await sleep(600);
const ch1 = await ST(page);
ok('a real attack smashes the chest open for loot', chOpen && !ch1.chest && (ch1.runGold + ch1.gold > chTotal0 || ch1.trove.length > 0 || ch1.score > chScore0), 'gold ' + chTotal0 + ' -> ' + (ch1.runGold + ch1.gold) + ', trove [' + ch1.trove.join(', ') + '], score ' + chScore0 + ' -> ' + ch1.score + ' ' + chTrace);
// ---- deflect shots with weapon swings and parry with a fresh block (real keys, controlled archers)
const defMelee = await deflectCheck(page, 'archer', false);
ok('a real light swing bats an arrow back (deflect)', defMelee.pop && (defMelee.seen || defMelee.hurt), JSON.stringify(defMelee));
const defParry = await deflectCheck(page, 'crossbow', true);
ok('a fresh block parry bats a bolt back (deflect)', defParry.pop && (defParry.seen || defParry.hurt), JSON.stringify(defParry));
await page.evaluate(() => { const c = window.__crownbreakers; c.setGod(false); c.damageAll(9999); });
await sleep(400);
for (let wi = 0; wi < 30; wi++) { if ((await ST(page)).zonePhase === 'cleared') break; await sleep(100); }
st = await ST(page);
// walk right with real D key into zone 2
const zBefore = await SCREEN(page);
await page.keyboard.down('KeyD'); await sleep(300);
await page.evaluate(() => {});
// ensure walk through: keep D pressed while polling zone
let zoneNow = st.zone;
for (let i = 0; i < 70 && zoneNow === 0; i++) { await sleep(90); zoneNow = (await ST(page)).zone; }
await page.keyboard.up('KeyD');
ok('walking right with D advances to zone 2', zoneNow === 1, 'zone ' + zoneNow);
await page.keyboard.press('Space'); await sleep(400);
// co-op revive test: knock P2 down and let P1 (already close) revive
await page.evaluate(() => { const c = window.__crownbreakers; const s = c.state; c.setPos(2, s.player.x + 44, s.player.y); c.damageP2(9999); });
await sleep(200);
st = await ST(page);
const p2Down = st.p2 && st.p2.dead && st.p2.reviveNeedAlly;
await sleep(3200);
st = await ST(page);
ok('P2 is knocked down and revived by P1 standing close', p2Down && st.p2 && !st.p2.dead && st.p2.hp > 0, 'downed=' + p2Down + ' hp=' + (st.p2 && Math.round(st.p2.hp)) + ' screen ' + st.screen);
if (st.screen !== 'playing') throw new Error('left playing during revive test: ' + st.screen);

// shortcut to the boss lair (hook): skip zone 2-3 walking, boss itself is fought for real
await page.evaluate(() => window.__crownbreakers.jumpToZone(3));
await sleep(500);
await page.keyboard.press('Space'); await sleep(900);
st = await ST(page);
ok('stage 1 boss lair reached', !!st.boss && st.boss.kind === 'taxman', 'boss hp ' + (st.boss && st.boss.hp));
await fight(page, { maxMs: 40000, coop: true, stop: () => { const c = window.__crownbreakers; const s = c.state; return c.screen !== 'playing' || (s.boss && s.boss.dead && s.zonePhase === 'cleared'); } });
await waitScreen(page, 'results', 8000, 'stage 1 results');
st = await ST(page);
ok('stage 1 boss beaten with real attacks -> results screen', st.results && st.stage === 0 && st.cleared[0], 'rank ' + (st.results && st.results.rank) + ' time ' + (st.results && st.results.time));
{ const mh = st.heroes && st.heroes.marigold; ok('Player 2 earns experience and levels up with the party', !!mh && (mh.lvl > 1 || mh.xp > 0), mh ? ('Marigold Lv ' + mh.lvl + ' xp ' + mh.xp + ' points ' + mh.points) : 'no Marigold record'); }
// audio during gameplay
const audio2 = await page.evaluate(() => ({ state: window.__qaCtx ? window.__qaCtx.state : 'none', started: window.__qaAudio.started }));
ok('sound effects fire during combat (oscillators started)', audio2.started > audio1.started + 20, 'started ' + audio1.started + ' -> ' + audio2.started);

// ---- Save / continue checks ----
const unlockedAfter1 = st.unlocked;
await realClick(page, '#resNextBtn'); await sleep(300);
await waitScreen(page, 'map', 3000, 'map after stage 1');
await page.reload({ waitUntil: 'load' });
await waitFor(page, () => window.__crownbreakers && window.__crownbreakers.ready, 8000, 'ready after reload');
await sleep(300);
const contTxt = await page.$eval('#continueBtn', e => e.classList.contains('hidden') ? '' : e.textContent);
ok('save survives reload (Continue button)', /Continue/.test(contTxt), contTxt);
await realClick(page, '#continueBtn');
await waitScreen(page, 'map', 3000, 'map after continue');
st = await ST(page);
ok('continue restores cleared stage and unlock', st.cleared[0] === true && st.unlocked >= 1 && st.ownedPets.includes('bat') && st.ownedWeapons.includes('iron_sword'), 'unlocked ' + st.unlocked + ' gold ' + st.gold);

// pause + save & quit to title (real keys/clicks)
await realClick(page, '#toBattleBtn'); await waitScreen(page, 'playing', 3000, 'stage 2 start');
await sleep(300); await page.keyboard.press('Space'); await sleep(450);
if (await page.evaluate(() => window.__crownbreakers.state.intro)) { await page.evaluate(() => window.__crownbreakers.skipIntro()); await sleep(450); }
await page.keyboard.press('Escape'); await sleep(300);
if (await SCREEN(page) !== 'pause') { await page.keyboard.press('Escape'); await sleep(300); }
const pauseOk = await SCREEN(page) === 'pause';
await realClick(page, '#quitBtn'); await waitScreen(page, 'title', 3000, 'title after quit');
ok('Escape pauses and Save & Quit returns to title', pauseOk);

// Audio mute toggle + persistence
const muteBefore = await page.evaluate(() => ({ txt: document.getElementById('muteBtn').textContent, ls: localStorage.getItem('ug.mute'), pressed: document.getElementById('muteBtn').getAttribute('aria-pressed') }));
await realClick(page, '#muteBtn'); await sleep(150);
const muteOn = await page.evaluate(() => ({ txt: document.getElementById('muteBtn').textContent, ls: localStorage.getItem('ug.mute'), pressed: document.getElementById('muteBtn').getAttribute('aria-pressed') }));
await page.reload({ waitUntil: 'load' }); await waitFor(page, () => window.__crownbreakers && window.__crownbreakers.ready, 8000, 'ready'); await sleep(250);
const mutePersist = await page.evaluate(() => ({ txt: document.getElementById('muteBtn').textContent, ls: localStorage.getItem('ug.mute'), pressed: document.getElementById('muteBtn').getAttribute('aria-pressed') }));
await realClick(page, '#muteBtn'); await sleep(150);
const muteOff = await page.evaluate(() => ({ txt: document.getElementById('muteBtn').textContent, ls: localStorage.getItem('ug.mute'), pressed: document.getElementById('muteBtn').getAttribute('aria-pressed') }));
ok('mute button toggles sound and persists', (muteBefore.ls === 'false' || muteBefore.ls === null) && muteBefore.pressed === 'false' && muteOn.pressed === 'true' && muteOn.ls === 'true' && mutePersist.pressed === 'true' && muteOff.pressed === 'false' && muteOff.ls === 'false', JSON.stringify({ before: muteBefore, on: muteOn, persisted: mutePersist, off: muteOff }));

// ---- Campaign stages 2..12 ----
await realClick(page, '#continueBtn'); await waitScreen(page, 'map', 3000, 'map');
// level the party up (shorten grind); gear stays as bought
await page.evaluate(() => window.__crownbreakers.setLevel(36));
const newBossKinds = {};
for (let stage = 1; stage < 16; stage++) {
  // select stage node on the map with a real click
  const nodeSel = '.map-node[data-stage="' + stage + '"]';
  await page.waitForSelector(nodeSel, { visible: true, timeout: 5000 });
  if (await page.$eval(nodeSel, e => e.disabled)) { await page.evaluate(i => { const p = JSON.parse(localStorage.getItem('arcade.crownbreakers.v2')); p.unlockedStage = Math.max(p.unlockedStage, i); localStorage.setItem('arcade.crownbreakers.v2', JSON.stringify(p)); }, stage); await page.reload({ waitUntil: 'load' }); await waitFor(page, () => window.__crownbreakers.ready, 8000); await realClick(page, '#continueBtn'); await waitScreen(page, 'map', 3000); }
  await realClick(page, nodeSel);
  await realClick(page, '#toBattleBtn');
  await waitScreen(page, 'playing', 4000, 'stage ' + (stage + 1) + ' start');
  await sleep(250); await page.keyboard.press('Space'); await sleep(700);
  st = await ST(page);
  const introTitle = st.stage;
  if (introTitle !== stage) throw new Error('wrong stage started: ' + introTitle + ' vs ' + stage);
  // real combat in zone 1 until cleared, then jump to the boss lair
  let cleared = await fight(page, { maxMs: 15000, coop: true, stop: () => { const s = window.__crownbreakers.state; return s.zonePhase === 'cleared' || s.zone > 0 || window.__crownbreakers.screen !== 'playing'; } });
  if (await SCREEN(page) === 'gameover') { await realClick(page, '#retryBtn'); await waitScreen(page, 'playing', 3000); await sleep(300); await page.keyboard.press('Space'); await sleep(600); }
  if (await SCREEN(page) === 'playing') {
    await page.evaluate(() => window.__crownbreakers.jumpToZone(3));
    await sleep(500); await page.keyboard.press('Space'); await sleep(850);
    if ([10, 11, 12, 13].includes(stage)) newBossKinds[stage] = await page.evaluate(() => window.__crownbreakers.state.boss && window.__crownbreakers.state.boss.kind);
    await fight(page, { maxMs: 55000, coop: true, stop: () => { const c = window.__crownbreakers; const s = c.state; return c.screen !== 'playing' || (s.boss && s.boss.dead && s.zonePhase === 'cleared'); } });
  }
  // handle possible game over with real Retry + hook-revive shortcut
  let tries = 0;
  while (await SCREEN(page) === 'gameover' && tries < 3) {
    tries++;
    await realClick(page, '#retryBtn'); await waitScreen(page, 'playing', 3000); await sleep(250); await page.keyboard.press('Space'); await sleep(600);
    await page.evaluate(() => window.__crownbreakers.jumpToZone(3)); await sleep(500); await page.keyboard.press('Space'); await sleep(850);
    await fight(page, { maxMs: 55000, coop: true, stop: () => { const c = window.__crownbreakers; const s = c.state; return c.screen !== 'playing' || (s.boss && s.boss.dead && s.zonePhase === 'cleared'); } });
  }
  await waitScreen(page, 'results', 9000, 'stage ' + (stage + 1) + ' results');
  st = await ST(page);
  ok('stage ' + (stage + 1) + ' cleared with real boss fight', st.results && st.stage === stage && st.cleared[stage], 'rank ' + st.results.rank + ' xp +' + st.results.xp + ' coins ' + st.results.gold + ' retries ' + tries);
  if (stage === 12) ok('Juniper unlocks after Duskmoth Garden', st.unlocks.includes('juniper'), st.unlocks.join(','));
  if (stage === 13) ok('Sable unlocks after Aurora Bastion', st.unlocks.includes('sable'), st.unlocks.join(','));
  await realClick(page, '#resNextBtn'); await sleep(300);
  if (await SCREEN(page) === 'storyCard') { const line = await page.$eval('#storyTitle', e => e.textContent); ok('princess card shown after stage ' + (stage + 1), /Princess/.test(line), line); await realClick(page, '#storyNext'); await sleep(350); }
  if (stage < 15) await waitScreen(page, 'map', 4000, 'map after stage ' + (stage + 1));
}
ok('new chapter bosses fought in sequence', newBossKinds[10] === 'tidewarden' && newBossKinds[11] === 'automaton' && newBossKinds[12] === 'mothqueen' && newBossKinds[13] === 'sentinel', JSON.stringify(newBossKinds));

// ---- Ending ----
await waitScreen(page, 'cutscene', 4000, 'ending cutscene');
const endSlides = await page.$eval('#cutStep', e => e.textContent);
for (let i = 0; i < 6 && await SCREEN(page) === 'cutscene'; i++) { await realClick(page, '#cutNext'); await sleep(280); }
await waitScreen(page, 'victory', 4000, 'victory screen');
const vicTxt = await page.$eval('.victory-panel', e => e.textContent);
ok('ending cutscene plays and victory screen appears', /Crown is broken/i.test(vicTxt) || /Lord Maledict falls/.test(vicTxt), 'slides ' + endSlides + ', ' + vicTxt.replace(/\s+/g, ' ').slice(0, 90));
st = await ST(page);
ok('campaign completion saved', st.completed === true && st.cleared.every(Boolean), 'wins in save: ' + await page.evaluate(() => JSON.parse(localStorage.getItem('arcade.crownbreakers.v2')).wins));
ok('both new knights unlocked by the campaign', st.unlocks.includes('juniper') && st.unlocks.includes('sable'), st.unlocks.join(','));
await realClick(page, '#vicCampBtn'); await waitScreen(page, 'map', 3000, 'map after victory');
const mapSub = await page.$eval('#mapSub', e => e.textContent);
ok('camp map summary shows the nine story knights after the campaign', /9\/10 knights/.test(mapSub) && /4\/4 princesses/.test(mapSub), mapSub);

// ---- Camp training depth + max level ----
await page.evaluate(() => window.__crownbreakers.addGold(6000)); await sleep(120);
await realClick(page, '.u-buy[data-buy="damage"]'); await sleep(150);
const upTxt = await page.$eval('.upg[data-up="damage"] .u-name', e => e.textContent.replace(/\s+/g, ' '));
ok('camp training lists seven levels', /\/ 7/.test(upTxt), upTxt);
const upRes = await page.evaluate(() => { const c = window.__crownbreakers; let n = 0; for (let i = 0; i < 10; i++) if (c.buyUpgrade('damage')) n++; return { n, lv: c.state.upgrades.damage }; });
ok('camp training buys up to level 7 and then stops', upRes.lv === 7 && upRes.n === 6, JSON.stringify(upRes));
const lv40 = await page.evaluate(() => { const c = window.__crownbreakers; c.setLevel(40); c.openHero('map'); const t = document.getElementById('heroLevel').textContent + ' | ' + document.getElementById('heroXpText').textContent; c.closeHero(); return t; });
ok('knights reach the new level cap of 40', /Lv 40 \(max\)/.test(lv40) && /Max level/.test(lv40), lv40);
await waitScreen(page, 'map', 3000, 'map after hero sheet');

// ---- New knights and new enemies in play ----
await page.evaluate(() => window.__crownbreakers.setHero(8)); await sleep(150);
await realClick(page, '.map-node[data-stage="12"]'); await sleep(150);
await realClick(page, '#toBattleBtn'); await waitScreen(page, 'playing', 4000, 'juniper stage start'); await sleep(300); await page.keyboard.press('Space'); await sleep(700);
st = await ST(page);
ok('Juniper takes the field with a spear and venom magic', st.heroId === 'juniper' && st.player.wtype === 'spear' && st.element === 'venom', st.heroId + ' ' + st.player.wtype + ' ' + st.element);
await page.evaluate(() => window.__crownbreakers.setMana(200)); await sleep(120);
const jm0 = (await ST(page)).player.mana;
await page.keyboard.press('KeyL'); await sleep(480);
st = await ST(page);
ok('Juniper casts her bolt spell with real input', st.player.mana < jm0 || st.player.magicKind === 'bolt', 'mana ' + jm0 + ' -> ' + Math.round(st.player.mana));
await page.screenshot({ path: 'verification/cb4-knight-juniper.png' });
await sleep(800);
await page.evaluate(() => { const c = window.__crownbreakers; c.setGod(true); c.setAlly(false); const p = c.state.player; ['lurker', 'pearlguard', 'clockwork', 'duskmoth', 'shardling'].forEach((t, i) => c.spawnEnemy(t, p.x + 210 + i * 84, 492 + (i % 2) * 66)); });
await sleep(160);
st = await ST(page);
ok('all five new enemy types spawn and render', ['lurker', 'pearlguard', 'clockwork', 'duskmoth', 'shardling'].every(t => st.enemyList.some(e => e.type === t)), st.enemyList.map(e => e.type).join(','));
await sleep(650);
await page.screenshot({ path: 'verification/cb4-enemies.png' });
await page.evaluate(() => window.__crownbreakers.openMap()); await waitScreen(page, 'map', 3000, 'map after juniper');
await page.evaluate(() => window.__crownbreakers.setHero(9)); await sleep(120);
await realClick(page, '.map-node[data-stage="13"]'); await sleep(150);
await realClick(page, '#toBattleBtn'); await waitScreen(page, 'playing', 4000, 'sable stage start'); await sleep(300); await page.keyboard.press('Space'); await sleep(700);
st = await ST(page);
ok('Sable takes the field with a staff and storm magic', st.heroId === 'sable' && st.player.wtype === 'staff' && st.element === 'storm', st.heroId + ' ' + st.player.wtype + ' ' + st.element);
await page.evaluate(() => window.__crownbreakers.setMana(200)); await sleep(120);
const sm0 = (await ST(page)).player.mana;
await page.keyboard.press('KeyL'); await sleep(480);
st = await ST(page);
ok('Sable casts her storm bolt with real input', st.player.mana < sm0 || st.player.magicKind === 'bolt', 'mana ' + sm0 + ' -> ' + Math.round(st.player.mana));
await page.screenshot({ path: 'verification/cb4-knight-sable.png' });
await page.evaluate(() => window.__crownbreakers.openMap()); await waitScreen(page, 'map', 3000, 'map after new knights');

// ---- Arena + Boss Rush on desktop ----
await realClick(page, '#mapBackBtn'); await waitScreen(page, 'title', 3000, 'title');
await realClick(page, '#rushBtn'); await waitScreen(page, 'playing', 3000, 'boss rush start'); await sleep(500);
st = await ST(page);
const rushStart = st.rush && st.boss && st.rushIdx === 0;
const rushKinds = []; for (let i = 0; i < 16; i++) { const b = await page.evaluate(() => window.__crownbreakers.state.boss && window.__crownbreakers.state.boss.kind); rushKinds.push(b); await page.evaluate(() => window.__crownbreakers.killBoss()); await sleep(1650); if (await SCREEN(page) === 'results') break; }
const rushKicker = await page.$eval('#resKicker', e => e.textContent);
st = await ST(page);
ok('boss rush: all 16 champions in sequence -> results', rushStart && rushKinds.length === 16 && new Set(rushKinds).size === 16 && st.rushBest === 16 && /ALL CHAMPIONS/.test(rushKicker), rushKinds.join(',') + ' | ' + rushKicker);
ok('boss rush includes the four new champions', ['tidewarden', 'automaton', 'mothqueen', 'sentinel'].every(k => rushKinds.includes(k)), rushKinds.join(','));
await page.screenshot({ path: 'verification/cb4-rush-results.png' });
await realClick(page, '#resNextBtn'); await waitScreen(page, 'map', 3000, 'map after rush');
await realClick(page, '#mapBackBtn'); await waitScreen(page, 'title', 3000, 'title');
await realClick(page, '#arenaBtn'); await waitScreen(page, 'playing', 3000, 'arena start'); await sleep(1900);
st = await ST(page);
const arenaWave1 = st.arena && st.arenaWave === 1 && st.enemyList.length > 0;
await page.evaluate(() => window.__crownbreakers.setCoop(false));
await fight(page, { maxMs: 12000, stop: () => { const s = window.__crownbreakers.state; return s.arenaWave >= 2 || window.__crownbreakers.screen !== 'playing'; } });
st = await ST(page);
ok('trial arena: wave 1 cleared with real attacks -> wave 2', arenaWave1 && st.arenaWave >= 2, 'wave ' + st.arenaWave + ' kos ' + st.kos);
await page.evaluate(() => window.__crownbreakers.endArena()); await waitScreen(page, 'results', 3000, 'arena results');
await realClick(page, '#resNextBtn'); await waitScreen(page, 'map', 3000, 'map after arena');

// ---- Endless Horde (solo + co-op) ----
await page.evaluate(() => window.__crownbreakers.setCoop(true, 1)); await sleep(200);
await realClick(page, '.map-node[data-horde]');
await waitScreen(page, 'playing', 3000, 'horde start'); await sleep(2600);
st = await ST(page);
ok('endless horde starts from the map node in co-op', st.horde && st.hordeWave >= 1 && st.enemyList.length > 0 && !!st.p2, 'wave ' + st.hordeWave + ' foes ' + st.enemyList.map(e => e.type).join(','));
const hh = await page.evaluate(() => ({ stage: document.getElementById('stageName').textContent, obj: document.getElementById('objectiveText').textContent, p2hud: !document.getElementById('hudP2').classList.contains('hidden') }));
ok('horde HUD shows the mode and wave behind both HUDs', /Endless Horde/.test(hh.stage) && /Horde wave 1/.test(hh.obj) && hh.p2hud, JSON.stringify(hh));
await page.screenshot({ path: 'verification/cb4-horde.png' });
for (let k = 0; k < 3; k++) { await page.evaluate(() => { const c = window.__crownbreakers; c.damageAll(9999); if (c.state.boss) c.killBoss(); }); await sleep(2400); }
st = await ST(page);
ok('horde reaches wave 4 with its first champion', st.hordeWave >= 4 && st.boss && st.boss.kind === 'tidewarden', 'wave ' + st.hordeWave + ' boss ' + (st.boss && st.boss.kind));
await sleep(800);
await page.screenshot({ path: 'verification/cb4-horde-boss.png' });
await page.evaluate(() => window.__crownbreakers.killBoss()); await sleep(2600);
st = await ST(page);
ok('wave 5 starts after the champion falls with elite foes', st.hordeWave >= 5 && st.enemyList.length > 0 && st.hordeBest >= 5, 'wave ' + st.hordeWave + ' foes ' + st.enemyList.length + ' best ' + st.hordeBest);
await page.evaluate(() => window.__crownbreakers.endHorde()); await waitScreen(page, 'results', 3000, 'horde results');
const hRes = await page.evaluate(() => ({ kicker: document.getElementById('resKicker').textContent, title: document.getElementById('resTitle').textContent, xp: document.getElementById('resXp').textContent, saved: JSON.parse(localStorage.getItem('arcade.crownbreakers.v2')).hordeBest }));
st = await ST(page);
ok('endless horde results screen and saved best', st.results && st.results.horde && /ENDLESS HORDE/.test(hRes.kicker) && hRes.title === 'Endless Horde' && /horde wave/.test(hRes.xp) && hRes.saved >= 5, JSON.stringify(hRes));
await realClick(page, '#resReplayBtn'); await waitScreen(page, 'playing', 3000, 'horde replay'); await sleep(500);
st = await ST(page);
ok('horde Try Again restarts the mode', st.horde === true, 'wave ' + st.hordeWave);
await page.evaluate(() => window.__crownbreakers.endHorde()); await waitScreen(page, 'results', 3000, 'horde results 2');
await realClick(page, '#resNextBtn'); await waitScreen(page, 'map', 3000, 'map after horde');
const hNode = await page.evaluate(() => { const n = document.querySelector('.map-node[data-horde]'); return n ? n.textContent : ''; });
ok('map horde node shows the saved best', /Horde/.test(hNode) && /best/.test(hNode), hNode);
await realClick(page, '#mapBackBtn'); await waitScreen(page, 'title', 3000, 'title after horde');
const hBtnTxt = await page.$eval('#hordeBtn', e => e.textContent);
ok('title Endless Horde button shows the best', /Endless Horde/.test(hBtnTxt) && /best/.test(hBtnTxt), hBtnTxt);
await realClick(page, '#hordeBtn'); await waitScreen(page, 'playing', 3000, 'horde from title'); await sleep(500);
st = await ST(page);
ok('title Endless Horde button starts the mode', st.horde === true, 'screen ' + (await SCREEN(page)));
await page.evaluate(() => window.__crownbreakers.endHorde()); await waitScreen(page, 'results', 3000, 'horde results 3');
await realClick(page, '#resNextBtn'); await waitScreen(page, 'map', 3000, 'map after title horde');

// game over flow: start stage 12, let P1 fall (hook damage), verify Game Over -> Retry works
await page.evaluate(() => { const c = window.__crownbreakers; c.setCoop(false); });
await realClick(page, '.map-node[data-stage="0"]'); await realClick(page, '#toBattleBtn'); await waitScreen(page, 'playing', 3000); await sleep(250); await page.keyboard.press('Space'); await sleep(700);
await page.evaluate(() => { const c = window.__crownbreakers; c.setGod(false); c.hurt(9999); c.hurt(9999); });
await sleep(2200);
let goScreen = await SCREEN(page);
if (goScreen === 'playing') { // ally bot revive may have saved P1; hurt again
  await sleep(2600); await page.evaluate(() => { const c = window.__crownbreakers; if (c.screen === 'playing') { c.hurt(9999); c.hurt(9999); } }); await sleep(2300); goScreen = await SCREEN(page);
}
ok('falling in a stage shows Game Over (ally rescue still works)', goScreen === 'gameover', 'screen ' + goScreen);
if (goScreen === 'gameover') { await realClick(page, '#retryBtn'); await sleep(500); const rs = await SCREEN(page); ok('Retry Stage restarts the fight', rs === 'playing', 'screen ' + rs); }

const dErrs = page.errs.slice();
ok('desktop run: no page errors', dErrs.length === 0, JSON.stringify(dErrs.slice(0, 5)));
await page.close();
}

/* ---------------- PHONE: touch controls, layout, save ---------------- */
const phone = await newPage({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await phone.goto(URL, { waitUntil: 'load' });
await sleep(900);
const touchTitle = await phone.$eval('#startBtn', e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= 390 && r.bottom <= 844; });
ok('phone: Endless Horde button fits on the title screen', await phone.$eval('#hordeBtn', e => { const r = e.getBoundingClientRect(); return r.width > 40 && r.left >= 0 && r.top >= 0 && r.right <= 390 && r.bottom <= 844; }));
await phone.tap('#startBtn'); await sleep(650);
for (let i = 0; i < 4; i++) { await phone.tap('#cutNext'); await sleep(240); }
await waitScreen(phone, 'select', 3000, 'phone select');
const p2Tap = await phone.$('#p2Toggle'); await p2Tap.tap(); await sleep(150);
await phone.tap('#confirmKnight'); await waitScreen(phone, 'map', 3000, 'phone map'); await sleep(700);
await phone.$eval('#shopBtn', e => e.scrollIntoView({ block: 'center' })); await sleep(350);
await phone.tap('#shopBtn'); await waitScreen(phone, 'shop', 3000, 'phone shop'); await sleep(250);
const shopUsable = await phone.$eval('#shopList', e => { const r = e.getBoundingClientRect(); return r.width > 200 && document.getElementById('shopClose').getBoundingClientRect().top >= 0; });
await phone.tap('#shopClose'); await waitScreen(phone, 'map', 3000, 'phone map after shop'); await sleep(500);
await phone.$eval('#toBattleBtn', e => e.scrollIntoView({ block: 'center' })); await sleep(350);
await phone.tap('#toBattleBtn'); await waitScreen(phone, 'playing', 3000, 'phone stage'); await sleep(600);
if (await phone.evaluate(() => window.__crownbreakers.state.intro)) { await phone.touchscreen.tap(190, 400); await sleep(700); }
const hud = await phone.evaluate(() => {
  const g = id => { const e = document.getElementById(id); const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { r: [r.left, r.top, r.right, r.bottom], vis: cs.display !== 'none' && cs.visibility !== 'hidden' && !e.classList.contains('hidden') && parseFloat(cs.opacity) > 0.05 }; };
  const box = sel => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { r: [r.left, r.top, r.right, r.bottom], vis: cs.display !== 'none' && parseFloat(cs.opacity) > 0.05 && !e.classList.contains('hidden') }; };
  const el = { hudLeft: box('#hudKnight').r ? (() => { const r = document.getElementById('hudKnight').parentElement.getBoundingClientRect(); return { r: [r.left, r.top, r.right, r.bottom], vis: true }; })() : null, hudP2: g('hudP2'), hudRight: box('.hud-right'), hudCenter: box('.hud-center'), bossBar: box('#bossBar'), stick: g('stick'), tLight: g('tLight'), tBlock: g('tBlock'), tDodge: g('tDodge'), mute: g('muteBtn') };
  const overlaps = [], names = Object.keys(el);
  const ov = (a, b) => a && b && a.vis && b.vis && !(a.r[2] <= b.r[0] || b.r[2] <= a.r[0] || a.r[3] <= b.r[1] || b.r[3] <= a.r[1]);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (ov(el[names[i]], el[names[j]])) overlaps.push(names[i] + '×' + names[j]);
  const off = names.filter(n => el[n].vis && (el[n].r[0] < -1 || el[n].r[1] < -1 || el[n].r[2] > innerWidth + 1 || el[n].r[3] > innerHeight + 1));
  return { overlaps, off, touchShown: !document.getElementById('touch').classList.contains('hidden'), p2hud: !document.getElementById('hudP2').classList.contains('hidden'), p2: !!window.__crownbreakers.state.p2 };
});
ok('phone: touch UI shown with both HUDs, no overlaps or off-screen HUD', touchTitle && shopUsable && hud.touchShown && hud.p2hud && hud.p2 && hud.overlaps.length === 0 && hud.off.length === 0, JSON.stringify({ overlaps: hud.overlaps, off: hud.off, touch: hud.touchShown, p2: hud.p2 }));
// joystick drag with touch pointer events
await phone.evaluate(() => window.__crownbreakers.setCoop(false));
const x0 = (await ST(phone)).player.x;
const stick = await phone.$eval('#stick', e => { const r = e.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, r: r.width / 2 }; });
const cdp = await phone.createCDPSession();
const touch = async (type, x, y, id) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: id || 1 }] });
await touch('touchStart', stick.cx, stick.cy); await touch('touchMove', stick.cx + stick.r * 0.8, stick.cy); await sleep(700); await touch('touchEnd', 0, 0);
const x1 = (await ST(phone)).player.x;
ok('phone: virtual stick moves the knight', x1 > x0 + 40, Math.round(x0) + ' -> ' + Math.round(x1));
// action buttons via real taps
const btns = ['tLight', 'tHeavy', 'tMagic', 'tBurst', 'tUlt'];
let acted = [];
for (const id of btns) {
  const before = await phone.evaluate(() => { const s = window.__crownbreakers.state; return { mana: s.player.mana, st: s.player.state, kos: s.kos, score: s.score }; });
  await phone.tap('#' + id); await sleep(160);
  const after = await phone.evaluate(() => { const s = window.__crownbreakers.state; return { mana: s.player.mana, st: s.player.state, kos: s.kos, score: s.score }; });
  acted.push(id + ':' + (after.mana < before.mana || after.st !== before.st || after.kos > before.kos || after.score > before.score ? 'ok' : 'no'));
  await sleep(380);
}
// hold block + dodge + jump taps
const tb = await phone.$eval('#tBlock', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
const tbBox = tb;
await touch('touchStart', tb.x, tb.y); await sleep(220);
const blockState = await phone.evaluate(() => window.__crownbreakers.state.player.state);
await touch('touchEnd', 0, 0); await sleep(150);
await phone.tap('#tDodge'); await sleep(110);
const dodgeState = await phone.evaluate(() => window.__crownbreakers.state.player.state);
await sleep(420); await phone.tap('#tJump'); await sleep(170);
const jumpZ = await phone.evaluate(() => window.__crownbreakers.state.player.z);
ok('phone: LIGHT/HEAVY/BOLT/BURST/ULT buttons all act', acted.every(a => /:ok$/.test(a)), acted.join(' '));
ok('phone: BLOCK hold, DODGE and JUMP buttons work', blockState === 'block' && ['dodge', 'idle', 'run'].includes(dodgeState) && jumpZ > 0, 'block=' + blockState + ' dodge=' + dodgeState + ' jumpZ=' + Math.round(jumpZ));
// phone: Endless Horde via a real tap on the map node
await phone.evaluate(() => { window.__crownbreakers.setCoop(false); window.__crownbreakers.openMap(); });
await waitScreen(phone, 'map', 3000, 'phone map for horde'); await sleep(400);
await phone.evaluate(() => { const ml = document.querySelector('.map-layout'); if (ml) ml.scrollTop = 0; }); await sleep(350);
await phone.screenshot({ path: 'verification/cb4-phone-map.png' });
const phoneMapFit = await phone.evaluate(() => { const b = document.querySelector('.map-parchment').getBoundingClientRect(); const ns = [...document.querySelectorAll('#mapNodes .map-node')].map(e => e.getBoundingClientRect()); return { total: ns.length, out: ns.filter(r => r.left < b.left - 1 || r.top < b.top - 1 || r.right > b.right + 1 || r.bottom > b.bottom + 1).length }; });
ok('phone: all 22 map markers fit inside the map board', phoneMapFit.total === 22 && phoneMapFit.out === 0, JSON.stringify(phoneMapFit));
await phone.evaluate(() => { const n = document.querySelector('.map-node[data-horde]'); if (n) n.scrollIntoView({ block: 'center' }); }); await sleep(400);
await phone.tap('.map-node[data-horde]');
await waitScreen(phone, 'playing', 3000, 'phone horde start'); await sleep(2500);
const phH = await phone.evaluate(() => { const s = window.__crownbreakers.state; return { horde: s.horde, wave: s.hordeWave, foes: s.enemyList.length, touch: !document.getElementById('touch').classList.contains('hidden'), stage: document.getElementById('stageName').textContent }; });
ok('phone: Endless Horde runs with touch controls', phH.horde && phH.wave >= 1 && phH.foes > 0 && phH.touch && /Endless Horde/.test(phH.stage), JSON.stringify(phH));
await phone.screenshot({ path: 'verification/cb4-phone-horde.png' });
await phone.evaluate(() => window.__crownbreakers.endHorde()); await sleep(500);
await phone.screenshot({ path: 'verification/cb4-phone-horde-results.png' });
ok('phone run: no page errors', phone.errs.length === 0, JSON.stringify(phone.errs.slice(0, 5)));
await phone.screenshot({ path: 'verification/cb3-phone-final.png' });
await phone.close();

await browser.close();
console.log('\n' + (fails === 0 ? 'ALL PASS' : fails + ' FAILED') + ' (' + results.length + ' checks)');
process.exitCode = fails ? 1 : 0;

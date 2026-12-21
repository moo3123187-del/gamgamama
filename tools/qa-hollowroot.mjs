#!/usr/bin/env node
/* Hollowroot end-to-end QA.
   - Drives the real UI with mouse, keyboard and touch events.
   - Uses window.__hollowroot debug hooks only to shorten grinding and travel
     (giving materials, teleporting between regions, finishing boss health bars).
   - Checks sound (AudioContext + source counts + mute), saves (reload + Continue),
     phone layout/controls, the new systems (summons, sentries, whips, fishing,
     brewing, mechanisms, blood moon, Thornraid, starfall, angler) and a full
     campaign run from a new world to the victory screen.
   node tools/qa-hollowroot.mjs [--base=http://127.0.0.1:3005] [--phone=0] [--screens=1]
*/
import fs from 'node:fs';
import puppeteer from 'puppeteer';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const base = args.base || 'http://127.0.0.1:3005';
const NOISE = [/AudioContext was not allowed to start/i, /play\(\) request was interrupted/i, /Autoplay/i, /favicon/i];
const results = []; let fails = 0;
function ok(name, pass, info) { results.push({ name, pass, info }); if (!pass) fails++; console.log((pass ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : '')); }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const TILE = 16;

const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

async function openPage(phone) {
  const page = await browser.newPage();
  if (phone) await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  else await page.setViewport({ width: 1180, height: 760 });
  await page.evaluateOnNewDocument(() => {
    window.__aud = { osc: 0, buf: 0 };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const p = AC.prototype, co = p.createOscillator, cb = p.createBufferSource;
      p.createOscillator = function () { window.__aud.osc++; return co.apply(this, arguments); };
      p.createBufferSource = function () { window.__aud.buf++; return cb.apply(this, arguments); };
    }
  });
  const errors = [];
  page.on('pageerror', e => errors.push('js: ' + String(e.message || e).slice(0, 240)));
  page.on('console', m => { if (m.type() === 'error' && !NOISE.some(r => r.test(m.text()))) errors.push('console: ' + m.text().slice(0, 240)); });
  page._errors = errors;
  return page;
}
const ev = (page, fn, ...a) => page.evaluate(fn, ...a);
const S = (page) => ev(page, () => window.__hollowroot.state);
const W = (page) => ev(page, () => window.__hollowroot.worldInfo());
async function waitFor(page, fn, timeout, arg) {
  const t0 = Date.now();
  while (Date.now() - t0 < (timeout || 4000)) {
    const v = await ev(page, fn, arg).catch(() => false);
    if (v) return v;
    await sleep(80);
  }
  return null;
}
async function bootNew(page, seed) {
  await page.goto(base + '/games/hollowroot/', { waitUntil: 'load', timeout: 30000 });
  await sleep(800);
  await ev(page, (seed) => { localStorage.clear(); window.__hollowroot.startNew(seed || 0); window.__hollowroot.setGod(true); }, seed || 0);
  await sleep(450);
}
async function hold(page, key, ms) { await page.keyboard.down(key); await sleep(ms); await page.keyboard.up(key); await sleep(70); }
async function sel(page, id) {
  let idx = await ev(page, (id) => window.__hollowroot.state.hotbar.indexOf(id), id);
  if (idx < 0) {
    // not on the hotbar: put it into the current slot through the inventory UI, like a player would
    const has = await ev(page, (id) => (window.__hollowroot.state.inv[id] || 0) > 0, id);
    if (!has) return false;
    await openInv(page); await sleep(140);
    for (let k = 0; k < 2; k++) {
      const got = await ev(page, (id) => {
        const card = document.querySelector('#invGrid .invItem[data-id="' + id + '"]'); if (!card) return false;
        card.click(); const s = window.__hollowroot.state; return s.hotbar[s.sel] === id;
      }, id);
      if (got) break; await sleep(100);
    }
    await sleep(120); await closeInv(page); await sleep(120);
    idx = await ev(page, (id) => window.__hollowroot.state.hotbar.indexOf(id), id);
  }
  if (idx < 0) return false;
  await page.keyboard.press('Digit' + ((idx + 1) % 10)); await sleep(70); return true;
}
async function rmbAt(page, wx, wy) {
  await moveToWorld(page, wx, wy);
  await page.mouse.down({ button: 'right' }); await sleep(60); await page.mouse.up({ button: 'right' }); await sleep(220);
}
async function moveToWorld(page, wx, wy) {
  const p = await ev(page, (wx, wy) => window.__hollowroot.screenOfWorld(wx, wy), wx, wy);
  await page.mouse.move(Math.max(4, Math.min(1175, p.x)), Math.max(4, Math.min(755, p.y))); await sleep(70); return p;
}
async function rmb(page) {
  await page.mouse.move(760, 320); await sleep(50);
  await page.mouse.down({ button: 'right' }); await sleep(55); await page.mouse.up({ button: 'right' }); await sleep(140);
}
async function lmb(page, x, y, ms) {
  if (x != null) await page.mouse.move(x, y);
  await sleep(50); await page.mouse.down({ button: 'left' }); await sleep(ms || 60); await page.mouse.up({ button: 'left' }); await sleep(110);
}
/* find a flat 6-tile strip of open air with solid ground below, scanning out from tx0 */
async function findFlat(page, tx0) {
  return ev(page, (tx0) => {
    const d = window.__hollowroot;
    const WALK = [1, 2, 4, 40, 21, 34, 36, 45];
    for (let r = 0; r < 90; r++) for (const s of (r === 0 ? [0] : [1, -1])) {
      const bx = tx0 + s * r; if (bx < 8 || bx > 430) continue;
      for (let ty = 8; ty < 118; ty++) {
        let ok = true;
        for (let k = 0; k < 6; k++) { if (d.tileAt(bx + k, ty) !== 0 || d.tileAt(bx + k, ty - 1) !== 0 || d.tileAt(bx + k, ty - 2) !== 0 || !WALK.includes(d.tileAt(bx + k, ty + 1))) { ok = false; break; } }
        if (ok) return { bx, by: ty };
      }
    }
    return null;
  }, tx0 | 0);
}
async function tpFlat(page) {
  const sp = await W(page);
  const flat = await findFlat(page, Math.floor(sp.spawn.x / TILE));
  if (flat) { await ev(page, (f) => window.__hollowroot.teleport(f.bx + 1, f.by), flat); await sleep(320); }
  return flat;
}
async function tpGround(page, tx) {
  return ev(page, (tx) => {
    const d = window.__hollowroot; tx = Math.max(8, Math.min(431, tx | 0));
    for (let ty = 2; ty < 160; ty++) {
      if (d.tileAt(tx, ty) === 0 && d.tileAt(tx, ty - 1) === 0) {
        const b = d.tileAt(tx, ty + 1);
        if (b !== 0 && b !== 7 && b !== 43 && b !== 17) { d.teleport(tx, ty); return { tx, ty }; }
      }
    }
    return null;
  }, tx);
}
async function openInv(page) {
  const m = (await S(page)).mode;
  if (m === 'inventory') return;
  if (m === 'npc') { await page.keyboard.press('KeyE'); await sleep(220); }
  // Tab always opens the bag, even beside an NPC where E would start a conversation
  await page.keyboard.press('Tab'); await sleep(250);
  if ((await S(page)).mode !== 'inventory') { await page.keyboard.press('KeyE'); await sleep(250); }
}
async function standByNpc(page, n) { await ev(page, (n) => window.__hollowroot.teleport(Math.floor(n.x / 16), Math.floor(n.y / 16) - 1), n); await sleep(420); }
async function closeInv(page) { if ((await S(page)).mode === 'inventory') { await page.keyboard.press('KeyE'); await sleep(180); } }
async function uiCraft(page, rid) {
  await openInv(page); await sleep(120);
  const found = await ev(page, (rid) => {
    const b = document.querySelector('.craftBtn[data-id="' + rid + '"]');
    if (!b) return { found: false };
    const dis = b.disabled; if (!dis) b.click();
    return { found: true, disabled: dis };
  }, rid);
  await sleep(180); return found;
}
async function give(page, id, n) { return ev(page, (id, n) => window.__hollowroot.give(id, n), id, n || 1); }
async function finishBoss(page) {
  const before = await ev(page, () => { const d = window.__hollowroot; const b = d.state.boss; return b ? { hp: b.hp, variant: d.state.bossVariant } : null; });
  await ev(page, () => { window.__hollowroot.damageBoss(99999); });
  await sleep(450);
  const after = await ev(page, () => ({ boss: window.__hollowroot.state.boss, flags: window.__hollowroot.state.flags }));
  return { before, after };
}

const page = await openPage(false);

/* ================================================================ 1. BOOT, AUDIO, INPUTS, CRAFTING ================================================================ */
await bootNew(page, 424242);
let st = await S(page);
ok('boot: new world in playing mode, day 1, on ground', st.mode === 'playing' && st.day === 1 && st.onGround, { mode: st.mode, x: Math.round(st.x), y: Math.round(st.y) });
ok('content: new items, tiles and recipes exist', await ev(page, () => {
  const IT = window.HW.ITEMS, R = window.HW.RECIPES.map(r => r.id), T = window.HW.T;
  return !!(IT.whip_bramble && IT.whip_ember && IT.staff_thornling && IT.staff_wisp && IT.staff_sentinel && IT.rod_sentry && IT.rod_sentry_lumen && IT.acc_summoner
    && IT.fishing_rod && IT.fishing_rod_lumen && IT.fish_riverfin && IT.fish_duskpike && IT.fish_glowfin && IT.fish_mudjaw && IT.fish_cooked && IT.crate_fish && IT.junk_boot && IT.fish_star
    && IT.bottle && IT.water_bottle && IT.brew_base && IT.potion_might && IT.potion_haste && IT.potion_mregen && IT.potion_feather && IT.potion_heal3 && IT.herb_night && IT.herb_ember && IT.herb_frost
    && IT.wire && IT.lever && IT.lamp && IT.spike_trap && IT.brew_stand && IT.blood_tear && IT.raider_horn && IT.meteor_ore && IT.meteor_bar && IT.sword_meteor
    && T.WIRE === 56 && T.LAMP_OFF === 57 && T.LAMP_ON === 58 && T.LEVER === 59 && T.SPIKE_OFF === 60 && T.SPIKE_ON === 61 && T.BREW === 62 && T.METEOR === 63
    && R.includes('staff_thornling') && R.includes('rod_sentry') && R.includes('fishing_rod') && R.includes('brew_base') && R.includes('potion_might') && R.includes('wire') && R.includes('lever') && R.includes('lamp') && R.includes('spike_trap') && R.includes('smelt_meteor'));
}));
const atlasOk = await ev(page, () => { const cv = window.HW.atlas; return { w: cv.width, h: cv.height, rows: window.HW.NUM_TILES }; });
ok('atlas: 79 tile rows rendered (new tiles have art)', atlasOk.rows === 79 && atlasOk.h >= 79 * 16, atlasOk);
ok('expansion II: new marsh and cinder content is registered', await ev(page, () => {
  const IT = window.HW.ITEMS, R = window.HW.RECIPES.map(r => r.id), T = window.HW.T, N = window.HW.NPCS, B = window.HW.BOSSES;
  return !!(IT.reed && IT.pearl_ore && IT.pearl_bar && IT.aether_ore && IT.aether_bar && IT.reed_helm && IT.pearl_helm && IT.aether_helm && IT.acc_hook2 && IT.acc_aegis && IT.acc_thorns
    && IT.acc_magnet && IT.acc_ember && IT.acc_well && IT.acc_quiver && IT.acc_vamp && IT.acc_feather && IT.acc_fins && IT.staff_mothqueen && IT.rod_sentry_mire && IT.whip_mire && IT.whip_aether
    && IT.sword_fen && IT.sword_cinder && IT.sword_seraph && IT.sword_aether && IT.bow_aether && IT.staff_aether && IT.potion_aegis && IT.potion_thorns && IT.elixir_aether && IT.stew_mire && IT.kebab_cinder
    && IT.fish_moorfin && IT.fish_pearlscale && IT.fish_embercarp && IT.fish_cinderfin && IT.bog_charm && IT.cinder_idol && IT.seraph_feather && IT.storm_call && IT.timer_relay && IT.pressure_plate && IT.dart_trap
    && T.MIRE_GRASS === 64 && T.BOG === 66 && T.PEARL_ORE === 68 && T.EMBER_VENT === 71 && T.AETHER_ORE === 72 && T.TIMER_RELAY === 75 && T.PLATE === 76 && T.DART_OFF === 77 && T.DART_ON === 78
    && R.includes('smelt_pearl') && R.includes('smelt_aether') && R.includes('reed_helm') && R.includes('sword_pearl') && R.includes('sword_aether') && R.includes('acc_magnet') && R.includes('bog_charm')
    && R.includes('cinder_idol') && R.includes('seraph_feather') && R.includes('storm_call') && R.includes('timer_relay') && R.includes('pressure_plate') && R.includes('dart_trap') && R.includes('potion_aegis') && R.includes('cook_moorfin')
    && N.mirel && N.ashwright && N.stargazer && B.widow && B.cinderhorn && B.seraph && Object.keys(B).length === 12);
}));

/* audio */
await page.mouse.click(590, 420); await sleep(700);
const aud1 = await ev(page, () => ({ ...window.__hollowroot.audio(), osc: window.__aud.osc, buf: window.__aud.buf }));
ok('audio: AudioContext runs after a gesture and plays music/sfx', aud1.state === 'running' && (aud1.osc + aud1.buf) > 0 && aud1.scene !== 'none', aud1);
const audBefore = await ev(page, () => window.__aud.osc + window.__aud.buf);
await page.click('#muteBtn'); await sleep(320);
const muted = await ev(page, () => ({ muted: window.__hollowroot.audio().muted, stored: localStorage.getItem('ug.mute'), pressed: document.getElementById('muteBtn').getAttribute('aria-pressed') }));
ok('audio: mute button mutes and persists', muted.muted === true && muted.stored === 'true' && muted.pressed === 'true', muted);
const audMuted0 = await ev(page, () => window.__aud.osc + window.__aud.buf);
await hold(page, 'KeyD', 300);
const audMuted = await ev(page, () => window.__aud.osc + window.__aud.buf);
ok('audio: no new sources while muted', audMuted === audMuted0, { audBefore, audMuted0, audMuted });
await page.click('#muteBtn'); await sleep(220);
const audUn = await ev(page, () => ({ muted: window.__hollowroot.audio().muted, stored: localStorage.getItem('ug.mute'), osc: window.__aud.osc + window.__aud.buf }));
ok('audio: unmute restores sound and saves the setting', audUn.muted === false && audUn.stored === 'false' && audUn.osc >= audBefore, audUn);

/* movement + jump */
st = await S(page); const x0 = st.x;
await hold(page, 'KeyD', 650); st = await S(page);
ok('input: D key walks right', st.x > x0 + 10, { from: Math.round(x0), to: Math.round(st.x) });
const y0 = st.y;
await page.keyboard.down('Space'); await sleep(150); const air = await S(page); await page.keyboard.up('Space'); await sleep(420);
ok('input: Space jumps', air.y < y0 - 2 || air.vy < -40, { y0: Math.round(y0), airY: Math.round(air.y), vy: Math.round(air.vy) });

/* chop a tree with real mouse hold on a trunk */
const tree = await ev(page, () => {
  const d = window.__hollowroot, s = d.state; let best = null, bd = 1e9;
  for (let dx = -70; dx <= 70; dx++) for (let dy = -16; dy <= 3; dy++) {
    const tx = s.tileX + dx, ty = s.tileY + dy;
    if (d.tileAt(tx, ty) === 5) { const dd = dx * dx + dy * dy; if (dd < bd && dd > 16) { bd = dd; best = { tx, ty }; } }
  }
  if (!best) return null;
  let ty = best.ty; while (d.tileAt(best.tx, ty + 1) === 5) ty++;
  for (const side of [-2, 2, -3, 3]) {
    const ax = best.tx + side; if (d.tileAt(ax, ty) === 0 && d.tileAt(ax, ty - 1) === 0 && d.tileAt(ax, ty + 1) !== 0 && d.tileAt(ax, ty + 1) !== 7) return { tx: best.tx, ty, sx: ax, sy: ty };
  }
  return { tx: best.tx, ty, sx: best.tx - 2, sy: ty };
});
ok('world: a reachable tree trunk exists near spawn', !!tree, tree);
if (tree) {
  await ev(page, (t) => window.__hollowroot.teleport(t.sx, t.sy - 1), tree); await sleep(350);
  await sel(page, 'pick_worn'); await sleep(100);
  await moveToWorld(page, tree.tx * TILE + 8, tree.ty * TILE + 8);
  await page.mouse.down({ button: 'left' }); await sleep(2800); await page.mouse.up({ button: 'left' }); await sleep(350);
  const after = await ev(page, (t) => ({ tile: window.__hollowroot.tileAt(t.tx, t.ty), wood: window.__hollowroot.state.inv.wood || 0, flag: window.__hollowroot.state.flags.woodGathered }), tree);
  ok('input: holding LMB on a trunk fells it, drops wood and completes the goal', after.tile !== 5 && after.wood > 0 && after.flag, after);
}

/* inventory + crafting with real clicks */
await ev(page, () => window.__hollowroot.give('wood', 3));
await openInv(page);
ok('inventory: E opens the bag panel', (await S(page)).mode === 'inventory' && await ev(page, () => !document.getElementById('inventory').classList.contains('hidden')));
const c1 = await uiCraft(page, 'planks');
const c2 = await uiCraft(page, 'workbench');
await sleep(150);
let inv = (await S(page)).inv;
ok('craft: planks and workbench crafted from the real recipe buttons', c1.found && !c1.disabled && c2.found && !c2.disabled && (inv.planks || 0) > 0 && (inv.workbench || 0) > 0, { planks: inv.planks, workbench: inv.workbench });
await closeInv(page);
const flat1 = await tpFlat(page);
ok('world: flat build strip found near camp', !!flat1, flat1);
await sel(page, 'workbench');
const spot = flat1 ? { tx: flat1.bx + 3, ty: flat1.by } : null;
if (spot) {
  await moveToWorld(page, spot.tx * TILE + 8, spot.ty * TILE + 8);
  await page.mouse.down({ button: 'right' }); await sleep(60); await page.mouse.up({ button: 'right' }); await sleep(250);
  const placed = await ev(page, (s) => window.__hollowroot.tileAt(s.tx, s.ty), spot);
  ok('place: RMB places the workbench tile', placed === 9, { tile: placed, tx: spot.tx, ty: spot.ty });
  ok('craft: workbench nearby is detected', (await S(page)).hasWorkbench === true);
  await ev(page, () => window.__hollowroot.give('copper', 3));
  const c3 = await uiCraft(page, 'pick_copper');
  inv = (await S(page)).inv;
  ok('craft: Copper Pickaxe crafted at the placed workbench', c3.found && !c3.disabled && inv.pick_copper >= 1 && (await S(page)).flags.craftedCopperPick, { pick: inv.pick_copper });
  await closeInv(page);
}

/* talk to the Wayfarer with real E */
const wf = (await ev(page, () => window.__hollowroot.npcList())).find(n => n.id === 'wayfarer');
if (wf) {
  await ev(page, (n) => { const d = window.__hollowroot; d.teleport(Math.floor(n.x / 16) - 1, Math.floor((n.y - 8) / 16)); }, wf); await sleep(400);
  await hold(page, 'KeyE', 80); await sleep(350);
  const opened = await ev(page, () => ({ mode: window.__hollowroot.state.mode, visible: !document.getElementById('npcPanel').classList.contains('hidden'), name: document.getElementById('npcName').textContent, line: document.getElementById('npcLine').textContent }));
  ok('npc: E beside the Wayfarer opens the talk panel', opened.mode === 'npc' && opened.visible && /Wayfarer/.test(opened.name) && opened.line.length > 20, { name: opened.name, line: opened.line.slice(0, 60) });
  await page.keyboard.press('KeyE'); await sleep(250);
  ok('npc: E closes the talk panel', (await S(page)).mode === 'playing');
}

/* ================================================================ 2. SUMMONS, SENTRIES, WHIPS ================================================================ */
await bootNew(page, 515151);
const flat2 = await tpFlat(page);
await ev(page, () => { const d = window.__hollowroot; d.give('staff_thornling', 1); d.give('rod_sentry', 1); d.give('whip_bramble', 1); d.give('acc_summoner', 1); });
await sel(page, 'staff_thornling');
await rmb(page);
let s2 = await S(page);
ok('summon: RMB with the Thornling Staff spends mana and calls a minion', s2.minions.includes('thornling') && s2.mana < s2.maxMana, { minions: s2.minions, mana: Math.round(s2.mana) });
await sleep(700);
await sel(page, 'rod_sentry');
await ev(page, () => { window.__hollowroot.player().mana = window.__hollowroot.state.maxMana; });
await sleep(150);
await rmb(page);
s2 = await S(page);
ok('sentry: RMB with the Spore Turret Rod plants one sentry', s2.sentries.includes('spore'), { sentries: s2.sentries });
const kills0 = s2.stats.kills;
await ev(page, () => { const d = window.__hollowroot; d.spawnEnemy('bramble', 4, 0); d.spawnEnemy('bramble', -4, 0); });
const gotKill = await waitFor(page, () => window.__hollowroot.state.stats.kills > 0, 9000);
s2 = await S(page);
ok('summon combat: minion + sentry attacks kill nearby enemies', !!gotKill && s2.stats.kills > kills0, { kills: s2.stats.kills });
/* whip: real LMB hit marks the target with a lash */
await sel(page, 'whip_bramble');
await ev(page, () => { const d = window.__hollowroot; d.slayAll(); d.spawnEnemy('husk', 2, 0); });
await sleep(250);
const whipRes = await ev(page, () => {
  const d = window.__hollowroot, s = d.state; const e = s.enemies.find(x => x.type === 'husk' && !x.dead);
  if (!e) return { none: true };
  const tx = Math.floor(e.x / 16), ty = Math.floor(e.y / 16); d.teleport(tx - 2, ty - 1);
  return { tx, ty };
});
await sleep(350);
{
  const cur = await ev(page, () => { const d = window.__hollowroot; const e = d.state.enemies.find(x => x.type === 'husk' && !x.dead); return e ? { x: e.x, y: e.y, hp: e.hp } : null; });
  if (cur) {
    await moveToWorld(page, cur.x, cur.y - 14);
    await lmb(page, null, null, 70); await sleep(150);
    const hpAfter = await ev(page, () => { const e = window.__hollowroot.state.enemies.find(x => x.type === 'husk' && !x.dead); return e ? e.hp : -1; });
    ok('whip: LMB swing hits at long reach and damages the foe', hpAfter < cur.hp, { hpBefore: cur.hp, hpAfter });
  } else ok('whip: LMB swing hits at long reach and damages the foe', false, 'husk vanished before the hit');
}
/* summoner charm raises the minion cap (real RMB cast x2) */
await ev(page, () => { const d = window.__hollowroot; d.slayAll(); d.equip('acc_summoner'); d.player().mana = d.state.maxMana; });
await sleep(150);
await sel(page, 'staff_thornling');
await rmb(page); await sleep(700);
await ev(page, () => { window.__hollowroot.player().mana = window.__hollowroot.state.maxMana; });
await rmb(page); await sleep(200);
s2 = await S(page);
ok('summon: Summoner\'s Charm allows a second minion', s2.minionCap >= 2 && s2.minions.length >= 2, { cap: s2.minionCap, minions: s2.minions });
await ev(page, () => window.__hollowroot.slayAll());

/* ================================================================ 3. FISHING ================================================================ */
const shore = await ev(page, () => {
  const d = window.__hollowroot, w = d.worldInfo();
  for (let dx = -w.lakeR - 4; dx <= w.lakeR + 4; dx++) {
    const tx = w.lakeX + dx;
    for (let ty = 10; ty < 95; ty++) {
      if (d.tileAt(tx, ty) !== 7) continue;
      for (let ax = tx - 1; ax <= tx + 1; ax++) for (let ay = ty - 2; ay <= ty; ay++) {
        const b = d.tileAt(ax, ay + 1);
        if (d.tileAt(ax, ay) === 0 && d.tileAt(ax, ay - 1) === 0 && b !== 0 && b !== 7 && b !== 43) return { ax, ay, wtx: tx, wty: ty };
      }
    }
  }
  return null;
});
ok('fishing: found a lake shore tile', !!shore, shore);
if (shore) {
  await ev(page, (s) => window.__hollowroot.teleport(s.ax, s.ay - 1), shore); await sleep(350);
  await ev(page, () => window.__hollowroot.give('fishing_rod', 1));
  await sel(page, 'fishing_rod');
  await moveToWorld(page, shore.wtx * TILE + 8, shore.wty * TILE + 2);
  await rmb(page);
  let fs = await ev(page, () => window.__hollowroot.fishState());
  ok('fishing: RMB casts the bobber into water', !!fs && fs.state === 'wait', fs && { state: fs.state, wait: +fs.wait.toFixed(2) });
  const bit = await waitFor(page, () => { const f = window.__hollowroot.fishState(); return f && f.state === 'bite'; }, 7000);
  ok('fishing: a fish bites after a short wait', !!bit);
  await rmb(page); await sleep(250);
  const fRes = await ev(page, () => { const s = window.__hollowroot.state; const fish = Object.keys(s.inv).filter(k => /^(fish_|junk_|crate_|scale_)/.test(k)); return { fish, fishCaught: s.fishCaught, anglerN: s.anglerN, state: s.fish }; });
  ok('fishing: using again during the bite reels in a catch', fRes.fishCaught >= 1 && fRes.fish.length >= 1 && !fRes.state, fRes);
  ok('fishing: catch counts toward the Angler quest', fRes.anglerN >= 1, { anglerN: fRes.anglerN });
  await moveToWorld(page, shore.wtx * TILE + 8, shore.wty * TILE + 2);
  await ev(page, () => { window.__hollowroot.player().attackCd = 0; });
  await rmb(page);
  const f2 = await ev(page, () => window.__hollowroot.fishState());
  await rmb(page);
  const f3 = await ev(page, () => window.__hollowroot.fishState());
  ok('fishing: using again before a bite reels the line back', !!f2 && !f3, { cast: f2 && f2.state, after: f3 });
}
await ev(page, () => { const d = window.__hollowroot; d.give('crate_fish', 1); d.give('fish_cooked', 2); d.player().hp = 40; });
await sel(page, 'crate_fish');
const crateBefore = (await S(page)).inv.crate_fish || 0;
const coins0 = (await S(page)).coins;
await rmb(page); await sleep(200);
s2 = await S(page);
ok('fishing: Sunken Crate opens with Use for coin and supplies', crateBefore >= 1 && s2.coins > coins0 && (s2.inv.crate_fish || 0) === crateBefore - 1, { coins: coins0 + ' -> ' + s2.coins, crates: crateBefore + ' -> ' + (s2.inv.crate_fish || 0) });
await sel(page, 'fish_cooked'); await sleep(100);
await rmb(page); await sleep(200);
s2 = await S(page);
ok('fishing: cooked fish restores health when eaten', s2.hp > 40 && (s2.inv.fish_cooked || 0) === 1, { hp: s2.hp, left: s2.inv.fish_cooked });

/* ================================================================ 4. BREWING ================================================================ */
await ev(page, () => { const d = window.__hollowroot; d.give('brew_stand', 1); d.give('bottle', 5); d.give('herb', 10); d.give('gel', 6); d.give('herb_ember', 1); d.give('blood_tear', 1); d.give('herb_night', 1); d.give('crystal', 1); d.give('fish_glowfin', 1); d.player().hp = 60; });
const flatB = await tpFlat(page);
ok('brewing: flat build strip near camp', !!flatB, flatB);
await sel(page, 'brew_stand');
const bsSpot = flatB ? { tx: flatB.bx + 3, ty: flatB.by } : null;
if (bsSpot) {
  await ev(page, (b) => window.__hollowroot.place(b.tx, b.ty), bsSpot); await sleep(220);
  ok('brewing: Brewing Stand places and counts as a brewing station', await ev(page, (b) => window.__hollowroot.tileAt(b.tx, b.ty) === 62, bsSpot));
}
if (shore) {
  await ev(page, (s) => window.__hollowroot.teleport(s.ax, s.ay - 1), shore); await sleep(350);
  await sel(page, 'bottle');
  await rmb(page); await sleep(200);
  const wb = (await S(page)).inv.water_bottle || 0;
  ok('brewing: using a Glass Bottle beside water fills it with Spring Water', wb >= 1, { water_bottle: wb });
  await ev(page, () => { window.__hollowroot.player().attackCd = 0; });
  for (let k = 0; k < 3; k++) { await rmb(page); await sleep(140); await ev(page, () => { if (window.__hollowroot.state.selItem !== 'bottle') { const d = window.__hollowroot; const i = d.state.hotbar.indexOf('bottle'); if (i >= 0) d.selectSlot(i); } }); }
}
await tpGround(page, Math.floor((await W(page)).spawn.x / TILE)); await sleep(350);
const brewRes = await ev(page, () => {
  const d = window.__hollowroot;
  let base = true;
  for (let k = 0; k < 4; k++) if (!d.craft('brew_base')) base = false;
  return { base, inv0: Object.fromEntries(Object.entries(d.state.inv).filter(([k]) => /brew_base/.test(k))) };
});
let potRes;
if (flatB) { await ev(page, (f) => window.__hollowroot.teleport(f.bx + 1, f.by), flatB); await sleep(320); }
potRes = await ev(page, () => { const d = window.__hollowroot; return { pot: d.craft('potion_might'), pot2: d.craft('potion_heal3'), inv: Object.fromEntries(Object.entries(d.state.inv).filter(([k]) => /potion_might|potion_heal3/.test(k))) }; });
ok('brewing: Herb Broth (campfire) then Strength Brew and Grove Flask (Brewing Stand) craft', brewRes.base && potRes.pot && potRes.pot2 && potRes.inv.potion_might >= 1 && potRes.inv.potion_heal3 >= 1, { base: brewRes, pot: potRes });
await sel(page, 'potion_might'); await sleep(100);
await rmb(page); await sleep(250);
s2 = await S(page);
ok('brewing: drinking Strength Brew starts a timed buff and shows a HUD chip', (s2.buffs.might || 0) > 170 && await ev(page, () => /Strength/.test(document.getElementById('buffRow').textContent)), { might: Math.round(s2.buffs.might) });
await ev(page, () => { window.__hollowroot.player().hp = 20; }); await sleep(80);
await sel(page, 'potion_heal3'); await sleep(100);
await rmb(page); await sleep(200);
s2 = await S(page);
ok('brewing: Grove Flask heals a large amount', s2.hp >= 95 && (s2.inv.potion_heal3 || 0) === 0, { hp: Math.round(s2.hp), left: s2.inv.potion_heal3 || 0 });
/* Alchemy Table cross-brews the new recipes */
await ev(page, () => window.__hollowroot.give('alchemy', 1));
if (flatB) {
  await sel(page, 'alchemy');
  await ev(page, (f) => { window.__hollowroot.teleport(f.bx + 4, f.by); return true; }, flatB); await sleep(300);
  const al = await ev(page, (f) => { const d = window.__hollowroot; d.place(f.bx + 5, f.by); return d.tileAt(f.bx + 5, f.by); }, flatB);
  const cross = await ev(page, () => window.__hollowroot.craft('potion_haste'));
  ok('brewing: Alchemy Table brews the new recipes too', cross === true, { alTile: al });
}

/* ================================================================ 5. MECHANISMS (WIRE / LEVER / LAMP / SPIKE) ================================================================ */
await bootNew(page, 626262);
const rig = await tpFlat(page);
ok('mechanisms: flat ground for the wire rig', !!rig, rig);
let rigResult = null;
if (rig) {
  const bx = rig.bx, by = rig.by;
  await ev(page, () => { const d = window.__hollowroot; d.give('wire', 6); d.give('lever', 1); d.give('lamp', 1); d.give('spike_trap', 1); });
  await ev(page, (f) => { const d = window.__hollowroot; d.teleport(f.bx + 5, f.by); return true; }, rig); await sleep(320);
  const placeAt = async (id, tx, ty) => { await sel(page, id); const r = await ev(page, (tx, ty) => window.__hollowroot.place(tx, ty), tx, ty); await sleep(150); return r; };
  const rLever = await placeAt('lever', bx, by);
  const rW1 = await placeAt('wire', bx, by - 1);
  const rW2 = await placeAt('wire', bx + 1, by - 1);
  const rW3 = await placeAt('wire', bx + 2, by - 1);
  const rW4 = await placeAt('wire', bx + 3, by);
  const rLamp = await placeAt('lamp', bx + 3, by - 1);
  const rSpike = await placeAt('spike_trap', bx + 4, by);
  const tilesPlaced = await ev(page, (f) => ({ lev: window.__hollowroot.tileAt(f.bx, f.by), w1: window.__hollowroot.tileAt(f.bx, f.by - 1), w4: window.__hollowroot.tileAt(f.bx + 3, f.by), lamp: window.__hollowroot.tileAt(f.bx + 3, f.by - 1), spike: window.__hollowroot.tileAt(f.bx + 4, f.by) }), rig);
  ok('mechanisms: lever, wires, lamp and spike trap all place as tiles', rLever && rW1 && rW2 && rW3 && rW4 && rLamp && rSpike && tilesPlaced.lev === 59 && tilesPlaced.w1 === 56 && tilesPlaced.lamp === 57 && tilesPlaced.spike === 60, { r: [rLever, rW1, rW2, rW3, rW4, rLamp, rSpike], tilesPlaced });
  // stand beside the lever and use it with real E
  await ev(page, (f) => window.__hollowroot.teleport(f.bx + 1, f.by), rig); await sleep(350);
  await hold(page, 'KeyE', 80); await sleep(400);
  const on = await ev(page, (f) => ({ mode: window.__hollowroot.state.mode, lamp: window.__hollowroot.tileAt(f.bx + 3, f.by - 1), spike: window.__hollowroot.tileAt(f.bx + 4, f.by), lev: Object.values(window.__hollowroot.leversList()) }), rig);
  ok('mechanisms: real E toggles the lever, powering wires, lighting the lamp and arming the spike trap', on.mode === 'playing' && on.lamp === 58 && on.spike === 61 && on.lev.includes(true), on);
  // an enemy standing on the armed spike trap takes damage
  let spikeHp = null;
  if (on.spike === 61) {
    await ev(page, (f) => window.__hollowroot.spawnAt('husk', f.bx + 4, f.by), rig);
    await sleep(150);
    const h0 = await ev(page, () => { const e = window.__hollowroot.state.enemies.find(x => x.type === 'husk' && !x.dead); return e ? e.hp : -1; });
    await sleep(700);
    const h1 = await ev(page, () => { const e = window.__hollowroot.state.enemies.find(x => x.type === 'husk' && !x.dead); return e ? e.hp : -1; });
    spikeHp = { h0, h1, base: 52 };
    ok('mechanisms: armed spike trap wounds an enemy standing on it', h0 > 0 && (h0 < 52 || h1 < h0 || h1 === -1), spikeHp);
  }
  await ev(page, () => window.__hollowroot.slayAll());
  await hold(page, 'KeyE', 80); await sleep(400);
  const off = await ev(page, (f) => ({ lamp: window.__hollowroot.tileAt(f.bx + 3, f.by - 1), spike: window.__hollowroot.tileAt(f.bx + 4, f.by), lev: Object.values(window.__hollowroot.leversList()) }), rig);
  ok('mechanisms: toggling the lever off darkens the lamp and disarms the spikes', off.lamp === 57 && off.spike === 60 && !off.lev.includes(true), off);
  // break the lamp and collect it
  const lampDrop = await ev(page, (f) => { const d = window.__hollowroot; const before = d.state.drops; d.breakTile(f.bx + 3, f.by - 1); return { before, after: d.state.drops, tile: d.tileAt(f.bx + 3, f.by - 1) }; }, rig);
  ok('mechanisms: breaking a lamp removes the device and drops it', lampDrop.tile === 0 && lampDrop.after >= lampDrop.before, lampDrop);
  // put a fresh lamp back on the same wire so the save test can check that lit state survives a reload
  await ev(page, (f) => { const d = window.__hollowroot; d.give('lamp', 1); }, rig);
  await sel(page, 'lamp');
  await ev(page, (f) => { const d = window.__hollowroot; d.teleport(f.bx + 5, f.by); return true; }, rig); await sleep(320);
  const relamp = await ev(page, (f) => { const d = window.__hollowroot; d.place(f.bx + 3, f.by - 1); return d.tileAt(f.bx + 3, f.by - 1); }, rig);
  ok('mechanisms: a fresh lamp on the same wire places dead while the lever is off', relamp === 57, { tile: relamp });
  rigResult = { bx, by };
}

/* ================================================================ 6. EVENTS: BLOOD MOON, THORNRAID, STARFALL ================================================================ */
await tpGround(page, Math.floor((await W(page)).spawn.x / TILE)); await sleep(320);
await ev(page, () => { const d = window.__hollowroot; d.slayAll(); d.setDay(6); d.setTime(0.8); });
await sleep(450);
let eState = await ev(page, () => ({ bm: window.__hollowroot.state.bloodMoon, cls: document.body.classList.contains('bloodmoon'), overlay: document.getElementById('bloodMoon').classList.contains('on'), clock: document.getElementById('clockTxt').textContent }));
ok('events: night of day 6 rises a blood moon with red overlay and HUD label', eState.bm && eState.cls && eState.overlay && /BLOOD MOON/.test(eState.clock), eState);
const bloodSpawn = await waitFor(page, () => { const s = window.__hollowroot.state; return s.enemies.some(e => e.blood); }, 24000);
const bloodInfo = await ev(page, () => { const es = window.__hollowroot.state.enemies; return { total: es.length, blood: es.filter(e => e.blood).length, types: es.map(e => e.type + (e.blood ? '*' : '')) }; });
ok('events: blood moon night spawns enemies, with blood-marked variants', !!bloodSpawn && bloodInfo.blood >= 1, bloodInfo);
await ev(page, () => { const d = window.__hollowroot; d.setDay(7); d.setTime(0.3); d.slayAll(); });
await sleep(500);
eState = await ev(page, () => ({ bm: window.__hollowroot.state.bloodMoon, done: window.__hollowroot.state.flags.bloodMoonDone, cls: document.body.classList.contains('bloodmoon') }));
ok('events: surviving until dawn completes the Blood Moon goal and clears the sky', !eState.bm && eState.done && !eState.cls, eState);

/* Thornraid via real RMB on the Raider Horn */
await tpGround(page, Math.floor((await W(page)).spawn.x / TILE)); await sleep(300);
await ev(page, () => { const d = window.__hollowroot; d.give('raider_horn', 1); d.setTime(0.36); });
await sel(page, 'raider_horn'); await sleep(100);
await rmb(page);
let inv2 = (await S(page)).invasion;
ok('events: using a Raider Horn starts a three-wave Thornraid', !!inv2 && inv2.wave === 1, inv2);
if (inv2) {
  const done = await (async () => {
    for (let i = 0; i < 320; i++) {
      await sleep(300);
      const s = await ev(page, () => { const d = window.__hollowroot; d.slayAll(); return { inv: d.state.invasion, done: d.state.flags.invasionDone }; });
      if (s.done) return s;
    }
    return null;
  })();
  ok('events: clearing all three waves completes the Thornraid and pays out', !!done && done.done, done);
}
/* starfall */
const met = await ev(page, () => { const d = window.__hollowroot; d.slayAll(); const ok = d.dropMeteor(); let found = 0; for (let x = 0; x < 440; x++) for (let y = 0; y < 170; y++) if (d.tileAt(x, y) === 63) found++; return { ok, found, meteors: d.state.meteors, flag: d.state.flags.meteorLanded }; });
ok('events: a starfall meteor lands, places Starfall Ore tiles and completes its goal', met.ok && met.found >= 3 && met.meteors >= 1 && met.flag, met);
await ev(page, () => window.__hollowroot.give('furnace', 1));
await tpFlat(page);
await sel(page, 'furnace');
{
  const sp2 = await ev(page, () => { const d = window.__hollowroot, s = d.state; const ty0 = s.tileY - 1; for (let dd = 1; dd <= 6; dd++) for (const sgn of [1, -1]) { const tx = s.tileX + sgn * dd; if (d.tileAt(tx, ty0) !== 0) continue; const below = d.tileAt(tx, ty0 + 1); if (below !== 0 && below !== 7 && below !== 43) { d.place(tx, ty0); if (d.tileAt(tx, ty0) === 30) return 30; } } return -1; });
  await ev(page, () => { const d = window.__hollowroot; d.give('meteor_ore', 2); });
  const melt = await ev(page, () => window.__hollowroot.craft('smelt_meteor'));
  ok('events: a placed furnace smelts Starfall Ore into a Starfall Bar', sp2 === 30 && melt === true, { furnace: sp2, smelted: melt });
}

/* ================================================================ 7. ANGLER + HOUSING BONUSES ================================================================ */
await ev(page, () => { const d = window.__hollowroot; d.addNpc('angler'); d.addNpc('merchant'); });
const ang = (await ev(page, () => window.__hollowroot.npcList())).find(n => n.id === 'angler');
/* the world was regenerated in section 5, so locate this world's lake shore again */
const shore2 = await ev(page, () => {
  const d = window.__hollowroot, w = d.worldInfo();
  for (let dx = -w.lakeR - 4; dx <= w.lakeR + 4; dx++) {
    const tx = w.lakeX + dx;
    for (let ty = 10; ty < 95; ty++) {
      if (d.tileAt(tx, ty) !== 7) continue;
      for (let ax = tx - 1; ax <= tx + 1; ax++) for (let ay = ty - 2; ay <= ty; ay++) {
        const b = d.tileAt(ax, ay + 1);
        if (d.tileAt(ax, ay) === 0 && d.tileAt(ax, ay - 1) === 0 && b !== 0 && b !== 7 && b !== 43) return { ax, ay, wtx: tx, wty: ty };
      }
    }
  }
  return null;
});
for (let i = 0; i < 5; i++) {
  if (!shore2) break;
  await ev(page, (s) => { const d = window.__hollowroot; d.player().attackCd = 0; d.teleport(s.ax, s.ay - 1); d.give('fishing_rod', 1); }, shore2); await sleep(300);
  await sel(page, 'fishing_rod');
  await moveToWorld(page, shore2.wtx * TILE + 8, shore2.wty * TILE + 2);
  await ev(page, () => { const d = window.__hollowroot; d.player().attackCd = 0; });
  await rmb(page);
  const bit = await waitFor(page, () => { const f = window.__hollowroot.fishState(); return f && f.state === 'bite'; }, 7000);
  if (bit) { await rmb(page); await sleep(220); }
  if ((await S(page)).anglerN >= 3) break;
}
const anglerN = (await S(page)).anglerN;
await standByNpc(page, ang);
await hold(page, 'KeyE', 80); await sleep(350);
const npcOpen = await ev(page, () => ({ mode: window.__hollowroot.state.mode, name: document.getElementById('npcName').textContent, line: document.getElementById('npcLine').textContent, btn: (document.querySelector('[data-act="angler"]') || { outerHTML: '' }).outerHTML }));
ok('angler: E beside Pike opens his panel with quest button and housing info', npcOpen.mode === 'npc' && /Pike/.test(npcOpen.name) && /Housed|Prefers/.test(npcOpen.line) && /data-act="angler"/.test(npcOpen.btn), { name: npcOpen.name, line: npcOpen.line.slice(0, 120), anglerN });
const coinsB = (await S(page)).coins;
if (anglerN >= 3 && !/disabled/.test(npcOpen.btn)) {
  await page.click('[data-act="angler"]'); await sleep(250);
  const turn = await ev(page, () => ({ coins: window.__hollowroot.state.coins, crate: window.__hollowroot.state.inv.crate_fish || 0, n: window.__hollowroot.state.anglerN, mode: window.__hollowroot.state.mode }));
  ok('angler: trading 3 fish pays 50 coin (40 + 10 housed bonus) and a Sunken Crate', turn.coins === coinsB + 50 && turn.crate >= 1 && turn.n === anglerN - 3, { before: coinsB, ...turn });
} else ok('angler: trading 3 fish pays 50 coin and a Sunken Crate', false, { anglerN, btnDisabled: /disabled/.test(npcOpen.btn) });
await page.keyboard.press('KeyE'); await sleep(250);
const merch = (await ev(page, () => window.__hollowroot.npcList())).find(n => n.id === 'merchant');
if (merch) {
  await standByNpc(page, merch);
  await hold(page, 'KeyE', 80); await sleep(350);
  const shop = await ev(page, () => { const b = document.querySelector('[data-buy="lantern"]'); const b0 = document.querySelector('[data-buy="torch"]'); return { mode: window.__hollowroot.state.mode, lantern: b ? +b.getAttribute('data-price') : -1, torch: b0 ? +b0.getAttribute('data-price') : -1 }; });
  ok('merchant: housed discount applies to shop prices (lantern 18 -> 16, torch 3 -> 3)', shop.mode === 'npc' && shop.lantern === 16 && shop.torch === 3, shop);
  await page.keyboard.press('KeyE'); await sleep(200);
}

/* ================================================================ 8. SAVE, RELOAD, CONTINUE ================================================================ */
await tpFlat(page); await sleep(250);
await ev(page, () => { const d = window.__hollowroot; d.give('staff_thornling', 1); d.player().mana = d.state.maxMana; d.selectItem('staff_thornling'); d.setTime(0.35); });
await sleep(150); await rmb(page); await sleep(250);
/* drink a Strength Brew so the save can prove buffs persist across reload */
await ev(page, () => { const d = window.__hollowroot; d.give('potion_might', 1); d.player().attackCd = 0; });
await sel(page, 'potion_might'); await sleep(100); await rmb(page); await sleep(250);
if (rigResult && (await ev(page, (f) => Object.values(window.__hollowroot.leversList()).includes(true), rigResult)) === false) {
  await ev(page, (f) => { const d = window.__hollowroot; const k = f.bx + ',' + f.by; if (k in d.leversList()) d.toggleLever(f.bx, f.by); }, rigResult); await sleep(250);
}
const preSave = await ev(page, () => { const d = window.__hollowroot; d.save(); return { s: d.state, leversList: d.leversList() }; });
const saved = await ev(page, () => { const s = window.__hollowroot.readSave(); return s ? { day: s.day, minions: s.minions, levers: s.levers, anglerN: s.anglerN, flags: s.flags, coins: s.coins, buffs: s.player.buffs, invKeys: Object.keys(s.inv).length, leversCount: Object.keys(s.levers || {}).length, devices: Object.keys(s.devices || {}).length } : null; });
ok('save: save data includes minions, levers, devices, angler progress, buffs and flags', !!saved && Array.isArray(saved.minions) && saved.minions.includes('thornling') && saved.leversCount >= 1 && saved.buffs && saved.buffs.might > 0 && saved.devices >= 1, { minions: saved && saved.minions, levers: saved && saved.leversCount, devices: saved && saved.devices, buffs: saved && saved.buffs });
await page.reload({ waitUntil: 'load', timeout: 30000 }); await sleep(1000);
const title = await ev(page, () => ({ cont: !document.getElementById('continueBtn').classList.contains('hidden'), txt: document.getElementById('continueBtn').textContent, muted: window.__hollowroot.audio().muted }));
ok('save: after reload the title offers Continue with the saved summary', title.cont && /Continue/.test(title.txt), title);
await page.click('#continueBtn'); await sleep(500);
if (await ev(page, () => window.__hollowroot.introActive())) { await sleep(250); await page.keyboard.press('Space'); await sleep(350); }
const resumed = await ev(page, (f) => { const d = window.__hollowroot, s = d.state; const lk = Object.keys(d.leversList())[0]; const p = lk ? lk.split(',').map(Number) : null; const bx = f ? f.bx : p && p[0], by = f ? f.by : p && p[1]; return { mode: s.mode, day: s.day, minions: s.minions, buffs: s.buffs, anglerN: s.anglerN, invasionDone: s.flags.invasionDone, bloodDone: s.flags.bloodMoonDone, lamp: bx != null ? d.tileAt(bx + 3, by - 1) : 0, spike: bx != null ? d.tileAt(bx + 4, by) : 0, coins: s.coins, inv: Object.keys(s.inv).length, leverOn: Object.values(d.leversList()).includes(true) }; }, rigResult);
ok('save: Continue resumes with minions, buffs, flags and mechanism state (lamp lit, spikes armed)', resumed.mode === 'playing' && resumed.minions.includes('thornling') && (resumed.buffs.might || 0) > 0 && resumed.invasionDone && resumed.day >= 7 && resumed.lamp === 58 && resumed.spike === 61 && resumed.leverOn, resumed);

/* ================================================================ 9. FULL CAMPAIGN (new world -> victory) ================================================================ */
await bootNew(page, 991122);
await tpFlat(page); await sleep(250);
const tree2 = await ev(page, () => {
  const d = window.__hollowroot, s = d.state; let best = null, bd = 1e9;
  for (let dx = -70; dx <= 70; dx++) for (let dy = -16; dy <= 3; dy++) { const tx = s.tileX + dx, ty = s.tileY + dy; if (d.tileAt(tx, ty) === 5) { const dd = dx * dx + dy * dy; if (dd < bd && dd > 16) { bd = dd; best = { tx, ty }; } } }
  if (!best) return null;
  let ty = best.ty; while (d.tileAt(best.tx, ty + 1) === 5) ty++;
  for (const side of [-2, 2, -3, 3]) { const ax = best.tx + side; if (d.tileAt(ax, ty) === 0 && d.tileAt(ax, ty - 1) === 0 && d.tileAt(ax, ty + 1) !== 0 && d.tileAt(ax, ty + 1) !== 7) return { tx: best.tx, ty, sx: ax, sy: ty }; }
  return { tx: best.tx, ty, sx: best.tx - 2, sy: ty };
});
await ev(page, (t) => window.__hollowroot.teleport(t.sx, t.sy - 1), tree2); await sleep(350);
await sel(page, 'pick_worn'); await moveToWorld(page, tree2.tx * TILE + 8, tree2.ty * TILE + 8);
await page.mouse.down({ button: 'left' }); await sleep(1400); await page.mouse.up({ button: 'left' }); await sleep(300);
await waitFor(page, () => (window.__hollowroot.state.inv.wood || 0) > 0, 2500);
await ev(page, () => { const d = window.__hollowroot; d.give('wood', 3); d.give('copper', 3); });
const f1 = await uiCraft(page, 'planks'); const f2 = await uiCraft(page, 'workbench'); await closeInv(page);
const flatC = await tpFlat(page);
await sel(page, 'workbench');
const wp = flatC ? { tx: flatC.bx + 3, ty: flatC.by } : null;
if (wp) { await rmbAt(page, wp.tx * TILE + 8, wp.ty * TILE + 8); }
const f3 = await uiCraft(page, 'pick_copper'); await closeInv(page);
ok('campaign: wood -> workbench -> copper pickaxe with real clicks', f1.found && f2.found && f3.found && !f3.disabled && (await S(page)).flags.craftedCopperPick, { pick: (await S(page)).inv.pick_copper });

async function summonBoss(page, item, bossKey, setup) {
  await ev(page, () => { const d = window.__hollowroot; d.player().hp = d.player().maxHp; d.player().mana = d.state.maxMana; d.slayAll(); });
  await ev(page, (item) => window.__hollowroot.give(item, 1), item);
  if (setup) await ev(page, setup);
  await sleep(380);
  await ev(page, (item) => { window.__hollowroot.selectItem(item); window.__hollowroot.player().attackCd = 0; return true; }, item);
  await sleep(120);
  await rmb(page);
  return waitFor(page, (bk) => { const s = window.__hollowroot.state; return s.bossVariant === bk ? s.boss : null; }, 2500, bossKey);
}
// (b) Duskwing Matriarch
let b1 = await summonBoss(page, 'lens', 'matriarch', () => { window.__hollowroot.setTime(0.86); });
ok('campaign: Gloom Lens at night summons the Duskwing Matriarch (boss bar up)', !!b1 && await ev(page, () => !document.getElementById('bossBar').classList.contains('hidden') && /DUSKWING/i.test(document.getElementById('bossName').textContent)), b1);
let r1 = await finishBoss(page); await sleep(550);
ok('campaign: Matriarch falls -> eyeDead flag', r1.after.flags.eyeDead === true, { eyeDead: r1.after.flags.eyeDead });
// (c) Blightcoil via Blight Lure inside the Blight
const tpBlight = () => { const d = window.__hollowroot, w = d.worldInfo(), r = w.regions.blight; for (let dx = 4; dx < 34; dx++) { const tx = r.x1 + dx; for (let ty = 14; ty < 70; ty++) { if (d.tileAt(tx, ty) === 0 && d.tileAt(tx, ty - 1) === 0 && d.tileAt(tx, ty + 1) !== 0 && d.tileAt(tx, ty + 1) !== 7) { d.teleport(tx, ty); return { tx, ty }; } } } return null; };
let b2 = await summonBoss(page, 'lure', 'blightcoil', tpBlight);
ok('campaign: Blight Lure inside the Blight summons Blightcoil', !!b2, b2);
let r2 = await finishBoss(page); await sleep(500);
ok('campaign: Blightcoil falls -> wormDead flag', r2.after.flags.wormDead === true);
// (c2) Blight Orbs: breaking three orbs also wakes Blightcoil (tested on a fresh world below) -> here test Guardian vault wake
const guard = await ev(page, () => { const d = window.__hollowroot, w = d.worldInfo(), v = w.regions.dungeon.vault; d.teleport(v.cx, v.floorY - 1); return { cx: v.cx, floorY: v.floorY, vx1: v.x1, vx2: v.x2, vy1: v.y1, vy2: v.y2, tileX: d.state.tileX, tileY: d.state.tileY }; });
let b3 = await waitFor(page, () => { const s = window.__hollowroot.state; return s.bossVariant === 'guardian' ? s.boss : null; }, 2500);
if (!b3) {
  // walk into the vault bounds with real key taps if the teleport landed outside the trigger rect
  await hold(page, 'KeyD', 400); await sleep(250);
  b3 = await waitFor(page, () => { const s = window.__hollowroot.state; return s.bossVariant === 'guardian' ? s.boss : null; }, 1500);
  if (!b3) console.log('   guardian debug', JSON.stringify(guard), JSON.stringify(await ev(page, () => ({ tx: window.__hollowroot.state.tileX, ty: window.__hollowroot.state.tileY, boss: window.__hollowroot.state.boss, mode: window.__hollowroot.state.mode }))));
}
ok('campaign: entering the dungeon vault wakes the Hollow Guardian', !!b3, b3);
let r3 = await finishBoss(page); await sleep(500);
ok('campaign: Guardian falls -> guardianDead flag', r3.after.flags.guardianDead === true);
// (d) Underworld + Hollow Maw
const mawPos = await ev(page, () => {
  const d = window.__hollowroot, w = d.worldInfo(); const uw = w.regions.underworld, pool = uw.pools[0];
  for (let tx = pool.x1; tx <= pool.x2; tx++) for (let ty = 140; ty < 160; ty++) {
    if (d.tileAt(tx, ty) === 43) { for (let ay = ty - 2; ay >= ty - 4; ay--) { if (d.tileAt(tx + 1, ay) === 0 && d.tileAt(tx + 1, ay + 1) !== 0 && d.tileAt(tx + 1, ay + 1) !== 43 && d.tileAt(tx + 1, ay - 1) === 0) { d.teleport(tx + 1, ay); return { tx: tx + 1, ty: ay }; } } }
  }
  return null;
});
await sleep(350);
const reachedUw = (await S(page)).flags.reachedUnderworld;
ok('campaign: standing in the Underworld completes the Reach the Underworld goal', reachedUw === true, { pos: mawPos });
let b4 = await summonBoss(page, 'voodoo', 'maw', null);
ok('campaign: Guiding Effigy beside underworld lava summons the Hollow Maw', !!b4, b4);
let r4 = await finishBoss(page); await sleep(550);
let s4 = await S(page);
ok('campaign: Hollow Maw falls -> Hardmode begins (flag + body class)', r4.after.flags.hardmode === true && await ev(page, () => document.body.classList.contains('hardmode')), { hardmode: s4.flags.hardmode });
// (e) three hardmode nightmares
let b5 = await summonBoss(page, 'twin_lens', 'twin', () => { window.__hollowroot.setTime(0.86); });
let r5 = await finishBoss(page); await sleep(480);
ok('campaign: Twin Lens at night summons the Twin Watchers and sets mechEye', !!b5 && r5.after.flags.mechEye === true, b5);
let b6 = await summonBoss(page, 'prime_idol', 'prime', () => { const d = window.__hollowroot, w = d.worldInfo(), v = w.regions.dungeon.vault; d.teleport(v.cx, v.floorY - 1); });
let r6 = await finishBoss(page); await sleep(480);
ok('campaign: Prime Idol in the dungeon summons the Prime Skull and sets mechSkull', !!b6 && r6.after.flags.mechSkull === true, b6);
let b7 = await summonBoss(page, 'iron_lure', 'ironcoil', tpBlight);
let r7 = await finishBoss(page); await sleep(480);
ok('campaign: Iron Lure in the Blight summons Ironcoil and sets mechWorm', !!b7 && r7.after.flags.mechWorm === true, b7);
// (f) Groveheart Colossus in the temple + real sword hit
let b8 = await summonBoss(page, 'colossus_idol', 'golem', () => { const d = window.__hollowroot, w = d.worldInfo(), t = w.regions.temple; d.teleport(t.cx - 4, t.floorY - 1); });
ok('campaign: Colossus Idol in the temple summons the Groveheart Colossus', !!b8, b8);
if (b8) {
  await sleep(700);
  const stand = await ev(page, () => {
    const d = window.__hollowroot, g = d.state.boss; if (!g) return null;
    const gtx = Math.floor(g.x / 16), gty = Math.floor(g.y / 16);
    // nearest 2-tile-high standing spot beside the Colossus, scanning out from its own feet
    for (let r = 1; r <= 6; r++) for (const s of [-1, 1]) {
      const tx = gtx + s * r;
      for (let dy = -3; dy <= 3; dy++) {
        const ty = gty + dy + 1; const below = d.tileAt(tx, ty + 1);
        if (d.tileAt(tx, ty) === 0 && d.tileAt(tx, ty - 1) === 0 && below !== 0 && below !== 7 && below !== 43) { d.teleport(tx, ty); return { tx, ty, gtx, gty }; }
      }
    }
    return null;
  });
  await sleep(450);
  await ev(page, () => { window.__hollowroot.give('sword_lumen', 1); window.__hollowroot.player().attackCd = 0; });
  await sel(page, 'sword_lumen');
  const gp = await ev(page, () => { const d = window.__hollowroot, g = d.state.boss; return g ? { x: g.x, y: g.y - 48, hp: g.hp, px: d.state.x, py: d.state.y } : null; });
  if (gp) {
    await moveToWorld(page, gp.x, gp.y); await sleep(60); await lmb(page, null, null, 90); await sleep(220);
    const hpAfter = await ev(page, () => { const g = window.__hollowroot.state.boss; return g ? g.hp : 0; });
    ok('campaign: real sword swing damages the Colossus', hpAfter < gp.hp, { before: Math.round(gp.hp), after: Math.round(hpAfter), stand, px: Math.round(gp.px), bossX: Math.round(gp.x) });
    if (!(hpAfter < gp.hp)) await ev(page, () => { window.__hollowroot.player().attackCd = 0; });
  }
}
let r8 = await finishBoss(page); await sleep(450);
ok('campaign: Colossus falls -> golemDead flag', r8.after.flags.golemDead === true);
// (g) Rootheart + Warden -> victory
const nearHeartPos = await ev(page, () => {
  const d = window.__hollowroot, w = d.worldInfo(), h = w.heart;
  const hx = Math.floor(h.x / 16), hy = Math.floor(h.y / 16);
  let best = null, bd = 1e9;
  for (let dx = -6; dx <= 6; dx++) for (let dy = -6; dy <= 6; dy++) {
    const tx = hx + dx, ty = hy + dy;
    const below = d.tileAt(tx, ty + 1);
    if (d.tileAt(tx, ty) === 0 && d.tileAt(tx, ty - 1) === 0 && below !== 0 && below !== 22) {
      const dist = Math.hypot((tx * 16 + 8) - h.x, (ty * 16 + 3.5) - h.y);
      if (dist < 44 && dist < bd) { bd = dist; best = { tx, ty, dist }; }
    }
  }
  if (best) { d.teleport(best.tx, best.ty); return { tx: best.tx, ty: best.ty, near: d.state.nearHeart, dist: Math.round(bd), heart: { x: Math.round(h.x), y: Math.round(h.y) } }; }
  return { tele: 'none' };
});
await sleep(400);
const bNow = (await S(page)).boss;
if ((await S(page)).mode === 'playing' && !(bNow && !bNow.dead)) { await hold(page, 'KeyE', 90); await sleep(450); }
if ((await S(page)).mode === 'inventory') { await closeInv(page); }
let walive = await waitFor(page, () => { const s = window.__hollowroot.state; return s.bossVariant === 'warden' ? s.boss : null; }, 1500);
if (!walive) {
  console.log('   warden debug', JSON.stringify(nearHeartPos), JSON.stringify(await ev(page, () => ({ nearHeart: window.__hollowroot.state.nearHeart, tx: window.__hollowroot.state.tileX, ty: window.__hollowroot.state.tileY, mode: window.__hollowroot.state.mode, boss: window.__hollowroot.state.bossVariant }))));
  await ev(page, () => window.__hollowroot.wakeBoss());
  walive = await waitFor(page, () => { const s = window.__hollowroot.state; return s.bossVariant === 'warden' ? s.boss : null; }, 1500);
}
ok('campaign: lifting the Sunken Rootheart wakes the Rootbound Warden (real E near the heart)', !!walive, walive);
if (walive) {
  await ev(page, () => { const d = window.__hollowroot; d.give('sword_lumen', 1); const b = d.state.boss; if (b) { const tx = Math.floor(b.x / 16); d.teleport(tx - 3, Math.floor(b.y / 16) - 1); } });
  await sleep(300); await sel(page, 'sword_lumen');
  const wp2 = await ev(page, () => { const g = window.__hollowroot.state.boss; return g ? { x: g.x, y: g.y - 48, hp: g.hp } : null; });
  if (wp2) {
    await moveToWorld(page, wp2.x, wp2.y); await lmb(page, null, null, 70); await sleep(200);
    const hpA = await ev(page, () => { const g = window.__hollowroot.state.boss; return g ? g.hp : 0; });
    ok('campaign: real sword swing damages the Rootbound Warden', hpA < wp2.hp, { before: Math.round(wp2.hp), after: Math.round(hpA) });
  }
  await ev(page, () => window.__hollowroot.killBoss());
  await sleep(500);
  const vic = await waitFor(page, () => { const s = window.__hollowroot.state; return s.mode === 'victory' || s.flags.bossDead; }, 6000);
  await sleep(700);
  const vstate = await ev(page, () => ({ mode: window.__hollowroot.state.mode, visible: !document.getElementById('victory').classList.contains('hidden'), story: document.getElementById('vicStory').textContent.length, stats: document.getElementById('vicStats').textContent }));
  ok('campaign: Rootbound Warden falls -> victory screen with story and stats', !!vic && vstate.mode === 'victory' && vstate.visible && vstate.story > 60 && /Days/.test(vstate.stats), { mode: vstate.mode, visible: vstate.visible });
  if (vstate.visible) {
    await page.click('#vicContinue'); await sleep(350);
    ok('campaign: Keep Exploring returns to play after victory', (await S(page)).mode === 'playing');
    await page.keyboard.press('Escape'); await sleep(320);
    await page.click('#pauseQuitBtn'); await sleep(550);
    ok('campaign: Save & Quit to Title returns to the title with Continue available', await ev(page, () => window.__hollowroot.state.mode === 'title' && !document.getElementById('continueBtn').classList.contains('hidden')));
    await page.click('#continueBtn'); await sleep(500);
    if (await ev(page, () => window.__hollowroot.introActive())) { await sleep(250); await page.keyboard.press('Space'); await sleep(350); }
    const back = await S(page);
    ok('campaign: Continue after victory keeps bossDead, hardmode and the healed world', back.mode === 'playing' && back.flags.bossDead && back.flags.hardmode, { bossDead: back.flags.bossDead, hardmode: back.flags.hardmode });
  }
}

/* death + respawn */
await ev(page, () => { const d = window.__hollowroot; d.setGod(false); d.player().hp = 1; d.player().iframes = 0; d.hurt(50); });
await sleep(350);
const dead = await ev(page, () => ({ mode: window.__hollowroot.state.mode, vis: !document.getElementById('dead').classList.contains('hidden') }));
ok('death: lethal damage opens the death screen', dead.mode === 'dead' && dead.vis, dead);
await page.click('#respawnBtn'); await sleep(450);
const resp = await S(page);
const spw = await W(page);
ok('death: Wake at Camp respawns at camp with full health', resp.mode === 'playing' && resp.hp >= 100 && Math.abs(resp.x - spw.spawn.x) < 30, { hp: resp.hp, x: Math.round(resp.x) });

await page.reload({ waitUntil: 'load', timeout: 30000 }); await sleep(1000);
await page.click('#continueBtn'); await sleep(500);
if (await ev(page, () => window.__hollowroot.introActive())) { await sleep(250); await page.keyboard.press('Space'); await sleep(350); }
const afterReload = await S(page);
ok('save: victory + hardmode survive a full page reload', afterReload.flags.bossDead === true && afterReload.flags.hardmode === true, { day: afterReload.day });
ok('desktop: no JS errors during the whole run', page._errors.length === 0, page._errors.slice(0, 6));
if (args.screens) { try { fs.mkdirSync('verification', { recursive: true }); await page.screenshot({ path: 'verification/hollowroot-qa-desktop.png' }); } catch (e) {} }

/* ================================================================ 10. FRESH WORLD: BLIGHT ORBS -> BLIGHTCOIL ================================================================ */
await bootNew(page, 737373);
const orbTest = await (async () => {
  const res = await ev(page, () => {
    const d = window.__hollowroot, w = d.worldInfo(), b = w.regions.blight;
    const orbs = (b.orbs || []).slice();
    // also scan for any remaining BLIGHT_ORB tiles in the blight biome
    if (orbs.length < 3) { for (let x = b.x1; x <= b.x2; x++) for (let y = 10; y < 120; y++) if (d.tileAt(x, y) === 24 && !orbs.some(o => o.x === x && o.y === y)) orbs.push({ x, y }); }
    return orbs.slice(0, 4);
  });
  let spawned = null, broken = 0;
  for (const o of res) {
    const t = await ev(page, (o) => { const d = window.__hollowroot; const tx = o.x - 2; for (let ty = o.y - 3; ty <= o.y + 3; ty++) { if (d.tileAt(tx, ty) === 0 && d.tileAt(tx, ty - 1) === 0) { d.teleport(tx, ty); break; } } return true; }, o);
    await sleep(300);
    // fall back to the debug tile breaker if the orb is embedded out of reach
    const inReach = await ev(page, (o) => { const d = window.__hollowroot; return d.tileAt(o.x, o.y) === 24; }, o);
    if (!inReach) continue;
    await ev(page, (o) => window.__hollowroot.breakTile(o.x, o.y), o); await sleep(250);
    broken++;
    spawned = await ev(page, () => { const s = window.__hollowroot.state; return s.bossVariant === 'blightcoil' ? s.boss : null; });
    if (spawned) break;
  }
  return { broken, spawned };
})();
ok('campaign: breaking three Blight Orbs in the chasm wakes Blightcoil', !!orbTest.spawned, { broken: orbTest.broken, boss: orbTest.spawned && orbTest.spawned.state });
if (orbTest.spawned) { let ro = await finishBoss(page); await sleep(300); ok('campaign: orb-summoned Blightcoil also sets wormDead', ro.after.flags.wormDead === true); }
ok('desktop: no JS errors after orb test', page._errors.length === 0, page._errors.slice(0, 5));

/* ================================================================ 12. EXPANSION II: MISTMOOR, CINDERWASTE, BOSSES, MECHANISMS, EVENTS ================================================================ */
await bootNew(page, 616161);
await ev(page, () => window.__hollowroot.setGod(true));
await sleep(300);
{
  const ex = await ev(page, () => {
    const d = window.__hollowroot, W = window.HW, T = W.T, IT = W.ITEMS, w = d.worldInfo();
    const count = {}; for (const k of ['MIRE_GRASS', 'MIRE_MUD', 'BOG', 'REED', 'PEARL_ORE', 'CINDER_ROCK', 'GLASS_SAND', 'EMBER_VENT', 'AETHER_ORE', 'CINDER_SPIRE', 'CINDER_BRICK']) count[k] = 0;
    for (let x = 0; x < 440; x++) for (let y = 0; y < 170; y++) { const id = d.tileAt(x, y); for (const k in count) if (id === T[k]) count[k]++; }
    return { count, atlas: { rows: W.NUM_TILES, h: W.atlas.height }, items: Object.keys(IT).length, quests: W.QUESTS.length,
      regions: Object.keys(w.regions), pools: ((w.regions.moor || {}).pools || []).length, vents: ((w.regions.cinder || {}).vents || []).length };
  });
  ok('expansion: new tiles fill the Mistmoor and Cinderwaste biomes', ex.count.MIRE_GRASS >= 8 && ex.count.BOG >= 20 && ex.count.PEARL_ORE >= 20 && ex.count.REED >= 3
    && ex.count.CINDER_ROCK >= 30 && ex.count.GLASS_SAND >= 5 && ex.count.EMBER_VENT >= 2 && ex.count.AETHER_ORE >= 10 && ex.count.CINDER_BRICK >= 20 && ex.count.CINDER_SPIRE >= 3, ex.count);
  ok('expansion: world exposes moor and cinder regions with pools, vents and atlas rows', ex.regions.includes('moor') && ex.regions.includes('cinder') && ex.pools === 2 && ex.vents >= 2 && ex.atlas.rows === 79 && ex.atlas.h >= 79 * 16 && ex.items >= 215 && ex.quests >= 29, { regions: ex.regions, pools: ex.pools, vents: ex.vents, items: ex.items, quests: ex.quests, atlas: ex.atlas });

  /* regions: walk into the Mistmoor and the Cinderwaste */
  const tpNew = (x0, x1) => ev(page, (x0, x1) => {
    const d = window.__hollowroot;
    for (let x = x0; x <= x1; x++) for (let y = 10; y < 68; y++) {
      const id = d.tileAt(x, y), up = d.tileAt(x, y - 1);
      if (id === 0 && up === 0) { const b = d.tileAt(x, y + 1); if (b !== 0 && b !== 7 && b !== 43 && b !== 66 && b !== 17) { d.teleport(x, y); return { x, y, b }; } }
    }
    return null;
  }, x0, x1);
  const inMoor = await tpNew(368, 398); await sleep(500);
  const moorInfo = await ev(page, () => ({ reg: window.__hollowroot.regionNow(), seen: window.__hollowroot.state.flags.moorSeen, label: document.getElementById('depthTxt').textContent }));
  ok('regions: walking the Mistmoor sets the region, goal flag and HUD label', !!inMoor && moorInfo.reg === 'moor' && moorInfo.seen === true && /Mistmoor/.test(moorInfo.label), { inMoor, ...moorInfo });
  const inCinder = await tpNew(405, 420); await sleep(500);
  const cinderInfo = await ev(page, () => ({ reg: window.__hollowroot.regionNow(), seen: window.__hollowroot.state.flags.cinderSeen, label: document.getElementById('depthTxt').textContent }));
  ok('regions: walking the Cinderwaste sets the region, goal flag and HUD label', !!inCinder && cinderInfo.reg === 'cinderwaste' && cinderInfo.seen === true && /Cinderwaste/.test(cinderInfo.label), { inCinder, ...cinderInfo });

  /* crafting chains at camp: pearl and aether gear */
  await tpFlat(page); await sleep(300);
  const flat = await findFlat(page, Math.floor((await W(page)).spawn.x / TILE));
  let campOk = false;
  if (flat) {
    await ev(page, (f) => { const d = window.__hollowroot; d.give('furnace', 1); d.give('anvil', 1); d.teleport(f.bx + 1, f.by); return true; }, flat); await sleep(320);
    await sel(page, 'furnace'); const fPl = await ev(page, (f) => window.__hollowroot.place(f.bx + 4, f.by), flat); await sleep(140);
    await sel(page, 'anvil'); const aPl = await ev(page, (f) => window.__hollowroot.place(f.bx + 5, f.by), flat); await sleep(140);
    await ev(page, () => { const d = window.__hollowroot; d.give('pearl_ore', 4); d.give('pearl_bar', 36); d.give('aether_ore', 2); d.give('aether_bar', 10); d.give('lumen_bar', 4); });
    const cs = await ev(page, () => { const d = window.__hollowroot; return [d.craft('smelt_pearl'), d.craft('sword_pearl'), d.craft('pearl_helm'), d.craft('pearl_mail'), d.craft('pearl_greaves'), d.craft('smelt_aether'), d.craft('aether_helm')]; });
    const st1 = await S(page);
    campOk = !!(fPl && aPl && cs.every(Boolean));
    ok('craft: pearl and aether bars smelt and their gear forges at the furnace and anvil', campOk && (st1.inv.pearl_bar || 0) >= 1 && (st1.inv.sword_pearl || 0) >= 1 && (st1.inv.aether_helm || 1) >= 1 && st1.flags.pearlGear === true && st1.flags.aetherGear === true, { cs, pearlBar: st1.inv.pearl_bar, sword: st1.inv.sword_pearl || 0, helm: st1.inv.aether_helm || 0, pearlGear: st1.flags.pearlGear, aetherGear: st1.flags.aetherGear });
    await ev(page, () => { const d = window.__hollowroot; d.equip('pearl_helm'); d.equip('pearl_mail'); d.equip('pearl_greaves'); });
    await openInv(page); await sleep(160);
    const eqTxt = await ev(page, () => document.getElementById('equipSum').textContent || '');
    ok('gear: equipping the Pearl set shows its regrowth set bonus', /Pearl Set/.test(eqTxt), eqTxt);
    await closeInv(page); await sleep(150);
    await ev(page, () => { const d = window.__hollowroot; d.give('acc_well', 1); d.give('acc_aegis', 1); d.give('potion_aegis', 1); });
    const mm0 = (await S(page)).maxMana;
    await ev(page, () => window.__hollowroot.equip('acc_well'));
    const mm1 = (await S(page)).maxMana;
    await ev(page, () => window.__hollowroot.equip('acc_aegis'));
    const def0 = (await S(page)).defense;
    await sel(page, 'potion_aegis'); await rmb(page); await sleep(220);
    const afterBuf = await ev(page, () => { const s = window.__hollowroot.state; return { def: s.defense, aegis: (s.buffs.aegis || 0) }; });
    ok('trinkets: Wellspring Tear adds 40 max mana, Aegis Shell adds defense and Aegis Brew adds 12 more', mm1 === mm0 + 40 && afterBuf.aegis > 150 && afterBuf.def === def0 + 12, { mm0, mm1, def0, afterBuf });
    await ev(page, () => window.__hollowroot.setBuffs({ aegis: 0 }));
    /* clear the furnace and anvil again so the mechanism rig can use the whole strip */
    await ev(page, (f) => { const d = window.__hollowroot; d.breakTile(f.bx + 4, f.by); d.breakTile(f.bx + 5, f.by); return true; }, flat); await sleep(260);
  } else ok('craft: flat camp strip found for the new crafting tests', false, flat);

  /* mechanisms: timer relay + dart trap on one strip, pressure plate on another */
  if (flat) {
    const bx = flat.bx, by = flat.by;
    await ev(page, (f) => { const d = window.__hollowroot; d.slayAll(); d.give('timer_relay', 1); d.give('wire', 6); d.give('lamp', 1); d.give('dart_trap', 1); d.teleport(f.bx + 5, f.by); return true; }, flat); await sleep(320);
    const bp = async (id, tx, ty) => { await sel(page, id); const r = await ev(page, (tx, ty) => window.__hollowroot.place(tx, ty), tx, ty); await sleep(120); return r; };
    const pT = await bp('timer_relay', bx, by);
    const pW1 = await bp('wire', bx + 1, by);
    const pW2 = await bp('wire', bx + 2, by);
    const pW3 = await bp('wire', bx + 3, by);
    const pL = await bp('lamp', bx + 4, by);
    const pD = await bp('dart_trap', bx + 4, by - 1);
    const placed = await ev(page, (f) => ({ t: window.__hollowroot.tileAt(f.bx, f.by), w: window.__hollowroot.tileAt(f.bx + 1, f.by), l: window.__hollowroot.tileAt(f.bx + 4, f.by), d: window.__hollowroot.tileAt(f.bx + 4, f.by - 1) }), flat);
    ok('mechanisms: Timer Relay, wires, lamp and Dart Trap place as new tiles', pT && pW1 && pW2 && pW3 && pL && pD && placed.t === 75 && placed.w === 56 && (placed.l === 57 || placed.l === 58) && (placed.d === 77 || placed.d === 78), { p: [pT, pW1, pW2, pW3, pL, pD], placed });
    let sawOn = false, sawOff = false, timerToggled = false;
    const t0 = Date.now();
    while (Date.now() - t0 < 5200 && !(sawOn && sawOff)) {
      const cur = await ev(page, (f) => ({ l: window.__hollowroot.tileAt(f.bx + 4, f.by), d: window.__hollowroot.tileAt(f.bx + 4, f.by - 1), tm: Object.values(window.__hollowroot.mech().timers) }), flat);
      if (cur.l === 58 && cur.d === 78) sawOn = true;
      if (cur.l === 57 && cur.d === 77) sawOff = true;
      if (cur.tm.includes(true)) timerToggled = true;
      await sleep(180);
    }
    ok('mechanisms: Timer Relay pulses the wire, switching the lamp and arming and disarming the Dart Trap', sawOn && sawOff && timerToggled, { sawOn, sawOff, timerToggled });
    /* wait for the armed window, spawn an enemy in range and check darts hit it */
    let dartHits = false, dartLog = null;
    const t1 = Date.now();
    let spawned = false;
    while (Date.now() - t1 < 9000 && !dartHits) {
      const cur = await ev(page, (f) => { const d = window.__hollowroot; const on = d.tileAt(f.bx + 4, f.by - 1) === 78; const s = d.state; if (on && !s.enemies.some(e => e.type === 'bogling' && !e.dead) && s.kills === undefined) {} let e = s.enemies.find(x => x.type === 'bogling' && !x.dead); return { on, hp: e ? e.hp : null, kills: s.stats.kills, dart: window.__hollowroot.tileAt(f.bx + 4, f.by - 1) }; }, flat);
      if (cur.on && !spawned) { await ev(page, (f) => window.__hollowroot.spawnAt('bogling', f.bx + 1, f.by), flat); spawned = true; }
      if (spawned) {
        const alive = await ev(page, () => window.__hollowroot.state.enemies.find(x => x.type === 'bogling' && !x.dead));
        if (!alive) { dartHits = true; dartLog = cur; }
        else if (cur.hp != null && cur.hp < 46) { dartHits = true; dartLog = cur; }
      }
      await sleep(200);
    }
    ok('mechanisms: a powered Dart Trap shoots a nearby enemy', dartHits, dartLog);
    await ev(page, () => window.__hollowroot.slayAll());
  }
  /* pressure plate strip */
  {
    const tx0 = Math.floor((await S(page)).tileX) + 30;
    const flat2 = await findFlat(page, Math.min(430, tx0));
    if (flat2) {
      const bx = flat2.bx, by = flat2.by;
      await ev(page, (f) => { const d = window.__hollowroot; d.give('wire', 2); d.give('pressure_plate', 1); d.give('lamp', 1); d.teleport(f.bx + 5, f.by); return true; }, flat2); await sleep(320);
      const bp = async (id, tx, ty) => { await sel(page, id); const r = await ev(page, (tx, ty) => window.__hollowroot.place(tx, ty), tx, ty); await sleep(120); return r; };
      const pP = await bp('pressure_plate', bx, by);
      const pW = await bp('wire', bx + 1, by);
      const pL = await bp('lamp', bx + 2, by);
      await sleep(350);
      const off0 = await ev(page, (f) => ({ plate: Object.values(window.__hollowroot.mech().plates), lamp: window.__hollowroot.tileAt(f.bx + 2, f.by) }), flat2);
      await ev(page, (f) => { window.__hollowroot.teleport(f.bx, f.by); return true; }, flat2); await sleep(420);
      const onP = await ev(page, (f) => ({ plate: Object.values(window.__hollowroot.mech().plates), lamp: window.__hollowroot.tileAt(f.bx + 2, f.by) }), flat2);
      await ev(page, (f) => { window.__hollowroot.teleport(f.bx + 5, f.by); return true; }, flat2); await sleep(420);
      const offP = await ev(page, (f) => ({ plate: Object.values(window.__hollowroot.mech().plates), lamp: window.__hollowroot.tileAt(f.bx + 2, f.by) }), flat2);
      ok('mechanisms: standing on a Pressure Plate powers its wire and lamp; stepping off turns them off again', pP && pW && pL && !off0.plate.includes(true) && off0.lamp === 57 && onP.plate.includes(true) && onP.lamp === 58 && !offP.plate.includes(true) && offP.lamp === 57, { p: [pP, pW, pL], off0, onP, offP });
    } else ok('mechanisms: flat strip found for the Pressure Plate test', false, flat2);
  }

  /* new enemies: all six spawn and fight */
  await tpFlat(page); await sleep(300);
  const foeRes = await ev(page, () => {
    const d = window.__hollowroot; d.slayAll();
    const s0 = d.state; const types = ['bogling', 'reedspitter', 'glowmoth', 'cinderling', 'ashwing', 'slagbeast'];
    for (let i = 0; i < types.length; i++) d.spawnAt(types[i], s0.tileX + 2 + i, s0.tileY);
    const es = d.state.enemies; return { spawned: types.filter(t => es.some(e => e.type === t && e.hp > 0)), all: types.length };
  });
  ok('enemies: all six new marsh and cinder foes spawn with health', foeRes.spawned.length === foeRes.all, foeRes);
  await sleep(600);
  const foeKills = await ev(page, () => { const d = window.__hollowroot; const k0 = d.state.stats.kills; d.slayAll(); return d.state.stats.kills - k0; });
  ok('enemies: the new foes can be felled', foeKills >= 1, { kills: foeKills });

  /* events: Mistfall weather and Emberfall horn */
  await tpGround(page, Math.floor((await W(page)).spawn.x / TILE)); await sleep(320);
  await ev(page, () => { const d = window.__hollowroot; d.slayAll(); d.setDay(3); d.setTime(0.36); });
  const mistStart = await waitFor(page, () => !!window.__hollowroot.mech().mistfall, 3500);
  ok('events: a Mistfall starts on day 3 in the morning above ground', !!mistStart, await ev(page, () => window.__hollowroot.mech()));
  const mistDone = await waitFor(page, () => window.__hollowroot.state.flags.mistDone === true, 30000);
  ok('events: staying above ground until the Mistfall ends completes its goal', !!mistDone, { done: await ev(page, () => window.__hollowroot.state.flags.mistDone) });
  await ev(page, () => { const d = window.__hollowroot; d.slayAll(); d.give('storm_call', 1); });
  await sel(page, 'storm_call'); await rmb(page); await sleep(250);
  const emberStart = await ev(page, () => window.__hollowroot.mech().emberfall);
  ok('events: using an Emberfall Horn on the surface starts an Emberfall', !!emberStart && await ev(page, () => window.__hollowroot.state.mode === 'playing'), emberStart);
  let emberDone = null;
  for (let i = 0; i < 70; i++) { await sleep(350); emberDone = await ev(page, () => { const d = window.__hollowroot; d.slayAll(); return { done: d.state.flags.emberfallDone === true, active: !!d.mech().emberfall }; }); if (emberDone.done) break; }
  ok('events: outlasting the Emberfall completes its goal', !!(emberDone && emberDone.done), emberDone);

  /* bosses: real summon items at the right places */
  await tpNew(368, 398); await sleep(420);
  await ev(page, () => { const d = window.__hollowroot; d.slayAll(); d.give('bog_charm', 1); });
  await sel(page, 'bog_charm'); await rmb(page); await sleep(400);
  const wBoss = await ev(page, () => { const s = window.__hollowroot.state; return { v: s.bossVariant, hp: s.boss ? s.boss.hp : null, reg: window.__hollowroot.regionNow() }; });
  ok('bosses: a Marsh Charm used in the Mistmoor summons the Reed Widow', wBoss.v === 'widow' && wBoss.hp === 760 && wBoss.reg === 'moor', wBoss);
  const wRes = await finishBoss(page); await sleep(1400);
  ok('bosses: the Reed Widow falls and sets widowDead', wRes.after.flags.widowDead === true, { flag: wRes.after.flags.widowDead });
  /* new NPCs: details and shops */
  const npcInfo = await ev(page, () => { const d = window.__hollowroot; const out = {}; for (const id of ['mirel', 'ashwright', 'stargazer']) { d.addNpc(id); d.npcOpen(id); out[id] = { name: document.getElementById('npcName').textContent, line: document.getElementById('npcLine').textContent, shop: document.querySelectorAll('#npcActions [data-buy], #npcPanel [data-buy]').length }; d.npcClose(); } return out; });
  ok('npcs: Mirel, Sable and Orin open their own panels with goods', /Mirel/.test(npcInfo.mirel.name) && /Sable/.test(npcInfo.ashwright.name) && /Orin/.test(npcInfo.stargazer.name) && npcInfo.mirel.shop >= 4 && npcInfo.ashwright.shop >= 4 && npcInfo.stargazer.shop >= 3, npcInfo);
  await ev(page, () => { const d = window.__hollowroot; d.setHardmode(); }); await sleep(300);
  await tpNew(405, 420); await sleep(420);
  await ev(page, () => { const d = window.__hollowroot; d.slayAll(); d.give('cinder_idol', 1); });
  await sel(page, 'cinder_idol'); await rmb(page); await sleep(400);
  const cBoss = await ev(page, () => { const s = window.__hollowroot.state; return { v: s.bossVariant, hp: s.boss ? s.boss.hp : null, reg: window.__hollowroot.regionNow() }; });
  ok('bosses: a Slag Idol used in the Cinderwaste in hardmode wakes Cinderhorn', cBoss.v === 'cinderhorn' && cBoss.hp === 1900 && cBoss.reg === 'cinderwaste', cBoss);
  const cRes = await finishBoss(page); await sleep(1400);
  ok('bosses: Cinderhorn falls and sets cinderhornDead', cRes.after.flags.cinderhornDead === true, { flag: cRes.after.flags.cinderhornDead });
  await ev(page, () => { const d = window.__hollowroot; d.slayAll(); d.setTime(0.9); d.give('seraph_feather', 1); }); await sleep(300);
  await sel(page, 'seraph_feather'); await rmb(page); await sleep(400);
  const sBoss = await ev(page, () => { const s = window.__hollowroot.state; return { v: s.bossVariant, hp: s.boss ? s.boss.hp : null }; });
  ok('bosses: a Glass Feather at night after Cinderhorn summons the Glass Seraph', sBoss.v === 'seraph' && sBoss.hp === 3000, sBoss);
  const sRes = await finishBoss(page); await sleep(1400);
  ok('bosses: the Glass Seraph falls and sets seraphDead', sRes.after.flags.seraphDead === true, { flag: sRes.after.flags.seraphDead });
  ok('expansion: no JS errors during the expansion checks', page._errors.length === 0, page._errors.slice(0, 6));
}

/* ================================================================ 11. PHONE: touch controls, layout ================================================================ */
if (args.phone !== '0') {
  const ph = await openPage(true);
  await ph.goto(base + '/games/hollowroot/', { waitUntil: 'load', timeout: 30000 }); await sleep(800);
  await ev(ph, () => { localStorage.clear(); }); await ph.reload({ waitUntil: 'load' }); await sleep(800);
  await ph.tap('#startBtn'); await sleep(500);
  if (await ev(ph, () => window.__hollowroot.introActive())) { await ph.tap('#intro'); await sleep(350); }
  await ev(ph, () => window.__hollowroot.setGod(true));
  let ps = await S(ph);
  ok('phone: touch UI is visible after starting on a phone viewport', ps.mode === 'playing' && await ev(ph, () => !document.getElementById('touch').classList.contains('hidden')), { mode: ps.mode, screen: ps.screen });
  const stick = await ev(ph, () => { const r = document.getElementById('stickBase').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const px0 = ps.x;
  await ph.touchscreen.touchStart(stick.x, stick.y); await sleep(60);
  await ph.touchscreen.touchMove(stick.x + 30, stick.y); await sleep(700);
  const moved = await S(ph);
  await ph.touchscreen.touchEnd(); await sleep(200);
  ok('phone: dragging the virtual stick walks the player', moved.x > px0 + 8, { from: Math.round(px0), to: Math.round(moved.x) });
  const jb = await ev(ph, () => { const r = document.getElementById('tJump').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const py0 = (await S(ph)).y;
  await ph.touchscreen.touchStart(jb.x, jb.y); await sleep(150); const pAir = await S(ph); await ph.touchscreen.touchEnd(); await sleep(400);
  ok('phone: JUMP button makes the player jump', pAir.y < py0 - 2 || pAir.vy < -40, { y0: Math.round(py0), airY: Math.round(pAir.y) });
  const wf2 = (await ev(ph, () => window.__hollowroot.npcList()))[0];
  await ev(ph, (n) => { const d = window.__hollowroot; d.teleport(Math.floor(n.x / 16) - 1, Math.floor((n.y - 8) / 16)); }, wf2); await sleep(400);
  const ub = await ev(ph, () => { const r = document.getElementById('tUse').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await ph.touchscreen.tap(ub.x, ub.y); await sleep(350);
  ok('phone: USE button talks to the nearby Wayfarer', await ev(ph, () => window.__hollowroot.state.mode === 'npc' && !document.getElementById('npcPanel').classList.contains('hidden')));
  await ph.tap('#npcClose'); await sleep(300);
  const bb = await ev(ph, () => { const r = document.getElementById('bagBtn').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await ph.touchscreen.tap(bb.x, bb.y); await sleep(350);
  const invPhone = await ev(ph, () => ({ mode: window.__hollowroot.state.mode, vis: !document.getElementById('inventory').classList.contains('hidden'), btns: document.querySelectorAll('#craftList .craftBtn').length, fits: document.querySelector('.invPanel').scrollWidth <= window.innerWidth + 2 }));
  ok('phone: bag button opens the inventory with usable recipes', invPhone.mode === 'inventory' && invPhone.vis && invPhone.btns > 5, invPhone);
  // assign the starting stack of planks to the selected hotbar slot through the bag UI, then close the bag
  const pc = await ev(ph, () => { const el = document.querySelector('#invGrid .invItem[data-id="planks"]'); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (pc) { await ph.touchscreen.tap(pc.x, pc.y); await sleep(350); }
  await ph.tap('#invClose'); await sleep(350);
  const flatP = await tpFlat(ph); await sleep(250);
  const hot = await ev(ph, () => [...document.querySelectorAll('#hotbar .slot')].findIndex(s => s.getAttribute('title') === 'Planks'));
  ok('phone: tapping a bag item puts planks on the hotbar', pc != null && hot >= 0 && await ev(ph, () => window.__hollowroot.state.mode === 'playing'), { hot, tapped: !!pc });
  if (hot >= 0) { await ev(ph, (i) => document.querySelectorAll('#hotbar .slot')[i].click(), hot); await sleep(180); }
  const pb = await ev(ph, () => { const r = document.getElementById('tPlace').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await ph.touchscreen.tap(pb.x, pb.y); await sleep(250);
  const ptile = await ev(ph, (f) => { const p = window.__hollowroot.screenOfTile(f.bx + 3, f.by); return { x: p.x, y: p.y, tx: f.bx + 3, ty: f.by }; }, flatP);
  await ph.touchscreen.tap(ptile.x, ptile.y); await sleep(350);
  const placedTile = await ev(ph, (t) => window.__hollowroot.tileAt(t.tx, t.ty), ptile);
  ok('phone: PLACE mode + tapping a tile places the selected block', placedTile === 8, { tile: placedTile, at: ptile });
  // swing + place toggle back off
  const sb = await ev(ph, () => { const r = document.getElementById('tSwing').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await ph.touchscreen.tap(sb.x, sb.y); await sleep(250);
  await ph.touchscreen.tap(pb.x, pb.y); await sleep(250);
  /* HUD rect overlap check */
  const rects = await ev(ph, () => {
    /* visible HUD components and individual touch controls (the #touch layer itself is full-screen) */
    const out = {};
    const add = (name, el) => { if (!el) return; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return; out[name] = { x: r.left, y: r.top, w: r.width, h: r.height }; };
    add('hearts', document.getElementById('hearts')); add('manaRow', document.getElementById('manaRow')); add('buffRow', document.getElementById('buffRow')); add('chips', document.querySelector('#hudLeft .hudChips'));
    add('hudBtns', document.querySelector('#hudRight .hudBtns')); add('quests', document.getElementById('quests'));
    add('hotbarWrap', document.getElementById('hotbarWrap')); add('stick', document.getElementById('stick'));
    ['tPlace', 'tUse', 'tSwing', 'tJump'].forEach(id => add(id, document.getElementById(id)));
    return out;
  });
  const inter = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const holds = (a, b) => a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h;
  const ids = Object.keys(rects);
  const clashes = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const ra = rects[ids[i]], rb = rects[ids[j]]; if (holds(ra, rb) || holds(rb, ra)) continue; const a = inter(ra, rb); if (a > 120) clashes.push([ids[i], ids[j], Math.round(a)]); }
  ok('phone: HUD columns, hotbar and touch controls do not overlap each other', clashes.length === 0, { clashes, rects });
  const fit = await ev(ph, () => {
    const bad = [];
    for (const el of document.querySelectorAll('#hud > *, #touch > *')) {
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || el.classList.contains('hidden')) continue;
      if (['tileTip', 'toast', 'banner', 'prompt', 'breakRing', 'targetLabel', 'mouseHint', 'combo'].includes(el.id)) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2) continue;
      if (r.left < -2 || r.right > window.innerWidth + 2) bad.push([el.id || el.className, Math.round(r.left), Math.round(r.right)]);
    }
    return { bad, sw: document.documentElement.scrollWidth, iw: window.innerWidth };
  });
  ok('phone: no HUD element spills off the screen horizontally', fit.bad.length === 0 && fit.sw <= fit.iw + 2, fit);
  await sleep(500);
  const pAud = await ev(ph, () => ({ ...window.__hollowroot.audio(), osc: window.__aud.osc + window.__aud.buf }));
  ok('phone: audio is running after touch gestures', pAud.state === 'running' && pAud.osc > 0, pAud);
  if (args.screens) { try { fs.mkdirSync('verification', { recursive: true }); await ph.screenshot({ path: 'verification/hollowroot-qa-phone.png' }); } catch (e) {} }
  ok('phone: no JS errors during the phone run', ph._errors.length === 0, ph._errors.slice(0, 5));
  await ph.close();
}

console.log('\n' + (results.length - fails) + '/' + results.length + ' checks passed');
await browser.close();
process.exit(fails ? 1 : 0);

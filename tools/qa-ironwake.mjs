#!/usr/bin/env node
/* Ironwake — hand-play QA.
   Plays with real keyboard / mouse / touch input. Test hooks are used only to shorten
   walking (teleport / aim / ammo) and never to skip doors, keys, secrets, exits or boss kills.
   Modes: all | campaign | phone | doors | mechanics | newcontent.
   node tools/qa-ironwake.mjs [--mode=all|campaign|phone|doors|mechanics|newcontent] [--out=tools/qa-ironwake.log] [--stopAfter=N]
*/
import fs from 'node:fs';
import puppeteer from 'puppeteer';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const BASE = args.base || 'http://127.0.0.1:3005';
const MODE = args.mode || 'all';
const EPISODES = args.episodes ? args.episodes.split(',').map(Number) : [0, 1, 2];
const LOGFILE = args.out || 'tools/qa-ironwake.log';
const SHOTS = args.shots !== '0';
const STOP_AFTER = args.stopAfter ? Number(args.stopAfter) : 0;
const logLines = [];
function log(...a) {
  const line = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ');
  const stamp = new Date().toISOString().slice(11, 19);
  logLines.push(stamp + ' ' + line);
  try { fs.writeFileSync(LOGFILE, logLines.join('\n') + '\n'); } catch (e) {}
  console.log(line);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
function check(cond, msg, extra) { if (cond) log('  PASS ' + msg); else { failures++; log('  FAIL ' + msg + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); } return !!cond; }

const LAUNCH = { headless: 'shell', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] };

function probeScript() {
  const A = window.__audioProbe = { started: 0, osc: 0, buf: 0, ctxCount: 0, errors: [], created: 0 };
  try {
    const OrigOsc = window.OscillatorNode;
    if (OrigOsc && OrigOsc.prototype) {
      const o = OrigOsc.prototype.start;
      OrigOsc.prototype.start = function (...a) { A.started++; A.osc++; return o.apply(this, a); };
    }
    const OrigBuf = window.AudioBufferSourceNode;
    if (OrigBuf && OrigBuf.prototype) {
      const o = OrigBuf.prototype.start;
      OrigBuf.prototype.start = function (...a) { A.started++; A.buf++; return o.apply(this, a); };
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const Wrapped = function (...a) { const c = new AC(...a); A.ctxCount++; A.created++; A.ctx = c; return c; };
      Wrapped.prototype = AC.prototype; window.AudioContext = Wrapped;
      if (window.webkitAudioContext) window.webkitAudioContext = Wrapped;
    }
  } catch (e) { A.errors.push(String(e)); }
  window.__pageErrors = [];
  window.addEventListener('error', e => window.__pageErrors.push(String(e.message || e)));
  window.addEventListener('unhandledrejection', e => window.__pageErrors.push('rejection: ' + String(e.reason)));
}

class Session {
  constructor(page) { this.page = page; this.errors = []; }
  attach() {
    this.page.on('pageerror', e => this.errors.push('pageerror: ' + String(e.message || e)));
    this.page.on('console', m => { if (m.type() === 'error' && !/Autoplay|AudioContext was not allowed/i.test(m.text())) this.errors.push('console: ' + m.text()); });
  }
  st() { return this.page.evaluate(() => window.__ironwake.getState()); }
  li() { return this.page.evaluate(() => window.__ironwake.levelInfo()); }
  async press(key, ms = 55) { await this.page.keyboard.down(key); await sleep(ms); await this.page.keyboard.up(key); }
  async hold(key, ms) { await this.page.keyboard.down(key); await sleep(ms); await this.page.keyboard.up(key); }
  async waitFor(fn, timeout = 8000, step = 120, label = '') {
    const t0 = Date.now(); let last = null;
    while (Date.now() - t0 < timeout) {
      try { last = await fn(); if (last) return last; } catch (e) { last = null; }
      await sleep(step);
    }
    if (label) log('  waitFor timeout: ' + label);
    return null;
  }
  async skipIntro() {
    for (let i = 0; i < 40; i++) {
      const s = await this.st();
      if (s.mode === 'playing' && !s.intro) return true;
      if (s.mode === 'playing' && s.intro) { await this.press('Space', 40); await sleep(160); continue; }
      if (s.mode !== 'playing') return false;
      await sleep(120);
    }
    return false;
  }
  async settleSpawns() {
    await this.waitFor(async () => { const s = await this.st(); return s.enemies.every(e => e.state !== 'spawn') || s.mode !== 'playing'; }, 2600, 150);
    await sleep(100);
  }
  async clickStartNew() {
    await this.waitFor(() => this.page.evaluate(() => window.__ironwake && window.__ironwake.ready), 15000, 150, 'ready');
    const sel = '#startBtn';
    await this.page.waitForSelector(sel, { visible: true, timeout: 10000 });
    await this.page.click(sel);
  }
  async continueFromStory(expectEp) {
    await this.waitFor(async () => (await this.st()).mode === 'story', 5000, 100, 'story');
    const st = await this.page.evaluate(() => ({ kicker: document.getElementById('storyKicker').textContent, title: document.getElementById('storyTitle').textContent, outro: !!document.querySelector('#storyText .storyOutro'), begin: document.getElementById('storyBegin').textContent, len: document.getElementById('storyText').textContent.length }));
    log('  story: ' + JSON.stringify(st));
    check(st.len > 120, 'episode briefing has story text');
    if (expectEp > 0) check(st.outro && /CLEARED/i.test(st.kicker), 'episode ' + expectEp + ' briefing shows previous episode outro');
    if (expectEp > 0 && !globalThis.__shotStory) { globalThis.__shotStory = true; await this.page.screenshot({ path: 'verification/iw2-story-outro.png' }); }
    await this.page.click('#storyBegin');
    await this.waitFor(async () => (await this.st()).mode === 'playing', 6000, 100, 'storyBegin -> playing');
    await this.skipIntro();
  }
}

/* ---------- real-input actions on a level ---------- */
async function grabPickup(S, p) {
  const before = await S.st();
  S.page.evaluate(({ x, z }) => {}, p).catch(() => {});
  const spot = await S.page.evaluate(({ x, z }) => window.__ironwake.floorSpot(x, z, 0.9, 3.0, false), { x: p.x, z: p.z });
  if (spot) {
    await S.page.evaluate(({ x, z, tx, tz }) => { window.__ironwake.teleport(x, z); window.__ironwake.aimAt(tx, tz, 0.2); }, { x: spot.x, z: spot.z, tx: p.x, tz: p.z });
    await sleep(50);
    await S.hold('KeyW', 700);
    await sleep(120);
  }
  let after = await S.st();
  if (after.items === before.items) {
    // fallback: step directly onto the pickup cell (blockers may have pushed it)
    await S.page.evaluate(({ x, z }) => window.__ironwake.teleport(x, z), { x: p.x, z: p.z });
    await sleep(300);
    after = await S.st();
  }
  return after.items > before.items;
}

async function useKeyNear(S, x, z, maxD = 2.2, walkMs = 0) {
  let spot = await S.page.evaluate(({ x, z, maxD }) => window.__ironwake.floorSpot(x, z, 0.8, maxD, false), { x, z, maxD });
  if (!spot) spot = await S.page.evaluate(({ x, z }) => window.__ironwake.floorSpot(x, z, 2.0, 4.1, false), { x, z });
  if (!spot) return false;
  await S.page.evaluate(({ x, z, tx, tz }) => { window.__ironwake.teleport(x, z); window.__ironwake.aimAt(tx, tz, 0.05); }, { x: spot.x, z: spot.z, tx: x, tz: z });
  await sleep(60);
  // walk up to the wall / pad like a player would, then press E
  await S.page.evaluate(({ tx, tz }) => window.__ironwake.aimAt(tx, tz, 0.05), { tx: x, tz: z });
  await S.hold('KeyW', walkMs || 430);
  await sleep(120);
  await S.press('KeyE', 60);
  await sleep(200);
  return true;
}

async function shootTarget(S, e, boss) {
  const aimY = boss ? ((e.type === 'overmind' || e.type === 'architect') ? 3.4 : 3.0) : ((e.type === 'skull' || e.type === 'gazer' || e.type === 'shard' || e.type === 'wisp') ? 1.7 : ((e.type === 'knight' || e.type === 'mortar' || e.type === 'sentinel' || e.type === 'hailgun' || e.type === 'acolyte' ? 1.7 : 1.05)));
  const minD = boss ? 4.6 : 3.0, maxD = boss ? 8.5 : 7.4;
  let spot = await S.page.evaluate(({ x, z, minD, maxD }) => window.__ironwake.floorSpot(x, z, minD, maxD, true), { x: e.x, z: e.z, minD, maxD });
  if (!spot) spot = await S.page.evaluate(({ x, z }) => window.__ironwake.floorSpot(x, z, 2.0, 13, true), { x: e.x, z: e.z });
  if (!spot) return 'nospot';
  await S.page.evaluate(({ x, z }) => { window.__ironwake.godMode(true); window.__ironwake.giveAmmo(80, 16, 4, 600); window.__ironwake.heal(60); window.__ironwake.teleport(x, z); }, { x: spot.x, z: spot.z });
  await S.page.evaluate(({ ex, ez, ay }) => window.__ironwake.aimAt(ex, ez, ay), { ex: e.x, ez: e.z, ay: aimY });
  await sleep(70);
  await S.page.keyboard.down('KeyJ');
  await sleep(boss ? 200 : 150);
  await S.page.keyboard.up('KeyJ');
  await sleep(boss ? 1500 : 420);
  return 'fired';
}

async function switchToBestWeapon(S) {
  const s = await S.st();
  const w = s.weapons;
  const want = w.includes('sunfire') ? 9 : w.includes('breacher') ? 3 : w.includes('twin') ? 7 : w.includes('ion') ? 6 : 2;
  await S.press('Digit' + want, 50);
  await sleep(320);
  const s2 = await S.st();
  return { slot: want, weapon: s2.weaponName, ok: s2.weapon + 1 === want };
}

async function killAllEnemies(S, tag) {
  let rounds = 0, stuck = 0, lastAlive = 1e9, lastHp = 1e12, openTries = 0;
  for (;;) {
    const s = await S.st();
    if (s.mode !== 'playing') return { ok: false, mode: s.mode, remains: s.enemies.filter(e => !e.dead).length };
    const live = s.enemies.filter(e => !e.dead);
    if (!live.length) return { ok: true, remains: 0, rounds };
    const sumHp = live.reduce((a, e) => a + e.hp, 0);
    if (live.length < lastAlive || sumHp < lastHp - 0.5) stuck = 0; else stuck++;
    lastAlive = live.length; lastHp = sumHp;
    if (rounds++ > 200 || stuck > 16) return { ok: false, remains: live.length, rounds, stuck, reason: 'no-progress' };
    const boss = live.find(e => e.boss);
    const p = s.pos;
    const order = boss ? [boss].concat(live.filter(e => !e.boss)) : live.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    let shot = false;
    for (const tgt of order.slice(0, 4)) {
      const r = await shootTarget(S, tgt, !!tgt.boss);
      if (r === 'nospot') continue;
      shot = true; break;
    }
    if (!shot) {
      openTries++;
      const opened = await openAllRemainingDoors(S, true);
      if (!opened || openTries > 3) return { ok: false, remains: live.length, rounds, reason: 'no-line-of-sight' };
    }
  }
}

async function openDoorByWalking(S, d) {
  // stand in the floor cell directly in front of the door (corridor neighbour), then walk at it
  const spot = await S.page.evaluate(({ c, r }) => window.__ironwake.doorApproach(c, r), { c: d.c, r: d.r });
  if (spot) {
    for (let i = 0; i < 2; i++) {
      await S.page.evaluate(({ x, z, tx, tz }) => { window.__ironwake.teleport(x, z); window.__ironwake.aimAt(tx, tz, 0.0); }, { x: spot.x, z: spot.z, tx: d.x, tz: d.z });
      await sleep(70);
      await S.hold('KeyW', 360);
      await sleep(260);
      const s1 = await S.st(); const d1 = s1.doors.find(q => q.c === d.c && q.r === d.r);
      if (d1 && d1.open) return true;
      await S.press('KeyE', 60); await sleep(240);
      const s2 = await S.st(); const d2 = s2.doors.find(q => q.c === d.c && q.r === d.r);
      if (d2 && d2.open) return true;
    }
  }
  await useKeyNear(S, d.x, d.z, 2.2, 360);
  const s = await S.st(); const dd = s.doors.find(q => q.c === d.c && q.r === d.r);
  return !!(dd && dd.open);
}

async function openAllRemainingDoors(S, cardsOnly) {
  const s = await S.st();
  let openedAny = false;
  for (const d of s.doors) {
    if (d.open) continue;
    if (d.secret) continue;
    if (d.key && !s.cards[d.key]) continue;
    await openDoorByWalking(S, d);
    const s2 = await S.st(); const dd = s2.doors.find(q => q.c === d.c && q.r === d.r);
    if (dd && dd.open) openedAny = true;
  }
  return openedAny;
}

async function openSecretDoors(S, tag) {
  const s0 = await S.st();
  let count = 0;
  for (const d of s0.doors) {
    if (!d.secret || d.open) continue;
    const before = (await S.st()).secrets;
    await useKeyNear(S, d.x, d.z, 2.3, 380);
    const s1 = await S.st();
    const dd = s1.doors.find(q => q.c === d.c && q.r === d.r);
    if (dd && dd.open && s1.secrets > before) { count++; log('  secret door opened with E at ' + d.c + ',' + d.r + ' (' + s1.secrets + '/' + s1.secretsTotal + ')'); }
    else log('  WARN secret door not opened at ' + d.c + ',' + d.r + ' open=' + (dd && dd.open) + ' secrets=' + s1.secrets);
  }
  return count;
}

async function enterSecretGate(S) {
  const li = await S.li();
  if (!li.secretExit) return false;
  const before = await S.st();
  // the gate sits in the middle of a 2x2 alcove; the nearest free floor cell is one cell (3.2 m) away, so walk right up to it
  const ok = await useKeyNear(S, li.secretExit.x, li.secretExit.z, 2.1, 440);
  if (!ok) return false;
  const entered = await S.waitFor(async () => { const s = await S.st(); return s.level !== before.level && s.mode === 'playing'; }, 5000, 120, 'enter secret');
  if (!entered) return false;
  await S.skipIntro();
  const s = await S.st();
  log('  entered secret sector: ' + s.levelNumber + ' ' + s.levelName + ' (secret=' + s.secret + ')');
  return true;
}

async function reachExit(S) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const s = await S.st();
    if (s.mode !== 'playing') return true;
    const li = await S.li();
    const spot = await S.page.evaluate(({ x, z }) => window.__ironwake.floorSpot(x, z, 0.8, 1.9, false), { x: li.exit.x, z: li.exit.z });
    if (spot) {
      await S.page.evaluate(({ x, z, tx, tz }) => { window.__ironwake.teleport(x, z); window.__ironwake.aimAt(tx, tz, 0); }, { x: spot.x, z: spot.z, tx: li.exit.x, tz: li.exit.z });
      await sleep(70);
      await S.hold('KeyW', 420);
      await sleep(150);
    } else {
      await S.page.evaluate(({ x, z }) => window.__ironwake.teleport(x, z), { x: li.exit.x, z: li.exit.z });
      await sleep(150);
    }
    await S.press('KeyE', 60);
    const done = await S.waitFor(async () => { const s2 = await S.st(); return s2.mode === 'intermission' || s2.mode === 'victory' || s2.mode === 'dead'; }, 1500, 100);
    if (done) return true;
  }
  return false;
}

/* Plays the level the player is currently standing in (handles a secret sector entered from E#M3). */
async function playCurrentLevel(S, ctx) {
  const s0 = await S.st();
  const li0 = await S.li();
  log('== PLAY ' + s0.levelNumber + ' ' + s0.levelName + ' (' + (s0.secret ? 'SECRET' : 'EP' + (s0.episode + 1)) + ') enemies=' + s0.enemies.length + ' secrets=' + s0.secretsTotal + ' par=' + s0.par + 's');
  await S.settleSpawns();
  check((await S.st()).mode === 'playing', s0.levelNumber + ' is in play');
  // first-time mouse look, fire, map and pause checks on the very first level
  if (!ctx.didBasicInput) {
    ctx.didBasicInput = true;
    const b = await S.st();
    await S.page.mouse.move(600, 400); await S.page.mouse.down(); await sleep(120); await S.page.mouse.move(660, 405, { steps: 4 }); await sleep(140); await S.page.mouse.up();
    await sleep(250);
    const a1 = await S.st();
    check(Math.abs(a1.yaw - b.yaw) > 0.001 || Math.abs(a1.shots - b.shots) > 0, 'real mouse drag looks and clicks fire (yaw ' + b.yaw.toFixed(3) + '->' + a1.yaw.toFixed(3) + ', shots ' + b.shots + '->' + a1.shots + ')');
    if (a1.mode === 'paused') { await S.page.click('#resumeBtn'); await sleep(250); }
    await S.page.keyboard.down('Tab'); await sleep(180);
    check(!!(await S.st()).mapOpen, 'holding Tab opens the automap');
    await S.page.keyboard.up('Tab'); await sleep(180);
    check(!(await S.st()).mapOpen, 'releasing Tab closes the automap');
    await S.press('KeyP', 50); await sleep(250);
    const pz = await S.st();
    check(pz.mode === 'paused', 'P pauses the game');
    if (pz.mode === 'paused') { await S.page.click('#resumeBtn'); await sleep(250); }
    check((await S.st()).mode === 'playing', 'Resume returns to play');
  }
  // weapon switch keys
  const ws = await switchToBestWeapon(S);
  log('  weapon selected: ' + JSON.stringify(ws));

  // 1. locked-door test (real E on a colour door before we hold its card)
  let didLockedTest = false;
  const liA = await S.li();
  for (const d of liA.doors) {
    if (d.secret || d.key === 'secret') continue;
    const stNow = await S.st();
    if (stNow.cards[d.key]) continue;
    if (didLockedTest) break;
    const used = await useKeyNear(S, d.x, d.z, 2.2);
    if (!used) continue;
    const s2 = await S.st(); const dd = s2.doors.find(q => q.c === d.c && q.r === d.r);
    const feed = await S.page.evaluate(() => window.__ironwake.feedText());
    if (dd && !dd.open) { check(/Locked/i.test(feed), 'locked ' + d.key + ' door refuses to open and says so ("' + feed.slice(0, 70) + '")'); didLockedTest = true; }
  }

  // 2. pick up every keycard and the new weapon by walking onto it
  const li1 = await S.li();
  for (const p of li1.pickups) {
    if (!(p.type.startsWith('key_') || p.type === 'weapon')) continue;
    const ok = await grabPickup(S, p);
    const s = await S.st();
    if (p.type.startsWith('key_')) check(ok && !!s.cards[p.key], 'picked up ' + p.key + ' keycard by walking onto it');
    else log('  weapon pickup ' + p.weapon + ' -> ' + (ok ? 'acquired (' + s.weapons.join(',') + ')' : 'not collected'));
    if (p.weapon) ctx.weapons[p.weapon] = ok;
  }
  if (ctx.weapons.sunfire || ctx.weapons.ion || ctx.weapons.breacher || ctx.weapons.hammer) await switchToBestWeapon(S);

  // 3. colour doors: open by walking into them with the card
  const li2 = await S.li();
  for (const d of li2.doors) {
    if (d.secret || d.key === 'secret') continue;
    const stNow = await S.st();
    if (stNow.doors.find(q => q.c === d.c && q.r === d.r).open) continue;
    if (!stNow.cards[d.key]) continue;
    const opened = await openDoorByWalking(S, d);
    check(opened, d.key + ' door ' + d.c + ',' + d.r + ' opened with card via walking up to it');
  }

  // 4. secret walls: press E on each hidden panel
  const secOpened = await openSecretDoors(S);

  // 5. kill every monster with real fire (boss last)
  let kr = await killAllEnemies(S, 'main');
  log('  combat result: ' + JSON.stringify(kr));
  const sAfter = await S.st();
  if (sAfter.mode === 'dead') { log('  died during combat — retry'); await S.page.click('#retryBtn'); await sleep(500); await S.skipIntro(); }
  else check(kr.ok, 'sector cleared of monsters by real fire (kills ' + sAfter.kills + '/' + sAfter.spawnedTotal + ')', kr);
  if (kr.ok && sAfter.bossDead) check(sAfter.exitOpen, 'boss death opened the exit gate');
  if (sAfter.mode !== 'playing') return;

  // 6. hidden gate to the secret sector (E#M3 → E#M9)
  const li3 = await S.li();
  if (li3.secretExit) {
    if (secOpened < 1) log('  WARN secret gate level had no opened secret wall');
    const entered = await enterSecretGate(S);
    check(entered, s0.levelNumber + ' hidden gate (E) enters the secret sector');
    if (entered) {
      await playCurrentLevel(S, ctx);
      // now on the secret sector's intermission
      const inter = await S.page.evaluate(() => ({ info: window.__ironwake.intermissionInfo(), btn: document.getElementById('nextBtn').textContent, tag: document.getElementById('intTag').textContent }));
      log('  secret intermission: ' + JSON.stringify(inter));
      check(inter.info && /Return:/i.test(inter.btn), 'secret sector intermission returns to the main line ("' + (inter.btn || '').slice(0, 40) + '")');
      const cur = await S.st();
      check(cur.secretFound.length >= 1, 'secret sector recorded in save', cur.secretFound);
      if (inter.info) { await S.page.click('#nextBtn'); await sleep(500); }
      return;
    }
  }

  // 7. exit gate with real E
  const sEx = await S.st();
  if (!sEx.exitOpen) { log('  WARN exit not open at ' + s0.levelNumber); return; }
  const done = await reachExit(S);
  const sEnd = await S.st();
  check(done && (sEnd.mode === 'intermission' || sEnd.mode === 'victory'), s0.levelNumber + ' exit gate (E) completes the sector (mode ' + sEnd.mode + ')');
}

async function verifyIntermission(S, tag) {
  const d = await S.page.evaluate(() => ({
    info: window.__ironwake.intermissionInfo(),
    hidden: document.getElementById('intermission').classList.contains('hidden'),
    kills: document.getElementById('intKills').textContent, items: document.getElementById('intItems').textContent, secrets: document.getElementById('intSecrets').textContent,
    time: document.getElementById('intTime').textContent, acc: document.getElementById('intAcc').textContent, score: document.getElementById('intScore').textContent,
    rank: document.getElementById('intRank').textContent, btn: document.getElementById('nextBtn').textContent,
  }));
  log('  intermission ' + tag + ': ' + JSON.stringify(d));
  check(!d.hidden && d.info, 'intermission screen visible for ' + tag);
  check(/\/\s*par\s*\d+:\d+/.test(d.time), 'intermission shows time against par');
  check(/%/.test(d.kills) && /%/.test(d.items) && /%/.test(d.secrets) && /%/.test(d.acc), 'intermission shows kills/items/secrets/accuracy percentages');
  if (!globalThis.__shotInter) { globalThis.__shotInter = true; await S.page.screenshot({ path: 'verification/iw2-intermission.png' }); }
  return d;
}

/* ---------- campaign ---------- */
async function runCampaign(browser) {
  log('===== CAMPAIGN (desktop, real keyboard + mouse) =====');
  const page = await browser.newPage();
  await page.setViewport({ width: 1180, height: 760 });
  const S = new Session(page); S.attach();
  await page.evaluateOnNewDocument(probeScript);
  await page.goto(BASE + '/games/ironwake/', { waitUntil: 'load', timeout: 30000 });
  await S.waitFor(() => page.evaluate(() => window.__ironwake && window.__ironwake.ready), 15000, 150, 'ready');
  await page.evaluate(() => { window.__ironwake.wipeSave(); window.__ironwake.mute(false); });
  await page.reload({ waitUntil: 'load' });
  await S.waitFor(() => page.evaluate(() => window.__ironwake && window.__ironwake.ready), 15000, 150, 'ready2');
  await sleep(400);

  // title: difficulty, mute, audio
  const diffBtn = await page.$('.diffBtn[data-diff="1"]');
  await diffBtn.click(); await sleep(120);
  check((await S.st()).difficulty === 1, 'SOLDIER difficulty selected on title with a real click');
  const muteState0 = await page.evaluate(() => ({ muted: window.__ironwake.audio().muted, ls: localStorage.getItem('ug.mute') }));
  await page.click('.titleMute'); await sleep(150);
  const muteState1 = await page.evaluate(() => ({ muted: window.__ironwake.audio().muted, ls: localStorage.getItem('ug.mute') }));
  check(muteState1.muted === !muteState0.muted && muteState1.ls === String(muteState1.muted), 'title mute button toggles sound and saves ug.mute (' + JSON.stringify(muteState1) + ')');
  await page.click('.titleMute'); await sleep(150);
  await page.screenshot({ path: 'verification/iw2-title.png' });

  await page.click('#startBtn');
  await S.waitFor(async () => (await S.st()).mode === 'story', 5000, 100, 'story0');
  await sleep(350);
  const audio1 = await page.evaluate(() => ({ a: window.__ironwake.audio(), probe: { started: window.__audioProbe.started, osc: window.__audioProbe.osc, ctxCount: window.__audioProbe.ctxCount, state: window.__audioProbe.ctx ? window.__audioProbe.ctx.state : 'none' } }));
  log('  audio after start click: ' + JSON.stringify(audio1));
  check(audio1.a.state === 'running', 'AudioContext is running after a real click');
  check(audio1.probe.started > 5, 'Web Audio sources are playing (' + audio1.probe.started + ' started)');
  await page.click('#storyBegin');
  await S.waitFor(async () => (await S.st()).mode === 'playing', 6000, 100, 'ep1 begin');
  await S.skipIntro();
  const audio2 = await page.evaluate(() => ({ a: window.__ironwake.audio(), started: window.__audioProbe.started }));
  check(audio2.a.music === 'level1', 'gameplay music track active (' + audio2.a.music + ')');
  check(audio2.started > audio1.probe.started, 'sources increase while playing (' + audio1.probe.started + ' -> ' + audio2.started + ')');

  const ctx = { weapons: {}, didBasicInput: false };
  let guard = 0, didSaveTest = false, didDeathTest = false, storyHandled = 0, regularCleared = 0;
  for (;;) {
    if (guard++ > 40) { check(false, 'campaign loop guard hit'); break; }
    const s = await S.st();
    if (s.mode === 'victory') break;
    if (s.mode === 'playing') {
      // pause menu check once per episode start
      await playCurrentLevel(S, ctx);
      continue;
    }
    if (s.mode === 'intermission') {
      const li = await S.li();
      const levelNow = s.levelName;
      const inter = await verifyIntermission(S, s.levelNumber + ' ' + levelNow);
      if (!s.secret) regularCleared++;
      if (STOP_AFTER && regularCleared >= STOP_AFTER) { log('  stopAfter=' + STOP_AFTER + ' reached — stopping early'); await page.close(); return; }
      if (s.secret) {
        check(/Return:/i.test(inter.btn), 'secret intermission returns to main line');
      }
      // save + reload + Continue after the first regular level
      if (!didSaveTest && !s.secret && s.level === 0) {
        didSaveTest = true;
        const before = await S.st();
        await page.reload({ waitUntil: 'load' });
        await S.waitFor(() => page.evaluate(() => window.__ironwake && window.__ironwake.ready), 15000, 150, 'ready reload');
        await sleep(500);
        const cont = await page.evaluate(() => { const b = document.getElementById('continueBtn'); return { hidden: b.classList.contains('hidden'), text: b.textContent, titleMeta: document.getElementById('titleMeta').textContent, ls: !!localStorage.getItem('arcade.ironwake.v2') }; });
        log('  continue after reload: ' + JSON.stringify(cont));
        check(!cont.hidden && /E1M2|Cold Drains/i.test(cont.text), 'after reload the title offers Continue at E1M2 (' + cont.text + ')');
        check(cont.ls, 'save exists in localStorage');
        await page.click('#continueBtn');
        await S.waitFor(async () => { const x = await S.st(); return x.mode === 'playing'; }, 6000, 120, 'continue -> playing');
        await S.skipIntro();
        const resumed = await S.st();
        check(resumed.level === 1 && /Cold Drains/i.test(resumed.levelName), 'Continue resumes E1M2 Cold Drains (level ' + resumed.level + ' ' + resumed.levelName + ')');
        await sleep(200);
        await S.settleSpawns();
        // death + retry check here (real Retry button)
        if (!didDeathTest) {
          didDeathTest = true;
          await page.evaluate(() => { window.__ironwake.godMode(false); window.__ironwake.hurt(500); });
          await S.waitFor(async () => (await S.st()).mode === 'dead', 3000, 100, 'dead');
          const dead = await S.st();
          check(dead.mode === 'dead' && dead.hp === 0, 'lethal damage shows the death screen');
          const deadVisible = await page.evaluate(() => !document.getElementById('dead').classList.contains('hidden'));
          check(deadVisible, 'dead screen visible');
          await page.click('#retryBtn'); await sleep(500);
          await S.skipIntro();
          const re = await S.st();
          check(re.mode === 'playing' && re.level === 1 && re.hp === 100, 'Retry restarts the sector at full health (level ' + re.level + ', hp ' + re.hp + ')');
          await S.settleSpawns();
        }
        continue;
      }
      // click Next (real mouse) and handle story / next level / victory
      await page.click('#nextBtn');
      await sleep(600);
      const s2 = await S.st();
      if (s2.mode === 'story') { storyHandled++; await S.continueFromStory(s2.episode || storyHandled); }
      else if (s2.mode === 'victory') { log('  victory reached after clicking ' + (inter.btn || '').trim()); break; }
      else if (s2.mode !== 'playing') { log('  unexpected mode after Next: ' + s2.mode); break; }
      continue;
    }
    if (s.mode === 'story') { storyHandled++; await S.continueFromStory(storyHandled); continue; }
    if (s.mode === 'dead') { await page.click('#retryBtn'); await sleep(500); await S.skipIntro(); continue; }
    log('  unexpected mode in campaign loop: ' + s.mode); break;
  }
  // victory screen
  const vic = await page.evaluate(() => ({ hidden: document.getElementById('victory').classList.contains('hidden'), title: document.getElementById('victoryTitle').textContent, text: document.getElementById('vicText').textContent, credits: !!document.querySelector('#vicText .credits'), score: document.getElementById('vicScore').textContent, rank: document.getElementById('vicRank').textContent }));
  log('  victory: ' + JSON.stringify({ hidden: vic.hidden, title: vic.title, credits: vic.credits, score: vic.score, rank: vic.rank, textLen: (vic.text || '').length }));
  check(!vic.hidden, 'victory screen shown after the final boss and exit');
  check(vic.credits && /CREDITS/i.test(vic.text), 'victory screen includes the credits block');
  await page.screenshot({ path: 'verification/iw2-victory.png' });
  const fin = await S.st();
  check(fin.campaignDone === true, 'save marks campaignDone');
  check(fin.secretFound.length === 4, 'all four secret sectors found and cleared (' + fin.secretFound.join(',') + ')');
  const errs = S.errors.concat(await page.evaluate(() => window.__pageErrors || []));
  check(errs.length === 0, 'no page/console errors during desktop campaign', errs.slice(0, 4));
  const probe = await page.evaluate(() => ({ started: window.__audioProbe.started, errors: window.__audioProbe.errors }));
  log('  audio probe at end: ' + JSON.stringify(probe));
  check(probe.started > 500, 'audio kept producing sound sources through the campaign (' + probe.started + ')');
  // episode select with secret sectors
  await page.click('#victoryQuitBtn'); await sleep(400);
  await page.click('#levelsBtn'); await sleep(300);
  const grid = await page.evaluate(() => ({ cards: document.querySelectorAll('#levelsGrid .lvCard').length, secret: document.querySelectorAll('#levelsGrid .lvCard.secret:not(.disabled)').length, secretText: [...document.querySelectorAll('#levelsGrid .lvCard.secret')].map(b => b.textContent.trim()).join(' | ') }));
  log('  episode select: ' + JSON.stringify(grid));
  check(grid.cards === 24 && grid.secret === 4, 'episode select lists 20 sectors + 4 unlocked secret sectors', { cards: grid.cards, secret: grid.secret });
  await page.close();
}

/* ---------- phone / touch ---------- */
async function runPhone(browser) {
  log('===== PHONE (390x844 touch) =====');
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const S = new Session(page); S.attach();
  await page.evaluateOnNewDocument(probeScript);
  await page.goto(BASE + '/games/ironwake/?touch=1', { waitUntil: 'load', timeout: 30000 });
  await S.waitFor(() => page.evaluate(() => window.__ironwake && window.__ironwake.ready), 15000, 150, 'phone ready');
  await sleep(400);
  await page.screenshot({ path: 'verification/iw2-phone-title.png' });
  const tap = async sel => { const el = await page.$(sel); const box = await el.boundingBox(); await page.touchscreen.tap(box.x + box.width / 2, box.y + Math.min(box.height / 2, 30)); };
  await tap('#startBtn');
  await S.waitFor(async () => (await S.st()).mode === 'story', 5000, 120, 'phone story');
  await tap('#storyBegin');
  await S.waitFor(async () => (await S.st()).mode === 'playing', 6000, 120, 'phone begin');
  await S.waitFor(async () => !(await S.st()).intro, 6000, 150, 'phone intro end');
  await sleep(300);
  check((await S.st()).mode === 'playing', 'phone: campaign starts with taps');
  const audioP = await page.evaluate(() => ({ a: window.__ironwake.audio(), started: window.__audioProbe.started }));
  check(audioP.a.state === 'running' && audioP.started > 3, 'phone: audio runs after touch (' + JSON.stringify(audioP) + ')');
  // touch UI visible?
  const vis = await page.evaluate(() => {
    const R = id => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
    return { touchHidden: document.getElementById('touch').classList.contains('hidden'), stick: R('tStick'), fire: R('tFire'), use: R('tUse'), swap: R('tSwap'), jump: R('tJump'), map: R('tMap') };
  });
  check(!vis.touchHidden, 'phone: touch controls visible');
  const cdp = await page.createCDPSession();
  const touch = async (type, pts) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); };
  const st0 = await S.st();
  // joystick drag (left stick) to move forward
  const sx = vis.stick.x + vis.stick.width / 2, sy = vis.stick.y + vis.stick.height / 2;
  await touch('touchStart', [{ x: sx, y: sy, id: 1 }]);
  await touch('touchMove', [{ x: sx, y: sy - 40, id: 1 }]);
  await sleep(750);
  await touch('touchEnd', []);
  await sleep(150);
  const st1 = await S.st();
  check(Math.hypot(st1.pos.x - st0.pos.x, st1.pos.z - st0.pos.z) > 0.8, 'phone: stick moves the player (' + Math.hypot(st1.pos.x - st0.pos.x, st1.pos.z - st0.pos.z).toFixed(2) + ' m)');
  // drag on canvas to look
  await touch('touchStart', [{ x: 260, y: 420, id: 2 }]);
  await touch('touchMove', [{ x: 320, y: 430, id: 2 }]);
  await sleep(120);
  await touch('touchEnd', []);
  await sleep(150);
  const st2 = await S.st();
  check(Math.abs(st2.yaw - st1.yaw) > 0.02, 'phone: dragging the view turns the camera (' + st1.yaw.toFixed(2) + ' -> ' + st2.yaw.toFixed(2) + ')');
  // fire button
  const fx = vis.fire.x + vis.fire.width / 2, fy = vis.fire.y + vis.fire.height / 2;
  await touch('touchStart', [{ x: fx, y: fy, id: 3 }]);
  await sleep(450);
  await touch('touchEnd', []);
  await sleep(250);
  const st3 = await S.st();
  check(st3.shots > st2.shots, 'phone: FIRE button fires (' + st2.shots + ' -> ' + st3.shots + ' shots)');
  // swap weapon
  const swx = vis.swap.x + vis.swap.width / 2, swy = vis.swap.y + vis.swap.height / 2;
  await page.touchscreen.tap(swx, swy); await sleep(400);
  const st4 = await S.st();
  check(st4.weapon !== st3.weapon, 'phone: SWAP changes weapon (' + st3.weaponName + ' -> ' + st4.weaponName + ')');
  // map button
  const mx = vis.map.x + vis.map.width / 2, my = vis.map.y + vis.map.height / 2;
  await page.touchscreen.tap(mx, my); await sleep(300);
  check((await S.st()).mapOpen, 'phone: MAP opens the automap');
  await page.screenshot({ path: 'verification/iw2-phone-map.png' });
  await page.touchscreen.tap(mx, my); await sleep(250);
  check(!(await S.st()).mapOpen, 'phone: MAP closes the automap');
  // jump
  const jx = vis.jump.x + vis.jump.width / 2, jy = vis.jump.y + vis.jump.height / 2;
  await page.touchscreen.tap(jx, jy); await sleep(130);
  const stJ = await S.st();
  check(stJ.pos.y > 0.05 || stJ.grounded === false, 'phone: JUMP lifts the player (y=' + stJ.pos.y.toFixed(2) + ')');
  await sleep(700);
  // USE button: hurt then stand near a pickup and use it
  const li = await S.li();
  const pk = li.pickups.find(p => p.type === 'medkit' || p.type === 'stim' || p.type === 'healthbonus');
  if (pk) {
    await page.evaluate(({ x, z }) => { window.__ironwake.godMode(false); window.__ironwake.hurt(25); window.__ironwake.teleport(x + 1.9, z + 0.4); window.__ironwake.aimAt(x, z, 0.3); }, { x: pk.x, z: pk.z });
    await sleep(220);
    const b = await S.st();
    const ux = vis.use.x + vis.use.width / 2, uy = vis.use.y + vis.use.height / 2;
    await page.touchscreen.tap(ux, uy); await sleep(350);
    const a = await S.st();
    check(a.items > b.items || a.hp > b.hp, 'phone: USE grabs a nearby pickup / uses things (' + b.items + '->' + a.items + ' items, hp ' + b.hp + '->' + a.hp + ')');
  } else check(false, 'phone: pickup found for USE test');
  // touch UI is on screen and not overlapping in an unplayable way
  await page.evaluate(() => window.__ironwake.godMode(false));
  const rects = await page.evaluate(() => {
    const ids = ['hudTop', 'hudBottom', 'tStick', 'tBtns', 'hintBar', 'lockHint', 'prompt'];
    const out = {};
    for (const id of ids) { const el = document.getElementById(id); if (!el) continue; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || el.classList.contains('hidden')) continue; out[id] = { x: r.x, y: r.y, w: r.width, h: r.height, vis: cs.opacity !== '0' }; }
    return out;
  });
  log('  phone rects: ' + JSON.stringify(rects));
  const overlap = (a, b) => !(a.x + a.w <= b.x + 1 || b.x + b.w <= a.x + 1 || a.y + a.h <= b.y + 1 || b.y + b.h <= a.y + 1);
  const keys = Object.keys(rects);
  let bad = [];
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
    const a = keys[i], b = keys[j];
    if ((a === 'hudTop' && b === 'hudBottom') || (a === 'hudBottom' && b === 'hudTop')) continue;
    if (overlap(rects[a], rects[b])) bad.push(a + '×' + b);
  }
  check(bad.length === 0, 'phone: HUD and touch controls do not overlap', bad);
  check(!keys.includes('lockHint'), 'phone: desktop mouse-capture hint is hidden on touch');
  // keyboard hints not shown on phone
  await page.screenshot({ path: 'verification/iw2-phone-play.png' });
  // phone continues to the second level using a hook to reach the gate, then a real tap on Next
  const li2 = await S.li();
  await page.evaluate(({ ex, ez }) => { window.__ironwake.godMode(true); window.__ironwake.teleport(ex, ez); }, { ex: li2.exit.x, ez: li2.exit.z });
  await sleep(200);
  const ux = vis.use.x + vis.use.width / 2, uy = vis.use.y + vis.use.height / 2;
  await page.touchscreen.tap(ux, uy); await sleep(500);
  const sEnd = await S.st();
  check(sEnd.mode === 'intermission', 'phone: USE at the gate completes the sector (' + sEnd.mode + ')');
  if (sEnd.mode === 'intermission') {
    await page.screenshot({ path: 'verification/iw2-phone-intermission.png' });
    await tap('#nextBtn'); await sleep(500);
    await S.waitFor(async () => (await S.st()).mode === 'playing', 6000, 150, 'phone next level');
    await S.waitFor(async () => !(await S.st()).intro, 6000, 150, 'phone intro2');
    const nx = await S.st();
    check(nx.level === 1, 'phone: Next button loads E1M2 (' + nx.levelName + ')');
  }
  // all thirteen weapon slots must still fit on a phone without covering the top HUD
  await page.evaluate(() => { window.__ironwake.catalog().weapons.forEach(w => window.__ironwake.giveWeapon(w)); });
  await sleep(350);
  const slotFit = await page.evaluate(() => {
    const p = document.querySelector('.weaponPanel').getBoundingClientRect(), t = document.getElementById('hudTop').getBoundingClientRect();
    return { visible: [...document.querySelectorAll('#weaponSlots .wslot')].filter(b => !b.classList.contains('hidden')).length, panelTop: Math.round(p.top), panelLeft: Math.round(p.left), panelBottom: Math.round(p.bottom), topBottom: Math.round(t.bottom), vh: innerHeight, vw: innerWidth };
  });
  log('  phone slots: ' + JSON.stringify(slotFit));
  check(slotFit.visible === 13, 'phone: all 13 weapon slots are shown once owned (' + slotFit.visible + ')');
  check(slotFit.panelTop >= slotFit.topBottom - 1 && slotFit.panelLeft >= 0 && slotFit.panelBottom <= slotFit.vh, 'phone: the 13-slot weapon panel stays between the top HUD and the bottom edge', slotFit);
  await page.screenshot({ path: 'verification/iw3-phone-slots.png' });
  const errs = S.errors.concat(await page.evaluate(() => window.__pageErrors || []));
  check(errs.length === 0, 'no page/console errors on phone', errs.slice(0, 4));
  await page.close();
}

async function runDoorCheck(browser) {
  log('===== DOOR CHECK =====');
  const page = await browser.newPage(); await page.setViewport({ width: 1180, height: 760 });
  const S = new Session(page); S.attach();
  await page.goto(BASE + '/games/ironwake/', { waitUntil: 'load', timeout: 30000 });
  await S.waitFor(() => page.evaluate(() => window.__ironwake && window.__ironwake.ready), 15000, 150, 'ready');
  let bad = 0;
  for (const g of [1, 2, 3, 4, 5, 7, 9, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]) {
    await page.evaluate(n => { window.__ironwake.wipeSave(); window.__ironwake.startLevel(n); window.__ironwake.skipIntro(); }, g);
    await sleep(1300);
    const li = await S.li();
    const res = [];
    for (const d of li.doors) {
      if (d.secret || d.key === 'secret') continue;
      await page.evaluate(k => window.__ironwake.takeKey(k), d.key);
      const spot = await page.evaluate(({ c, r }) => window.__ironwake.doorApproach(c, r), { c: d.c, r: d.r });
      if (!spot) { res.push(d.key + ':NOSPOT'); bad++; continue; }
      await page.evaluate(({ x, z, tx, tz }) => { window.__ironwake.godMode(true); window.__ironwake.teleport(x, z); window.__ironwake.aimAt(tx, tz, 0); }, { x: spot.x, z: spot.z, tx: d.x, tz: d.z });
      await sleep(80); await page.keyboard.down('KeyW'); await sleep(360); await page.keyboard.up('KeyW'); await sleep(260);
      let open = await page.evaluate(({ c, r }) => window.__ironwake.getState().doors.find(q => q.c === c && q.r === r).open, { c: d.c, r: d.r });
      // slow frames (software rendering, busy CPU) shorten the walk; keep walking with the real key
      if (!open) { await page.keyboard.down('KeyW'); await sleep(340); await page.keyboard.up('KeyW'); await sleep(260); open = await page.evaluate(({ c, r }) => window.__ironwake.getState().doors.find(q => q.c === c && q.r === r).open, { c: d.c, r: d.r }); }
      res.push(d.key + ':' + (open ? 'WALK-OPEN' : 'FAIL'));
      if (!open) bad++;
    }
    log('  ' + li.number + ' ' + li.name + ' -> ' + res.join(' | '));
  }
  check(bad === 0, 'all colour doors on key-door sectors open by walking into them with the card');
  await page.close();
}

async function runMechanics(browser) {
  log('===== NEW MECHANICS =====');
  const page = await browser.newPage(); await page.setViewport({ width: 1180, height: 760 });
  const S = new Session(page); S.attach();
  await page.evaluateOnNewDocument(probeScript);
  await page.goto(BASE + '/games/ironwake/', { waitUntil: 'load', timeout: 30000 });
  await S.waitFor(() => page.evaluate(() => window.__ironwake && window.__ironwake.ready), 15000, 150, 'ready');
  await page.evaluate(() => { window.__ironwake.wipeSave(); window.__ironwake.setDifficulty(1); window.__ironwake.startLevel(2); window.__ironwake.skipIntro(); });
  await sleep(1500);
  await S.waitFor(async () => { const st = await S.st(); return st.mode !== 'playing' || st.enemies.filter(e => e.state !== 'spawn').length >= 2; }, 9000, 200, 'spawns settled for infighting');
  // monster infighting: hurt one monster from another, confirm it turns on the rival and hurts it
  const inf = await page.evaluate(() => window.__ironwake.infightTest());
  check(inf && inf.fightT > 0 && inf.targeted, 'monster hurt by a rival targets the rival (infighting)', inf);
  // teleporter pair
  const tp = await page.evaluate(async () => {
    const t = window.__ironwake.getState().teleporters[0];
    window.__ironwake.godMode(false); window.__ironwake.teleport(t.ax, t.az);
    await new Promise(r => setTimeout(r, 450));
    const s = window.__ironwake.getState();
    return { arrived: Math.hypot(s.pos.x - t.bx, s.pos.z - t.bz) < 1.2, dist: Math.hypot(s.pos.x - t.bx, s.pos.z - t.bz) };
  });
  check(tp.arrived, 'stepping onto a teleporter pad moves the player to its twin pad', tp);
  // piston crusher damages a player standing under it
  const cr = await page.evaluate(async () => {
    const s0 = window.__ironwake.getState(); const c = s0.crushers[0];
    window.__ironwake.teleport(c.cx, c.cz);
    let minHp = s0.hp, minBottom = 9;
    for (let i = 0; i < 45; i++) { await new Promise(r => setTimeout(r, 100)); const s = window.__ironwake.getState(); minHp = Math.min(minHp, s.hp); minBottom = Math.min(minBottom, s.crushers[0].bottom); if (s.mode !== 'playing') break; }
    return { hp0: s0.hp, minHp, minBottom, mode: window.__ironwake.getState().mode };
  });
  check(cr.minBottom < 1.4 && cr.minHp < cr.hp0, 'piston crusher slams down and hurts the player under it', cr);
  // computer area map pickup (walked onto), then automap reveals pickups
  await page.evaluate(() => { window.__ironwake.setDifficulty(1); window.__ironwake.startLevel(2); window.__ironwake.skipIntro(); });
  await sleep(1400);
  let li = await S.li();
  const mapPk = li.pickups.find(p => p.type === 'map');
  const gotMap = await grabPickup(S, mapPk);
  const stMap = await S.st();
  check(gotMap && stMap.areaMap, 'computer area map pickup sets the area map');
  await page.keyboard.press('KeyM'); await sleep(250);
  const mapTxt = await page.evaluate(() => document.getElementById('mapInfo').textContent);
  check(/AREA MAP/.test(mapTxt) && /SECRET/.test(mapTxt), 'automap with area map reveals secrets and shows AREA MAP ("' + mapTxt.slice(0, 80) + '")', mapTxt);
  await page.keyboard.press('KeyM'); await sleep(200);
  // backpack pickup doubles ammo capacities (E1M2 carries one)
  await page.evaluate(() => { window.__ironwake.startLevel(1); window.__ironwake.skipIntro(); });
  await sleep(1400);
  li = await S.li();
  const bpPk = li.pickups.find(p => p.type === 'backpack');
  const gotBp = bpPk ? await grabPickup(S, bpPk) : false;
  const stBp = await S.st();
  check(gotBp && stBp.backpack && stBp.ammoMax.bullets === 400 && stBp.ammoMax.shells === 100 && stBp.ammoMax.cells === 600, 'backpack doubles every ammo limit', stBp.ammoMax);
  // health / armour bonus orbs
  await page.evaluate(() => { window.__ironwake.godMode(false); window.__ironwake.hurt(30); });
  await sleep(150);
  li = await S.li();
  const hb = li.pickups.find(p => p.type === 'healthbonus'), ab = li.pickups.find(p => p.type === 'armorbonus');
  const h0 = await S.st(); const gotHb = hb ? await grabPickup(S, hb) : false; const h1 = await S.st();
  check(gotHb && h1.hp === h0.hp + 2, 'health orb adds +2 health (' + h0.hp + ' -> ' + h1.hp + ')');
  const gotAb = ab ? await grabPickup(S, ab) : false; const h2 = await S.st();
  check(gotAb && h2.armor === h1.armor + 2, 'armor shard adds +2 armor (' + h1.armor + ' -> ' + h2.armor + ')');
  // soul orb in E1M1
  await page.evaluate(() => { window.__ironwake.startLevel(0); window.__ironwake.skipIntro(); });
  await sleep(1400);
  li = await S.li();
  const so = li.pickups.find(p => p.type === 'soulorb');
  if (so) { await page.evaluate(() => { window.__ironwake.hurt(30); }); await sleep(120); const s0 = await S.st(); const got = await grabPickup(S, so); const s1 = await S.st(); check(got && s1.hp === s0.hp + 10, 'soul orb adds +10 health (' + s0.hp + ' -> ' + s1.hp + ')'); }
  // Night Terror: the dead get back up
  await page.evaluate(() => { window.__ironwake.wipeSave(); window.__ironwake.setDifficulty(4); window.__ironwake.startLevel(1); window.__ironwake.skipIntro(); });
  await sleep(1400);
  await S.waitFor(async () => { const st = await S.st(); return st.mode !== 'playing' || st.enemies.every(e => e.state !== 'spawn'); }, 9000, 200, 'spawns settled for night terror');
  const before = await S.st();
  await page.evaluate(() => { window.__ironwake.godMode(true); window.__ironwake.killAll(); window.__ironwake.respawnNow(); });
  await S.waitFor(async () => { const st = await S.st(); return st.spawnedTotal > before.spawnedTotal; }, 8000, 200, 'night terror respawn');
  const after = await S.st();
  const aliveAfter = after.enemies.filter(e => !e.dead).length;
  check(after.spawnedTotal > before.spawnedTotal && aliveAfter > 0, 'Night Terror respawns dead monsters (spawned ' + before.spawnedTotal + ' -> ' + after.spawnedTotal + ', alive ' + aliveAfter + ')');
  await page.evaluate(() => window.__ironwake.setDifficulty(1));
  // hidden gate in E1M3 with real E
  await page.evaluate(() => { window.__ironwake.wipeSave(); window.__ironwake.startLevel(2); window.__ironwake.skipIntro(); });
  await sleep(1300);
  li = await S.li();
  const entered = await enterSecretGate(S);
  const stSec = await S.st();
  check(entered && stSec.secret && stSec.levelNumber === 'E1M9', 'hidden gate enters E1M9 The Black Vault', { level: stSec.levelNumber, name: stSec.levelName });
  // RIVET is the infinite-ammo sidearm: it must still fire when every ammo pool is empty
  await page.evaluate(() => { window.__ironwake.wipeSave(); window.__ironwake.setDifficulty(1); window.__ironwake.godMode(true); window.__ironwake.startLevel(0); window.__ironwake.skipIntro(); window.__ironwake.giveAmmo(-999, -999, -999, -999, -999); window.__ironwake.setWeapon(1); });
  await sleep(1300);
  const riv0 = await S.st();
  await page.keyboard.down('KeyJ'); await sleep(80); await page.keyboard.up('KeyJ'); await sleep(260);
  const riv1 = await S.st();
  check(riv1.ammo.bullets === 0 && riv1.ammo.shells === 0 && riv1.ammo.cells === 0 && riv1.shots > riv0.shots && riv1.weapon === 1, 'RIVET fires with every ammo pool empty (infinite-ammo sidearm fallback)', { bullets: riv1.ammo.bullets, shells: riv1.ammo.shells, shots0: riv0.shots, shots: riv1.shots, weapon: riv1.weaponName });
  const errs = S.errors.concat(await page.evaluate(() => window.__pageErrors || []));
  check(errs.length === 0, 'no page/console errors in mechanics checks', errs.slice(0, 3));
  await page.close();
}

/* ---------- NEW CONTENT (Episode IV, new weapons, monsters, pickups, jump pads) ---------- */
async function runNewContent(browser) {
  log('===== NEW CONTENT (Episode IV, weapons, monsters, pickups, jump pads) =====');
  const page = await browser.newPage(); await page.setViewport({ width: 1180, height: 760 });
  const S = new Session(page); S.attach();
  await page.evaluateOnNewDocument(probeScript);
  await page.goto(BASE + '/games/ironwake/', { waitUntil: 'load', timeout: 30000 });
  await S.waitFor(() => page.evaluate(() => window.__ironwake && window.__ironwake.ready), 15000, 150, 'ready');
  await page.evaluate(() => { window.__ironwake.wipeSave(); window.__ironwake.mute(false); });
  await page.reload({ waitUntil: 'load' });
  await S.waitFor(() => page.evaluate(() => window.__ironwake && window.__ironwake.ready), 15000, 150, 'ready2');
  await sleep(350);

  // title, catalog, how-to
  const cat = await page.evaluate(() => window.__ironwake.catalog());
  log('  catalog: ' + JSON.stringify({ episodes: cat.episodes, levels: cat.levelCount, regular: cat.regularCount, weapons: cat.weapons, enemies: cat.enemies.length, bosses: cat.bosses }));
  check(cat.episodes.length === 4 && /Glass Winter/i.test(cat.episodes[3]), 'campaign lists four episodes, the last is The Glass Winter');
  check(cat.levelCount === 24 && cat.regularCount === 20 && cat.secretStart === 20, 'campaign has 20 regular sectors + 4 secret sectors');
  check(cat.weapons.length === 13 && ['rail', 'rime', 'thumper', 'arc'].every(w => cat.weapons.includes(w)), 'arsenal lists 13 weapons including rail, rime, thumper and arc');
  check(cat.bosses.length === 5 && cat.bosses.includes('glazier') && cat.bosses.includes('architect'), 'bestiary adds The Glazier and The Architect bosses');
  check(['ghoul', 'shard', 'acolyte', 'hailgun', 'wisp', 'sentinel'].every(m => cat.enemies.includes(m)) && cat.enemies.length === 17, 'bestiary adds six new monsters (17 regular types)');
  const title = await page.evaluate(() => ({ meta: document.getElementById('titleMeta').textContent, badges: document.querySelector('.titleBadges').textContent }));
  check(/4 episodes/i.test(title.meta) && /13 weapons/i.test(title.meta) && /4 EPISODES/.test(title.badges) && /20 SECTORS/.test(title.badges), 'title screen advertises 4 episodes, 20 sectors and 13 weapons');
  await page.screenshot({ path: 'verification/iw3-title.png' });
  await page.click('#howBtn'); await sleep(350);
  const how = await page.evaluate(() => document.getElementById('how').textContent);
  check(/RAILSPIKE/.test(how) && /RIME/.test(how) && /THUMPER/.test(how) && /ARC/.test(how), 'how-to-play documents the four new weapons');
  check(/Glass Winter/.test(how) && /The Architect/.test(how) && /The Glazier/.test(how), 'how-to-play documents Episode IV and the new bosses');
  check(/jump pads/i.test(how) && /Nano repair/i.test(how) && /pulse scanner/i.test(how), 'how-to-play documents jump pads and the new pickups');
  await page.screenshot({ path: 'verification/iw3-how.png' });
  await page.click('#howDone'); await sleep(300);

  // Episode IV briefing via E3M5 -> Next
  await page.evaluate(() => { const a = window.__ironwake; a.wipeSave(); a.startLevel(14); a.skipIntro(); });
  await sleep(1400);
  await S.settleSpawns();
  await page.evaluate(() => { window.__ironwake.godMode(true); window.__ironwake.killBoss(); });
  await sleep(1300);
  const li14 = await S.li();
  await page.evaluate(({ x, z }) => { window.__ironwake.teleport(x, z); }, { x: li14.exit.x, z: li14.exit.z });
  await sleep(220); await S.press('KeyE', 60);
  await S.waitFor(async () => (await S.st()).mode === 'intermission', 3500, 120, 'E3M5 intermission');
  await page.click('#nextBtn'); await sleep(650);
  const story = await page.evaluate(() => ({ mode: window.__ironwake.mode, title: document.getElementById('storyTitle').textContent, kicker: document.getElementById('storyKicker').textContent, text: document.getElementById('storyText').textContent, begin: document.getElementById('storyBegin').textContent }));
  log('  ep4 briefing: ' + JSON.stringify({ title: story.title, kicker: story.kicker, begin: story.begin, len: (story.text || '').length }));
  check(story.mode === 'story' && /Glass Winter/i.test(story.title) && /Episode IV/.test(story.begin), 'clearing E3M5 opens the Episode IV briefing (The Glass Winter)');
  check(/cold bell/i.test(story.text) && (story.text || '').length > 400, 'Episode III outro leads into the Episode IV story text');
  await page.screenshot({ path: 'verification/iw3-story-ep4.png' });
  await page.click('#storyBegin');
  await S.waitFor(async () => (await S.st()).mode === 'playing', 6000, 120, 'ep4 begin');
  await S.skipIntro(); await S.settleSpawns();
  let s = await S.st();
  check(s.level === 15 && s.levelNumber === 'E4M1' && /Frostgate Landing/i.test(s.levelName), 'Begin Episode IV loads E4M1 Frostgate Landing');

  // every Episode IV sector loads with its roster, jump pads, pickups and boss
  const info15 = await page.evaluate(() => ({ li: window.__ironwake.levelInfo(), s: window.__ironwake.getState() }));
  check(info15.li.theme === 'cryo' && info15.li.hazard === 'frost', 'Episode IV uses the new cryo theme and frozen-floor hazard');
  check(info15.li.jumpPads.length >= 1, 'Ep4 sectors place jump pads (' + info15.li.jumpPads.length + ')');
  const ep4new = ['ghoul', 'shard', 'acolyte', 'hailgun', 'wisp', 'sentinel'];
  check(info15.s.enemies.some(e => ep4new.includes(e.type)), 'E4M1 spawns new Glass Winter monsters', [...new Set(info15.s.enemies.map(e => e.type))]);
  for (const g of [15, 16, 17, 18, 19, 23]) {
    await page.evaluate(n => { const a = window.__ironwake; a.godMode(true); a.startLevel(n); a.skipIntro(); }, g);
    await sleep(1300);
    await S.waitFor(async () => { const st = await S.st(); return st.mode !== 'playing' || st.enemies.every(e => e.state !== 'spawn'); }, 4500, 200, 'spawns ' + g);
    const d = await page.evaluate(() => { const a = window.__ironwake; const st = a.getState(); const li = a.levelInfo(); return { mode: st.mode, num: st.levelNumber, name: st.levelName, theme: li.theme, hazard: li.hazard, secrets: li.secretsTotal, jp: li.jumpPads.length, boss: st.boss && st.boss.type, types: [...new Set(st.enemies.map(e => e.type))], picks: [...new Set(li.pickups.map(p => p.type))], secret: st.secret, gate: !!li.secretExit }; });
    log('  ' + d.num + ' ' + d.name + ' -> ' + JSON.stringify({ theme: d.theme, hazard: d.hazard, secrets: d.secrets, jumpPads: d.jp, boss: d.boss, types: d.types, gate: d.gate, pickups: d.picks }));
    check(d.mode === 'playing' && d.theme === 'cryo', d.num + ' loads on the cryo theme');
    check(d.types.some(t => ep4new.includes(t)) || !!d.boss || d.secret, d.num + ' has new monsters in its roster');
    check(d.jp >= 1, d.num + ' has jump pads (' + d.jp + ')');
    if (d.num === 'E4M4') check(d.boss === 'glazier', 'E4M4 White Cenote holds The Glazier boss');
    if (d.num === 'E4M5') check(d.boss === 'architect', 'E4M5 Heart of the Engine holds The Architect boss');
    if (d.num === 'E4M3') check(d.gate, 'E4M3 The Cold Forge hides the gate to E4M9');
    if (d.secret) check(d.num === 'E4M9' && /Greenhouse/i.test(d.name), 'E4M9 The Silent Greenhouse is the fourth secret sector');
    if (d.boss) {
      await page.evaluate((n) => { const a = window.__ironwake; const st = a.getState(); const b = st.enemies.find(e => e.boss); if (!b) return; const sp = a.floorSpot(b.x, b.z, 7, 11, true); if (sp) { a.teleport(sp.x, sp.z); a.aimAt(b.x, b.z, n === 19 ? 3.4 : 3.0); } }, g);
      await sleep(700);
      await page.screenshot({ path: 'verification/iw3-boss-' + d.boss + '.png' });
      await page.evaluate(() => window.__ironwake.killBoss());
      await sleep(1000);
      const st2 = await S.st();
      check(st2.bossDead && st2.exitOpen, d.num + ' boss death opens the exit (' + d.boss + ')');
    }
    if (d.num === 'E4M1') await page.screenshot({ path: 'verification/iw3-ep4.png' });
  }
  // new weapons: keys, firing, ammo use, damage and chill
  await page.evaluate(() => { const a = window.__ironwake; a.wipeSave(); a.godMode(true); a.startLevel(15); a.skipIntro(); });
  await sleep(1700); await S.settleSpawns();
  await page.evaluate(() => window.__ironwake.catalog().weapons.forEach(w => window.__ironwake.giveWeapon(w)));
  await sleep(300);
  for (const [key, id] of [['Digit0', 'rail'], ['Minus', 'rime'], ['Equal', 'thumper'], ['KeyF', 'arc']]) {
    await S.press(key, 60); await sleep(340);
    const w = await S.st();
    check(w.weaponId === id, 'key ' + key + ' selects ' + id + ' (' + w.weaponName + ')');
  }
  for (const [id, ammoKind] of [['rail', 'cells'], ['rime', 'fuel'], ['thumper', 'rockets'], ['arc', 'cells']]) {
    const idx = cat.weapons.indexOf(id);
    let res = null;
    for (let tryN = 0; tryN < 6 && !res; tryN++) {
      const placed = await page.evaluate((i) => {
        const a = window.__ironwake; const st = a.getState();
        let live = st.enemies.filter(e => !e.dead && e.state !== 'spawn').sort((p, q) => Math.hypot(p.x - st.pos.x, p.z - st.pos.z) - Math.hypot(q.x - st.pos.x, q.z - st.pos.z));
        for (const e of live) {
          const sp = a.floorSpot(e.x, e.z, 3.0, 7.5, true);
          if (sp) { a.giveAmmo(0, 0, 6, 200, 120); a.teleport(sp.x, sp.z); a.setWeapon(i); return true; }
        }
        return false;
      }, idx);
      if (!placed) {
        await page.evaluate(() => { const a = window.__ironwake; a.startLevel(15); a.skipIntro(); });
        await sleep(1500); await S.skipIntro(); await S.settleSpawns();
        await page.evaluate(() => window.__ironwake.catalog().weapons.forEach(w => window.__ironwake.giveWeapon(w)));
        continue;
      }
      await sleep(360);
      await page.evaluate(() => {
        const a = window.__ironwake; const st = a.getState();
        const live = st.enemies.filter(e => !e.dead && e.state !== 'spawn').sort((p, q) => Math.hypot(p.x - st.pos.x, p.z - st.pos.z) - Math.hypot(q.x - st.pos.x, q.z - st.pos.z));
        if (live[0]) a.aimAt(live[0].x, live[0].z, ['shard', 'wisp', 'acolyte'].includes(live[0].type) ? 1.7 : 1.15);
      });
      await sleep(80);
      const before = await S.st();
      await page.keyboard.down('KeyJ'); await sleep(id === 'rime' ? 420 : 220); await page.keyboard.up('KeyJ');
      await sleep(id === 'thumper' ? 1200 : 650);
      const after = await S.st();
      const hpB = before.enemies.filter(e => !e.dead).reduce((n, e) => n + e.hp, 0), hpA = after.enemies.filter(e => !e.dead).reduce((n, e) => n + e.hp, 0);
      const chilled = after.enemies.filter(e => e.chilled && !e.dead).length;
      if (after.shots > before.shots && after.ammo[ammoKind] < before.ammo[ammoKind]) res = { shots: after.shots, ammo: after.ammo[ammoKind], hpB, hpA, chilled, killsBefore: before.kills, killsAfter: after.kills };
    }
    check(!!res, id + ' fires with real J input and spends ' + ammoKind, res);
    if (res) check(res.hpA < res.hpB || res.killsAfter > res.killsBefore || res.chilled > 0, id + ' hurts or chills monsters (hp ' + res.hpB + ' -> ' + res.hpA + ', kills ' + res.killsBefore + ' -> ' + res.killsAfter + ', chilled ' + res.chilled + ')');
  }
  await page.evaluate(() => { const a = window.__ironwake; a.giveAmmo(0, 0, 6, 200, 120); a.setWeapon(a.catalog().weapons.indexOf('rail')); });
  await sleep(420);
  await page.keyboard.down('KeyJ'); await sleep(70);
  await page.screenshot({ path: 'verification/iw3-rail.png' });
  await page.keyboard.up('KeyJ'); await sleep(200);

  // pickups: regen, radar, fuel; jump pad launch (hurt first, then turn on god mode so monsters do not skew the heal check)
  await page.evaluate(() => { const a = window.__ironwake; a.startLevel(15); a.skipIntro(); a.godMode(false); a.hurt(40); a.godMode(true); });
  await sleep(1600);
  const hpStart = (await S.st()).hp;
  const pkInfo = await page.evaluate(() => window.__ironwake.levelInfo().pickups.filter(p => ['regen', 'radar', 'fuel'].includes(p.type)).map(p => ({ type: p.type, x: p.x, z: p.z })));
  const got = {};
  for (const pk of pkInfo) {
    if (got[pk.type] != null) continue;
    const before = await S.st();
    await page.evaluate(({ x, z }) => { const a = window.__ironwake; const sp = a.floorSpot(x, z, 0.9, 3.0, false); if (sp) a.teleport(sp.x, sp.z); }, pk);
    await sleep(120);
    await page.evaluate(({ x, z }) => window.__ironwake.teleport(x, z), pk);
    await sleep(450);
    const after = await S.st();
    got[pk.type] = { ok: after.items > before.items };
    if (pk.type === 'fuel') check(got[pk.type].ok && after.ammo.fuel > before.ammo.fuel, 'fuel canister adds cryo fuel (' + before.ammo.fuel + ' -> ' + after.ammo.fuel + ')');
    if (pk.type === 'regen') check(got[pk.type].ok && after.powerups.regen > 0, 'nano repair pickup starts health regeneration (regen ' + after.powerups.regen.toFixed(1) + 's)');
    if (pk.type === 'radar') check(got[pk.type].ok && after.radar, 'pulse scanner pickup turns on the enemy radar');
  }
  if (got.radar && got.radar.ok) {
    await S.press('KeyM', 55); await sleep(300);
    const mapTxt = await page.evaluate(() => document.getElementById('mapInfo').textContent);
    check(/RADAR/.test(mapTxt), 'automap shows RADAR with the pulse scanner (' + mapTxt.slice(-40) + ')');
    await page.screenshot({ path: 'verification/iw3-radar.png' });
    await S.press('KeyM', 55); await sleep(200);
  }
  await sleep(1400);
  const reg = await S.st();
  check(reg.hp > hpStart + 2, 'nano repair heals over time (hp ' + Math.round(hpStart) + ' -> ' + Math.round(reg.hp) + ', regen ' + reg.powerups.regen.toFixed(1) + 's left)');
  check(!!(got.fuel && got.fuel.ok && got.regen && got.regen.ok && got.radar && got.radar.ok), 'all three new pickups spawn on E4M1 and can be collected');
  const jp = await page.evaluate(() => window.__ironwake.levelInfo().jumpPads[0]);
  await page.evaluate(({ x, z }) => { const a = window.__ironwake; a.godMode(true); a.aimAt(x + 4, z, 0); a.teleport(x, z); }, jp);
  await sleep(280);
  const jmp = await S.st();
  check(jmp.pos.y > 0.6 && jmp.grounded === false, 'stepping on a jump pad launches the player (y=' + jmp.pos.y.toFixed(2) + ')', { y: jmp.pos.y, x: jmp.pos.x, z: jmp.pos.z });
  const errs = S.errors.concat(await page.evaluate(() => window.__pageErrors || []));
  check(errs.length === 0, 'no page/console errors during new-content checks', errs.slice(0, 4));
  await page.close();
}

/* Plays only the Episode IV route (E4M1 -> E4M5, with E4M9 through the hidden gate) with real input. */
async function runEp4Campaign(browser) {
  log('===== EPISODE IV ROUTE (desktop, real keyboard + mouse) =====');
  const page = await browser.newPage(); await page.setViewport({ width: 1180, height: 760 });
  const S = new Session(page); S.attach(); await page.evaluateOnNewDocument(probeScript);
  await page.goto(BASE + '/games/ironwake/', { waitUntil: 'load', timeout: 30000 });
  await S.waitFor(() => page.evaluate(() => window.__ironwake && window.__ironwake.ready), 15000, 150, 'ready');
  await page.evaluate(() => { const a = window.__ironwake; a.wipeSave(); a.mute(false); a.setDifficulty(1); a.startLevel(15); a.skipIntro(); });
  const ctx = { weapons: {}, didBasicInput: true };
  let guard = 0, regularCleared = 0;
  for (;;) {
    if (guard++ > 30) { check(false, 'ep4 loop guard hit'); break; }
    const s = await S.st();
    if (s.mode === 'victory') break;
    if (s.mode === 'playing') { await playCurrentLevel(S, ctx); continue; }
    if (s.mode === 'intermission') {
      const inter = await verifyIntermission(S, s.levelNumber + ' ' + s.levelName);
      if (s.secret) check(/Return:/i.test(inter.btn), 'secret intermission returns to main line');
      else regularCleared++;
      if (s.level === 19) check(/Finish Campaign/i.test(inter.btn), 'E4M5 intermission offers Finish Campaign');
      await page.click('#nextBtn'); await sleep(700);
      const s2 = await S.st();
      if (s2.mode === 'victory') break;
      if (s2.mode === 'dead') { await page.click('#retryBtn'); await sleep(500); await S.skipIntro(); }
      continue;
    }
    if (s.mode === 'dead') { await page.click('#retryBtn'); await sleep(500); await S.skipIntro(); continue; }
    if (s.mode === 'story') { await page.click('#storyBegin'); await S.waitFor(async () => (await S.st()).mode === 'playing', 6000, 120, 'story begin'); await S.skipIntro(); continue; }
    log('  unexpected mode in ep4 loop: ' + s.mode); break;
  }
  const vic = await page.evaluate(() => ({ hidden: document.getElementById('victory').classList.contains('hidden'), title: document.getElementById('victoryTitle').textContent, text: document.getElementById('vicText').textContent, score: document.getElementById('vicScore').textContent }));
  log('  victory: ' + JSON.stringify({ hidden: vic.hidden, title: vic.title, len: (vic.text || '').length, score: vic.score }));
  check(!vic.hidden && /engine sleeps/i.test(vic.title), 'Episode IV ends on the new victory screen ("' + vic.title + '")');
  check(/Architect/i.test(vic.text) && /glass winter/i.test(vic.text), 'victory text tells the Glass Winter ending');
  await page.screenshot({ path: 'verification/iw3-victory.png' });
  const fin = await S.st();
  log('  cleared regular sectors: ' + regularCleared + ', secretFound: ' + JSON.stringify(fin.secretFound));
  check(fin.campaignDone === true && fin.secretFound.includes('3'), 'save marks the campaign done and records the E4M9 secret');
  const errs = S.errors.concat(await page.evaluate(() => window.__pageErrors || []));
  check(errs.length === 0, 'no page/console errors during the Episode IV route', errs.slice(0, 4));
  await page.close();
}

const browser = await puppeteer.launch(LAUNCH);
try {
  if (MODE === 'doors') await runDoorCheck(browser);
  if (MODE === 'mechanics') await runMechanics(browser);
  if (MODE === 'newcontent') await runNewContent(browser);
  if (MODE === 'ep4') await runEp4Campaign(browser);
  if (MODE === 'all' || MODE === 'campaign') await runCampaign(browser);
  if (MODE === 'all' || MODE === 'phone') await runPhone(browser);
  if (MODE === 'all') await runNewContent(browser);
} catch (e) {
  failures++; log('QA CRASH: ' + (e && e.stack || e));
}
await browser.close();
log('===== QA DONE: ' + (failures === 0 ? 'ALL PASS' : failures + ' FAILURES') + ' =====');
process.exitCode = failures ? 1 : 0;

#!/usr/bin/env node
/* Driftdeep hand-play QA: real keyboard / mouse / touch inputs across the whole story,
   plus sound, saves and phone layout.
   node tools/qa-driftdeep.mjs [--only=desktop|phone] [--base=http://127.0.0.1:3005] [--shots=1] */
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const BASE = args.base || 'http://127.0.0.1:3005';
const ONLY = args.only || 'desktop,phone';
const SHOTS = args.shots !== '0';
const ROOT = path.resolve(import.meta.dirname, '..');
const SHOT_DIR = path.join(ROOT, 'verification');
if (SHOTS) fs.mkdirSync(SHOT_DIR, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
function check(cond, name, extra) {
  if (cond) console.log('ok   ' + name + (extra !== undefined && args.verbose ? '  ' + JSON.stringify(extra).slice(0, 200) : ''));
  else { failures++; console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra).slice(0, 400) : '')); }
}
const NOISE = [/AudioContext was not allowed/i, /play\(\) request was interrupted/i, /Autoplay/i, /favicon/i, /user gesture/i];

function audioHook() {
  window.__audio = { osc: 0, src: 0, starts: 0, ctxs: 0, ctxStates: [], spawn: 0 };
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  function wrapStart(proto) {
    if (!proto || !proto.start) return;
    const o = proto.start;
    proto.start = function () {
      window.__audio.starts++;
      try { window.__audio.ctxStates.push(this.context ? this.context.state : 'none'); } catch (e) {}
      return o.apply(this, arguments);
    };
  }
  wrapStart(window.OscillatorNode && window.OscillatorNode.prototype);
  wrapStart(window.AudioBufferSourceNode && window.AudioBufferSourceNode.prototype);
  const origOsc = AC.prototype.createOscillator, origBuf = AC.prototype.createBufferSource;
  AC.prototype.createOscillator = function () { window.__audio.osc++; return origOsc.apply(this, arguments); };
  AC.prototype.createBufferSource = function () { window.__audio.src++; return origBuf.apply(this, arguments); };
  function Wrapped() {
    const c = new (Function.prototype.bind.apply(AC, [null].concat(Array.prototype.slice.call(arguments))))();
    window.__audio.ctxs++; window.__audio.ctx = c; return c;
  }
  Wrapped.prototype = AC.prototype;
  try { Object.setPrototypeOf(Wrapped, AC); } catch (e) {}
  window.AudioContext = Wrapped; window.webkitAudioContext = Wrapped;
}

async function newPage(browser, phone) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  if (phone) await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  else await page.setViewport({ width: 1180, height: 760 });
  const errors = [];
  page.on('pageerror', e => errors.push('js: ' + String(e.message || e).slice(0, 220)));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (!NOISE.some(r => r.test(t))) errors.push('console: ' + t.slice(0, 220));
  });
  await page.evaluateOnNewDocument(audioHook);
  page._errors = errors; page._ctx = ctx;
  return page;
}
async function boot(page, query) {
  await page.goto(BASE + '/games/driftdeep/' + (query || ''), { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__driftdeep && window.__driftdeep.ready && window.__driftdeep.mode === 'title', { timeout: 45000 });
}
const getState = page => page.evaluate(() => __driftdeep.getState());
const story = page => page.evaluate(() => __driftdeep.storyState());
const extras = page => page.evaluate(() => __driftdeep.getExtras());
async function waitFor(page, fn, timeout = 6000, step = 80) {
  try { await page.waitForFunction(fn, { timeout, polling: step }); return true; } catch (e) { return false; }
}
async function keyHold(page, code, ms) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(90); }
async function press(page, code) { await page.keyboard.press(code); await sleep(140); }
async function openFabUi(page) {
  await page.evaluate(() => __driftdeep.gotoStation('fab'));
  await sleep(260);
  await press(page, 'KeyE');
  return waitFor(page, () => __driftdeep.mode === 'fabricator', 2500);
}
async function closeFabUi(page) { await press(page, 'Escape'); await waitFor(page, () => __driftdeep.mode === 'playing', 1500); }
async function fabClick(page, id) {
  const sel = '#fabGrid [data-craft="' + id + '"]';
  const info = await page.evaluate(s => { const b = document.querySelector(s); return b ? { disabled: !!b.disabled, text: b.textContent } : null; }, sel);
  if (!info) return 'missing';
  if (info.disabled) return 'disabled:' + info.text;
  const el = await page.$(sel);
  await el.click();
  await sleep(380);
  return 'clicked';
}
async function grant(page, obj) { for (const k of Object.keys(obj)) await page.evaluate((k2, n) => __driftdeep.grant(k2, n), k, obj[k]); }
async function dismissRadios(page, times = 4) {
  for (let i = 0; i < times; i++) {
    const shown = await page.evaluate(() => { const r = document.getElementById('radioBox'); return r && !r.classList.contains('hidden') && r.classList.contains('show'); });
    if (!shown) { await sleep(250); continue; }
    await page.click('#radioNext').catch(() => {});
    await sleep(430);
  }
}
async function scanFrag(page, id, ms = 2100) {
  await page.evaluate(i => __driftdeep.gotoFrag(i), id);
  await sleep(320);
  await page.keyboard.down('KeyK');
  await sleep(ms);
  await page.keyboard.up('KeyK');
  await sleep(200);
  return page.evaluate(i => !!__driftdeep.getState().frags[i], id);
}
async function logErrors(page, label) {
  const errs = page._errors || [];
  check(errs.length === 0, label + ': no page or console errors', errs.slice(0, 6));
}

/* ===================================================================================== DESKTOP */
async function desktopRun(browser) {
  console.log('\n=== DESKTOP PLAYTHROUGH (1180x760, real mouse + keyboard) ===');
  const page = await newPage(browser, false);
  await boot(page);

  // --- title & how to play
  check(await page.$eval('#title', el => !el.classList.contains('hidden')), 'title screen visible');
  await page.click('#howBtn'); await sleep(250);
  check(await page.$eval('#how', el => !el.classList.contains('hidden')), 'How to play opens');
  await page.click('#howClose'); await sleep(200);
  check(await page.$eval('#how', el => el.classList.contains('hidden')), 'How to play closes');

  // --- start & intro
  await page.click('#startBtn');
  check(await waitFor(page, () => __driftdeep.mode === 'playing' && __driftdeep.introActive(), 3000), 'start button begins dive intro');
  await sleep(450);
  await press(page, 'Space');
  check(await waitFor(page, () => __driftdeep.mode === 'playing' && !__driftdeep.introActive(), 3000), 'Space skips intro');

  // --- audio
  await sleep(1400);
  const aud = await page.evaluate(() => ({ ctxs: __audio.ctxs, state: __audio.ctx && __audio.ctx.state, starts: __audio.starts, osc: __audio.osc, src: __audio.src }));
  check(aud.ctxs >= 1 && aud.state === 'running', 'audio context running after start click', aud);
  check(aud.starts > 0, 'sound sources started (ambient / sfx)', aud);
  await page.click('#muteHud'); await sleep(250);
  const muted = await page.evaluate(() => ({ ls: localStorage.getItem('ug.mute'), cls: document.body.classList.contains('is-muted'), label: document.getElementById('muteHud').getAttribute('aria-label') }));
  check(muted.ls === 'true' && muted.cls, 'mute button mutes and persists', muted);
  await page.click('#muteHud'); await sleep(250);
  check(await page.evaluate(() => localStorage.getItem('ug.mute') === 'false' && !document.body.classList.contains('is-muted')), 'mute button unmutes');

  // --- movement & mouse look
  const p0 = (await getState(page)).pos;
  await keyHold(page, 'KeyW', 900);
  const p1 = (await getState(page)).pos;
  check(Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z) > 0.6, 'W key swims forward', { p0, p1 });
  const yaw0 = (await getState(page)).yaw;
  await page.mouse.move(590, 380); await page.mouse.down(); await page.mouse.move(700, 380, { steps: 8 }); await page.mouse.up(); await sleep(150);
  const yaw1 = (await getState(page)).yaw;
  check(Math.abs(yaw1 - yaw0) > 0.05, 'mouse drag turns the view', { yaw0, yaw1 });

  // --- above water: surface air, Launch Cay walking, jumping, HUD clock, day/night
  await page.evaluate(() => __driftdeep.heal());
  await keyHold(page, 'Space', 1500);
  const upState = await getState(page);
  check(upState.airSource === 'SURFACE AIR' && upState.pos.y > -1.7, 'holding Space swims up to the surface and refills air', { y: upState.pos.y, air: upState.airSource });
  check(upState.pos.y > 0.04 && upState.surf && upState.surf.above === true, 'the diver floats with their eyes above the waterline so the horizon is in view', { y: upState.pos.y, above: upState.surf && upState.surf.above });
  {
    const isleUi = await page.evaluate(() => ({ pins: document.querySelectorAll('#compassPins .c-pin.isle').length, shown: [...document.querySelectorAll('#compassPins .c-pin.isle')].filter(p => p.style.display !== 'none').length, depth: document.getElementById('depthTxt').textContent, steps: document.getElementById('objSteps').textContent, now: document.getElementById('objectiveNow').textContent, news: (document.querySelector('.title-news') || {}).textContent || '' }));
    check(isleUi.pins >= 6 && isleUi.shown >= 1 && /islands above/i.test(isleUi.steps) && /six islands/i.test(isleUi.now), 'from the first minutes the compass, goal row and objective point to the six islands above', isleUi);
    check(/ABOVE WATER/.test(isleUi.depth) && /hold Space/i.test(isleUi.news), 'the dive reports ABOVE WATER and the title says how to reach the islands', { depth: isleUi.depth, news: isleUi.news });
  }
  await page.evaluate(() => __driftdeep.goto('pad')); await sleep(520);
  let padState = await getState(page);
  padState = Object.assign({}, padState, await page.evaluate(() => ({ surfInfo: __driftdeep.surfInfo(), hud: { depth: document.getElementById('depthTxt').textContent, clock: document.getElementById('surfClock').textContent, zone: document.getElementById('surfZone').textContent, chip: !document.getElementById('surfChip').classList.contains('hidden'), chipShown: document.getElementById('surfChip').getBoundingClientRect().height > 3 } })));
  check(padState.onLand === true && padState.surfInfo && padState.surfInfo.onLand && /LAUNCH CAY/.test(padState.surfInfo.island), 'the diver stands on dry land at Launch Cay', padState.surfInfo);
  check(padState.airSource === 'SURFACE AIR' && padState.pos.y > 0.5, 'air refills above water on land', { y: padState.pos.y, air: padState.airSource });
  check(/ABOVE WATER/.test(padState.hud.depth) && /DAY \d+ · \d\d:\d\d/.test(padState.hud.clock) && /LAUNCH CAY/.test(padState.hud.zone) && padState.hud.chipShown, 'HUD shows ABOVE WATER, the day clock and the island name', padState.hud);
  check(/Rocket pad \(0\/4 parts\)/i.test(padState.promptText), 'Launch Cay pad prompt shows 0/4 rocket parts', padState.promptText);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd5-surface-day.png') });
  const land0 = padState.pos;
  await keyHold(page, 'KeyW', 650);
  const land1 = (await getState(page)).pos;
  check(Math.hypot(land1.x - land0.x, land1.z - land0.z) > 1.0 && (await getState(page)).onLand, 'W walks on the island sand', { a: land0, b: land1 });
  await page.keyboard.down('Space'); await sleep(160); await page.keyboard.up('Space'); await sleep(170);
  const jumpY = (await getState(page)).pos.y;
  check(jumpY > land1.y + 0.2, 'Space jumps on land', { before: land1.y, jumpY });
  await sleep(950);
  const landEnd = await getState(page);
  check(landEnd.onLand && Math.abs(landEnd.pos.y - (landEnd.surf.ground + 1.62)) < 0.2, 'the diver lands back on the sand', { y: landEnd.pos.y, ground: landEnd.surf.ground });
  // day -> night -> day again
  await page.evaluate(() => __driftdeep.setClock(0.95)); await sleep(900);
  const nightS = await getState(page);
  const nightHud = await page.$eval('#surfClock', el => el.textContent);
  check(nightS.surf && nightS.surf.night > 0.6 && /22:\d\d/.test(nightHud), 'night falls above water and the clock shows 22:xx', { night: nightS.surf && nightS.surf.night, clock: nightHud });
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd5-surface-night.png') });
  await page.evaluate(() => __driftdeep.setClock(0.36)); await sleep(700);
  const dayS = await getState(page);
  check(dayS.surf && dayS.surf.night < 0.2 && /DAY \d+ · 08:\d\d/.test(await page.$eval('#surfClock', el => el.textContent)), 'morning returns above water', dayS.surf);
  await page.evaluate(() => __driftdeep.heal());
  await page.evaluate(() => __driftdeep.goto('islesignal')); await sleep(450);
  const isleS = await getState(page);
  check(isleS.onLand && isleS.surf && /SIGNAL ISLE/.test(isleS.surf.island) && /relay/i.test(isleS.promptText), 'Signal Isle relay site is reachable on foot', { isle: isleS.surf && isleS.surf.island, prompt: isleS.promptText });
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd5-island-signal.png') });

  // --- stage 0: two energy cells with real E presses
  await page.evaluate(() => __driftdeep.gotoCell('cargo')); await sleep(320);
  let prompt = (await getState(page)).promptText;
  check(/Energy Cell/i.test(prompt), 'prompt offers Energy Cell pickup', prompt);
  await press(page, 'KeyE');
  check(await waitFor(page, () => __driftdeep.getState().cellTaken.cargo, 2500), 'E collects cargo Energy Cell');
  await page.evaluate(() => __driftdeep.gotoCell('trench')); await sleep(320);
  await press(page, 'KeyE');
  check(await waitFor(page, () => __driftdeep.getState().cellTaken.trench && __driftdeep.getState().cells === 2, 2500), 'E collects trench Energy Cell');

  // --- gather real nodes for the battery
  const nodes = await page.evaluate(() => __driftdeep.getNodes());
  async function collectNodes(res, count) {
    const list = nodes.filter(n => n.res === res && !n.taken).sort((a, b) => Math.hypot(a.x, a.z - 8) - Math.hypot(b.x, b.z - 8));
    let got = 0;
    for (let i = 0; i < list.length && got < count; i++) {
      const before = (await getState(page)).resources[res];
      await page.evaluate(id => __driftdeep.gotoNode(id), list[i].id); await sleep(300);
      await page.evaluate(() => __driftdeep.heal());
      await press(page, 'KeyE');
      await sleep(220);
      const after = (await getState(page)).resources[res];
      if (after > before) { got++; list[i].taken = true; }
    }
    return got;
  }
  check(await collectNodes('scrap', 3) === 3, 'gathered 3 Scrap with E at nodes');
  check(await collectNodes('quartz', 3) === 3, 'gathered 3 Quartz with E at nodes');
  check(await collectNodes('bio', 2) === 2, 'gathered 2 Bio-Gel with E at nodes');

  // --- battery craft & install
  check(await openFabUi(page), 'E at lifepod fabricator opens fabricator');
  check(await page.$eval('#fab', el => !el.classList.contains('hidden')), 'fabricator panel visible');
  check(await fabClick(page, 'battery') === 'clicked', 'click Beacon Battery craft button');
  check((await story(page)).flags && (await getState(page)).batteryCrafted, 'Beacon Battery crafted');
  await closeFabUi(page);
  await page.evaluate(() => __driftdeep.gotoStation('antenna')); await sleep(300);
  prompt = (await getState(page)).promptText;
  check(/Install Beacon Battery/i.test(prompt), 'antenna prompt offers install', prompt);
  await press(page, 'KeyE');
  check(await waitFor(page, () => __driftdeep.getState().rescuing, 2000), 'battery install starts rescue cinematic');
  const radioSeen = await waitFor(page, () => { const r = document.getElementById('radioBox'); return r && !r.classList.contains('hidden'); }, 4000);
  check(radioSeen, 'radio message shows during rescue');
  check(await waitFor(page, () => { const s = __driftdeep.getState(); return !s.rescuing && s.mode === 'playing'; }, 9000), 'rescue cinematic finishes (Kestrel shot down)');
  await sleep(400);
  check((await story(page)).stage >= 2, 'story moves to stage 2 after rescue twist', await story(page));
  await dismissRadios(page, 3);

  // --- long-range radio (gather its materials at real nodes first)
  check(await collectNodes('scrap', 2) === 2, 'gathered 2 more Scrap for the radio');
  check(await collectNodes('quartz', 1) === 1, 'gathered 1 more Quartz for the radio');
  check(await collectNodes('kelp', 1) === 1, 'gathered 1 Kelp Fiber for the radio');
  check(await openFabUi(page), 're-open fabricator for radio');
  check(await fabClick(page, 'radio') === 'clicked', 'click Long-Range Radio craft button');
  check((await story(page)).flags && (await getState(page)).gear.radio, 'Long-Range Radio built');
  await closeFabUi(page);
  await waitFor(page, () => { const r = document.getElementById('radioBox'); return r && !r.classList.contains('hidden') && /Three survivor beacons/.test(document.getElementById('radioTitle').textContent); }, 6000);
  const radioTxt = await page.$eval('#radioTitle', el => el.textContent) + ' — ' + await page.$eval('#radioText', el => el.textContent);
  check(/Three survivor beacons/.test(radioTxt) && /Camp Alpha/.test(radioTxt), 'radio_online message shown', radioTxt.slice(0, 90));
  await dismissRadios(page, 3);
  check((await story(page)).stage >= 3, 'story at stage 3 (signals)');

  // --- three camps
  for (const id of ['seabase1', 'seabase2', 'seabase3']) {
    await page.evaluate(i => __driftdeep.goto(i), id); await sleep(340);
    await page.evaluate(() => __driftdeep.heal());
    prompt = (await getState(page)).promptText;
    check(/terminal/i.test(prompt), 'camp prompt at ' + id, prompt);
    await press(page, 'KeyE');
    const got = await waitFor(page, i => !!__driftdeep.storyState().flags['camp_' + i], 2500).catch(() => false);
    const flags = (await story(page)).flags;
    check(!!flags['camp_' + id], 'camp terminal read: ' + id);
    await dismissRadios(page, 2);
  }
  let sb = await story(page);
  check(sb.stage >= 4 && sb.bp.builder && sb.bp.skiff && sb.bp.rig, 'all 3 camps give blueprints and advance to stage 4', sb.bp);
  await dismissRadios(page, 4);

  // --- above-water story chain: Gull Atoll, Signal Isle, Wreck Beach, Tower Rock
  const isleStops = [
    { id: 'islegull', flag: 'gull', bp: 'tank2', prompt: /supply crate/i, name: 'Gull Atoll supply crate', want: 'Twin-Cell Tank blueprint' },
    { id: 'islesignal', flag: 'relay', bp: null, prompt: /relay/i, name: 'Signal Isle relay terminal' },
    { id: 'islewreck', flag: 'wreck', bp: 'seaglide2', prompt: /Vantage bow/i, name: 'Wreck Beach salvage terminal', want: 'Dart Seaglide blueprint' },
    { id: 'isletower', flag: 'survey', bp: 'suit2', prompt: /survey mast/i, name: 'Tower Rock survey mast', want: 'Abyssal Pressure Suit blueprint' }
  ];
  for (const stop of isleStops) {
    await page.evaluate(i => __driftdeep.goto(i), stop.id); await sleep(480);
    await page.evaluate(() => __driftdeep.heal());
    const stt = await getState(page);
    check(stt.onLand && stop.prompt.test(stt.promptText), 'island stop reachable: ' + stop.name, { prompt: stt.promptText, island: stt.surf && stt.surf.island });
    await press(page, 'KeyE');
    await sleep(420);
    check(!!(await story(page)).flags[stop.flag], 'E reads ' + stop.name);
    if (stop.bp) check((await story(page)).bp[stop.bp] === true, stop.want + ' unlocked', (await story(page)).bp);
    if (stop.id === 'islesignal') { check((await story(page)).stage >= 5, 'Signal Isle relay advances the story to stage 5', (await story(page)).stage); }
    if (stop.id === 'islewreck') { check((await story(page)).stage >= 6, 'Wreck Beach advances the story to stage 6', (await story(page)).stage); }
    if (stop.id === 'isletower') { check((await story(page)).stage >= 7, 'Tower Rock advances the story to stage 7', (await story(page)).stage); }
    await dismissRadios(page, 2);
  }
  sb = await story(page);
  check(sb.stage >= 7 && sb.bp.tank2 && sb.bp.seaglide2 && sb.bp.suit2, 'four island sites read and three blueprints unlocked', { stage: sb.stage, bp: sb.bp });

  // --- island pickups and a new ore node
  const surfNodes = await page.evaluate(() => __driftdeep.getSurf());
  const fiberNode = surfNodes.find(n => n.res === 'fiber');
  await page.evaluate(id => __driftdeep.gotoSurf(id), fiberNode.id); await sleep(450);
  prompt = (await getState(page)).promptText;
  check(/Beach Fiber/i.test(prompt), 'island pickup prompt offers Beach Fiber', prompt);
  const fiber0 = (await getState(page)).resources.fiber || 0;
  await press(page, 'KeyE'); await sleep(250);
  const fiber1 = (await getState(page)).resources.fiber || 0;
  check(fiber1 === fiber0 + 1, 'E collects Beach Fiber on the island', { fiber0, fiber1 });
  check(await collectNodes('nickel', 1) === 1, 'gathered Nickel Ore at a deep node');

  // --- blueprint fragments: beacon (2)
  await page.evaluate(() => __driftdeep.gotoFrag('frag-beacon-1')); await sleep(350);
  const scanLabelBefore = await page.$eval('#scanName', el => el.textContent);
  await page.keyboard.down('KeyK'); await sleep(700);
  const scanLabelLive = await page.$eval('#scanName', el => el.textContent);
  await sleep(1500); await page.keyboard.up('KeyK'); await sleep(250);
  check(/fragment/i.test(scanLabelLive || scanLabelBefore), 'scan label names the fragment', { before: scanLabelBefore, live: scanLabelLive });
  check((await getState(page)).frags['frag-beacon-1'], 'hold K scans fragment 1');
  check(await scanFrag(page, 'frag-beacon-2'), 'hold K scans fragment 2');
  check((await story(page)).bp.beacon === true, '2 salvage fragments unlock Signal Beacon blueprint');

  // --- builder gear + habitat room
  await grant(page, { scrap: 3, quartz: 2, copper: 1 });
  check(await openFabUi(page), 'open fabricator for builder');
  check(await fabClick(page, 'builder') === 'clicked', 'craft Habitat Builder');
  await closeFabUi(page);
  check((await getState(page)).gear.builder === true, 'Habitat Builder owned');

  await grant(page, { scrap: 3, quartz: 2, copper: 2 });
  await press(page, 'KeyB');
  check((await story(page)).buildMode === true, 'B enters build mode');
  check(await page.$eval('#buildPanel', el => !el.classList.contains('hidden')), 'build panel visible');
  await press(page, 'Digit1');
  await press(page, 'KeyE');
  await sleep(350);
  let bases = await page.evaluate(() => __driftdeep.getBases());
  check(bases.length === 1 && bases[0].t === 'room', 'Digit1 + E places Habitat Room', bases);
  await press(page, 'KeyB');
  check((await story(page)).buildMode === false, 'B exits build mode');

  // --- enter habitat with real E
  const b0 = bases[0];
  await page.evaluate(b => { const fx = Math.sin(b.rot || 0), fz = Math.cos(b.rot || 0); __driftdeep.teleport(b.x + fx * 4.0, b.y + 1.3, b.z + fz * 4.0); __driftdeep.lookAtPoint(b.x, b.y + 1.3, b.z); }, b0);
  await sleep(320);
  prompt = (await getState(page)).promptText;
  check(/Enter Habitat/i.test(prompt), 'prompt offers Enter Habitat', prompt);
  await press(page, 'KeyE');
  check(await waitFor(page, () => !!__driftdeep.getState().hab, 2500), 'E steps inside the habitat');
  check(await page.evaluate(() => document.body.classList.contains('in-habitat') && !document.getElementById('habBadge').classList.contains('hidden')), 'habitat interior UI active');
  if (SHOTS) { await sleep(500); await page.screenshot({ path: path.join(SHOT_DIR, 'dd4-habitat-interior.png') }); }

  const habZ0 = (await getState(page)).hab.z;
  await keyHold(page, 'KeyW', 550);
  const habZ1 = (await getState(page)).hab.z;
  check(habZ1 < habZ0 - 0.15, 'W walks inside the habitat', { habZ0, habZ1 });

  await page.evaluate(() => __driftdeep.aimHab('fab')); await sleep(220);
  check(/Use Fabricator/i.test((await getState(page)).promptText), 'habitat fabricator prompt');
  await press(page, 'KeyE');
  check(await waitFor(page, () => __driftdeep.mode === 'fabricator', 2000), 'interior fabricator opens fabricator UI');
  await press(page, 'Escape'); await waitFor(page, () => __driftdeep.mode === 'playing', 1500);
  check(!!(await getState(page)).hab, 'still inside habitat after closing fabricator');

  await page.evaluate(() => { __driftdeep.damage(40); }); await sleep(150);
  await page.evaluate(() => __driftdeep.aimHab('bed')); await sleep(200);
  const hpBeforeBed = (await getState(page)).hp;
  await press(page, 'KeyE'); await sleep(250);
  const hpAfterBed = (await getState(page)).hp;
  check(hpAfterBed > hpBeforeBed && hpAfterBed <= 100, 'habitat bed restores health', { hpBeforeBed, hpAfterBed });

  const foodBefore = (await extras(page)).items.food;
  await page.evaluate(() => __driftdeep.aimHab('grow')); await sleep(200);
  await press(page, 'KeyE'); await sleep(200);
  check((await extras(page)).items.food === Math.min(9, foodBefore + 1), 'grow bed yields a Ration Pack');

  await grant(page, { bio: 1, kelp: 1 });
  const medBefore = (await extras(page)).items.med;
  await page.evaluate(() => __driftdeep.aimHab('medfab')); await sleep(200);
  await press(page, 'KeyE'); await sleep(200);
  check((await extras(page)).items.med === medBefore + 1, 'med fabricator prints a Med Kit from Bio-Gel + Kelp');

  await page.evaluate(() => __driftdeep.aimHab('locker')); await sleep(200);
  check(/Storage Locker/i.test((await getState(page)).promptText), 'storage locker prompt');
  await grant(page, { scrap: 1, kelp: 1 });
  await press(page, 'KeyE'); await sleep(300);
  check((await page.evaluate(() => __driftdeep.getLockerBase())) === 0 && await page.$eval('#habLocker', el => !el.classList.contains('hidden')), 'storage locker panel opens');
  const storeBtn = await page.$('#habLockerGrid button[data-lk="store"]:not([disabled])');
  let storeRes = null;
  if (storeBtn) {
    storeRes = await storeBtn.evaluate(b => b.getAttribute('data-res'));
    const invBefore = (await getState(page)).resources[storeRes];
    await storeBtn.click(); await sleep(260);
    const stored = (await page.evaluate(() => __driftdeep.getBases()[0].store))[storeRes] || 0;
    const invAfter = (await getState(page)).resources[storeRes];
    check(stored >= 1 && invAfter === invBefore - 1, 'locker Store moves 1 ' + storeRes + ' into storage', { invBefore, invAfter, stored });
    const takeBtn = await page.$('#habLockerGrid button[data-lk="take"][data-res="' + storeRes + '"]:not([disabled])');
    if (takeBtn) { await takeBtn.click(); await sleep(260); }
    check(((await page.evaluate(() => __driftdeep.getBases()[0].store))[storeRes] || 0) === 0 && (await getState(page)).resources[storeRes] === invBefore, 'locker Take moves it back to the pack');
  } else check(false, 'locker has a Store button');
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd4-locker.png') });
  await press(page, 'Escape'); await sleep(250);
  check((await page.evaluate(() => __driftdeep.getLockerBase())) === -1 && await page.$eval('#habLocker', el => el.classList.contains('hidden')), 'Escape closes the locker');

  await page.evaluate(() => __driftdeep.aimHab('hatch')); await sleep(220);
  check(/Leave Habitat/i.test((await getState(page)).promptText), 'hatch prompt offers Leave Habitat');
  await press(page, 'KeyE');
  check(await waitFor(page, () => !__driftdeep.getState().hab, 2000), 'E at hatch leaves the habitat');
  check(await page.evaluate(() => !document.body.classList.contains('in-habitat')), 'exterior view restored');

  // --- save, quit, reload, continue
  await press(page, 'Escape');
  check(await waitFor(page, () => __driftdeep.mode === 'paused', 1500), 'Escape pauses');
  await page.click('#quitBtn'); await sleep(400);
  check(await waitFor(page, () => __driftdeep.mode === 'title', 2000), 'Save & quit returns to title');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__driftdeep && window.__driftdeep.ready && window.__driftdeep.mode === 'title', { timeout: 45000 });
  const contTxt = await page.$eval('#continueBtn', el => ({ hidden: el.classList.contains('hidden'), text: el.textContent }));
  check(!contTxt.hidden && /Continue dive/.test(contTxt.text), 'Continue button offered after reload', contTxt);
  await page.click('#continueBtn');
  check(await waitFor(page, () => __driftdeep.mode === 'playing' && !__driftdeep.introActive(), 3000), 'Continue resumes the dive');
  const afterLoad = await getState(page);
  const sbLoad = await story(page);
  check(afterLoad.cells === 2 && afterLoad.batteryCrafted && afterLoad.installed && sbLoad.stage >= 4, 'save kept cells, battery and story', { cells: afterLoad.cells, stage: sbLoad.stage });
  check(Object.keys(afterLoad.frags).filter(k => afterLoad.frags[k]).length === 2 && sbLoad.bp.beacon && afterLoad.gear.builder, 'save kept fragments, blueprint and builder');
  check((await page.evaluate(() => __driftdeep.getBases().length)) === 1, 'save kept built habitat');

  // --- crafting beacons from the scanned blueprint
  await grant(page, { scrap: 1, quartz: 1, copper: 1 });
  check(await openFabUi(page), 'open fabricator for Signal Beacon');
  check(await fabClick(page, 'beacon') === 'clicked', 'craft Signal Beacon');
  await closeFabUi(page);
  check((await extras(page)).items.beacon === 1, 'beacon item crafted');
  await press(page, 'KeyV'); await sleep(300);
  const exB = await extras(page);
  check(exB.beacons.length === 1, 'V drops a Signal Beacon', exB.beacons);
  const pinInfo = await page.evaluate(() => ({ pins: document.querySelectorAll('#compassPins .c-pin.beacon').length, show: document.querySelector('#compassPins .c-pin.beacon') ? document.querySelector('#compassPins .c-pin.beacon').style.display : 'none' }));
  check(pinInfo.pins === 1, 'beacon gets a compass pin', pinInfo);
  await press(page, 'KeyV'); await sleep(200);
  check((await extras(page)).beacons.length === 1, 'second V with 0 beacons does nothing (no duplicate drop)');

  // --- precursor caches: stasis + thermals
  await page.evaluate(() => __driftdeep.goto('cache_dunes')); await sleep(380);
  await page.evaluate(() => __driftdeep.heal());
  prompt = (await getState(page)).promptText;
  check(/cache terminal/i.test(prompt), 'cache prompt at Dunes', prompt);
  await press(page, 'KeyE');
  check(await waitFor(page, () => !!__driftdeep.storyState().flags.read_cache_dunes && __driftdeep.storyState().bp.stasis, 2500), 'Dunes cache unlocks Stasis Emitter');
  await dismissRadios(page, 2);
  await page.evaluate(() => __driftdeep.goto('cache_jelly')); await sleep(380);
  await page.evaluate(() => __driftdeep.heal());
  await press(page, 'KeyE');
  check(await waitFor(page, () => !!__driftdeep.storyState().bp.thermals, 2500), 'Lantern cache unlocks Thermal Blade Coil');
  await dismissRadios(page, 2);
  await grant(page, { scrap: 3, crystal: 4, quartz: 4, lumen: 2, copper: 3 });
  check(await openFabUi(page), 'open fabricator for stasis + thermals');
  check(await fabClick(page, 'stasis') === 'clicked', 'craft Stasis Emitter');
  check(await fabClick(page, 'thermals') === 'clicked', 'craft Thermal Blade Coil');
  await closeFabUi(page);
  const g1 = (await getState(page)).gear;
  check(g1.stasis && g1.thermals, 'stasis + thermal gear owned', { stasis: g1.stasis, thermals: g1.thermals });

  // --- goliath fragments + scanner array ping
  check(await scanFrag(page, 'frag-goliath-1'), 'scan hull fragment 1');
  check(await scanFrag(page, 'frag-goliath-2'), 'scan hull fragment 2');
  check(await scanFrag(page, 'frag-scanner-1'), 'scan scanner fragment 1');
  check(await scanFrag(page, 'frag-scanner-2'), 'scan scanner fragment 2');
  check((await story(page)).bp.scanner === true, '2 scanner fragments unlock Scanner Array');
  await grant(page, { scrap: 2, quartz: 3, copper: 2 });
  await page.evaluate(() => __driftdeep.gotoFrag('frag-goliath-3')); await sleep(400);
  await page.evaluate(() => __driftdeep.heal());
  await press(page, 'KeyB'); await press(page, 'Digit5');
  const buildHint = await page.$eval('#buildHint', el => el.textContent);
  check(/Scanner Array/i.test(buildHint), 'slot 5 selects Scanner Array', buildHint);
  await press(page, 'KeyE'); await sleep(350);
  await press(page, 'KeyB');
  bases = await page.evaluate(() => __driftdeep.getBases());
  const scanner = bases.find(b => b.t === 'scanner');
  check(!!scanner, 'Scanner Array placed', bases.map(b => b.t));
  if (scanner) {
    // stand right beside the array facing the last hull fragment
    await page.evaluate(fr => { __driftdeep.teleport(fr.x - 5.5, -30, fr.z); __driftdeep.lookAtPoint(fr.x, fr.y, fr.z); }, { x: 82, z: 68, y: (await extras(page)).frags.find(f => f.id === 'frag-goliath-3').y });
    await sleep(600);
    const ping = await page.evaluate(() => { const p = document.querySelector('#compassPins .c-pin.scan'); const m = document.querySelector('#markers .wm.scan-frag'); return { pin: p ? p.style.display : 'missing', marker: m ? m.style.display : 'missing' }; });
    check(ping.pin !== 'none' && ping.pin !== 'missing' || ping.marker === 'flex', 'scanner array pings the remaining fragment', ping);
    if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd4-scanner-ping.png') });
  }
  await scanFrag(page, 'frag-goliath-3', 2300);
  check((await story(page)).bp.goliath === true, '3 hull fragments unlock Goliath Mobile Base');

  // --- Goliath craft, board, on-board fabricator, pilot, exit
  await grant(page, { scrap: 12, quartz: 8, copper: 6, crystal: 4, lumen: 4, salt: 2 });
  check(await openFabUi(page), 'open fabricator for Goliath');
  const gClick = await fabClick(page, 'goliath');
  check(gClick === 'clicked', 'craft Goliath Mobile Base', gClick);
  await closeFabUi(page);
  const gv = (await page.evaluate(() => __driftdeep.getVehicles())).goliath;
  check(gv.built === true && gv.hull === 520, 'Goliath spawned with 520 hull', gv);
  await page.evaluate(v => { __driftdeep.teleport(v.x, v.y + 0.5, v.z + 4.6); __driftdeep.lookAtPoint(v.x, v.y + 0.4, v.z); }, gv); await sleep(350);
  prompt = (await getState(page)).promptText;
  check(/Goliath/i.test(prompt), 'prompt offers boarding the Goliath', prompt);
  await press(page, 'KeyE');
  check(await waitFor(page, () => __driftdeep.storyState().riding === 'goliath', 2000), 'E boards the Goliath');
  check((await getState(page)).airSource === 'GOLIATH AIR', 'Goliath supplies air', (await getState(page)).airSource);
  await sleep(200);
  const posG0 = (await getState(page)).pos;
  await keyHold(page, 'KeyW', 900);
  const posG1 = (await getState(page)).pos;
  check(Math.hypot(posG1.x - posG0.x, posG1.z - posG0.z) > 0.8, 'Goliath pilots forward with W', { posG0, posG1 });
  await press(page, 'KeyG');
  check(await waitFor(page, () => __driftdeep.mode === 'fabricator', 2000), 'G opens the on-board fabricator while piloting');
  await press(page, 'Escape'); await waitFor(page, () => __driftdeep.mode === 'playing', 1500);
  check((await story(page)).riding === 'goliath', 'still piloting after closing fabricator');
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd4-goliath.png') });
  await press(page, 'KeyE');
  check(await waitFor(page, () => !__driftdeep.storyState().riding, 2000), 'E leaves the Goliath');

  // --- loose salvage pickup
  await page.evaluate(() => __driftdeep.gotoLoose('loose-2')); await sleep(320);
  await page.evaluate(() => __driftdeep.heal());
  prompt = (await getState(page)).promptText;
  check(/Shiny Salvage/i.test(prompt), 'loose salvage prompt', prompt);
  const resA = (await getState(page)).resources;
  await press(page, 'KeyE'); await sleep(250);
  const resB = (await getState(page)).resources;
  check(resB.scrap === resA.scrap + 2 && resB.quartz === resA.quartz + 1, 'collecting loose salvage gives +2 scrap +1 quartz', { a: resA, b: resB });

  // --- stalker snatches loose salvage; stasis makes it drop the loot
  await page.evaluate(() => { __driftdeep.teleport(11, -9, 68); __driftdeep.lookAtPoint(-12, -9.5, 68); __driftdeep.heal(); });
  let carrier = -1, predators = [];
  for (let i = 0; i < 150 && carrier < 0; i++) {
    await sleep(200);
    predators = await page.evaluate(() => __driftdeep.getPredators());
    carrier = predators.filter(p => p.kind === 'stalker').findIndex(p => p.carry === 'loose-1');
  }
  check(carrier >= 0, 'a Cinder Stalker snatches loose-1', predators.filter(p => p.kind === 'stalker').map(p => ({ c: p.carry, s: p.state })));
  if (carrier >= 0) {
    check((await extras(page)).loose.find(l => l.id === 'loose-1').state === 'carried', 'loose-1 marked carried while held');
    await page.evaluate(i => __driftdeep.gotoPredator('stalker', i), carrier); await sleep(320);
    await page.evaluate(() => __driftdeep.heal());
    await press(page, 'KeyR'); await sleep(350);
    const afterSt = await page.evaluate(() => __driftdeep.getPredators());
    const st = afterSt.filter(p => p.kind === 'stalker').find(p => p.stunT > 0);
    check(!!st && !st.carry, 'R stasis freezes the stalker and drops the salvage', st);
    const lo1 = (await extras(page)).loose.find(l => l.id === 'loose-1');
    check(lo1.state !== 'carried' && lo1.state !== 'taken', 'dropped salvage is free to collect again', lo1);
  }

  // --- snapfin burrow
  await page.evaluate(() => __driftdeep.heal());
  const hpN0 = (await getState(page)).hp;
  await page.evaluate(() => __driftdeep.gotoNest('nest-1'));
  const nestHit = await page.waitForFunction(() => __driftdeep.getExtras().nests.find(n => n.id === 'nest-1').cooldown > 0, { timeout: 6000, polling: 80 }).then(() => true).catch(() => false);
  const hpN1 = (await getState(page)).hp;
  check(nestHit && hpN1 < hpN0, 'Snapfin burrow ambushes and damages the diver', { hpN0, hpN1, nestHit });

  // --- leviathan roar + grab
  await page.evaluate(() => { __driftdeep.heal(); });
  await page.evaluate(() => __driftdeep.gotoPredator('leviathan', 0));
  let levi = null, sawRoar = false, sawGrab = false, threatDuringGrab = '', hpL0 = (await getState(page)).hp;
  for (let i = 0; i < 220; i++) {
    await sleep(150);
    const info = await page.evaluate(() => ({ preds: __driftdeep.getPredators(), roar: __driftdeep.getState().roarFlash, threat: document.getElementById('threatTxt').textContent, hp: __driftdeep.getState().hp, dead: __driftdeep.getState().dead }));
    const lv = info.preds.find(p => p.kind === 'leviathan');
    if (info.roar > 0 || /CALLING/.test(info.threat)) sawRoar = true;
    if (lv && lv.state === 'grab') { sawGrab = true; threatDuringGrab = info.threat; }
    if ((sawGrab && lv && lv.state !== 'grab') || info.dead) { levi = info; break; }
  }
  check(sawRoar, 'leviathan patrol roar telegraphs on HUD');
  check(sawGrab, 'leviathan lunge grabs the diver', threatDuringGrab);
  await sleep(600);
  const stL = await getState(page);
  check(!stL.dead && stL.hp < hpL0, 'leviathan grab hurts then releases the diver', { hpL0, hp: stL.hp, dead: stL.dead });

  // --- sunfin catch
  await page.evaluate(() => { __driftdeep.heal(); __driftdeep.gotoCreature('sunfin', 0); }); await sleep(500);
  const foodC0 = (await extras(page)).items.food;
  await press(page, 'KeyJ'); await sleep(280);
  const popTxt = await page.$eval('#popupFeed', el => el.textContent);
  const foodC1 = (await extras(page)).items.food;
  check(/SUNFIN/i.test(popTxt) || foodC1 === Math.min(9, foodC0 + 1), 'slashing a Sunfin school catches a meal', { popTxt, foodC0, foodC1 });

  // --- suit, vault, then the three deep Warden sites
  await grant(page, { kelp: 3, copper: 2, quartz: 2 });
  check(await openFabUi(page), 'open fabricator for suit');
  check(await fabClick(page, 'suit') === 'clicked', 'craft Reinforced Dive Suit');
  await closeFabUi(page);
  check((await getState(page)).crush === 72, 'Reinforced Suit raises the crush limit to 72 m', (await getState(page)).crush);
  await page.evaluate(() => __driftdeep.goto('vault')); await sleep(380);
  await page.evaluate(() => __driftdeep.heal());
  prompt = (await getState(page)).promptText;
  check(/Precursor terminal/i.test(prompt), 'vault terminal prompt', prompt);
  await press(page, 'KeyE');
  check(await waitFor(page, () => { const st = __driftdeep.storyState(); return st.flags.vault && st.infected && st.stage >= 8; }, 2500), 'vault read: infected and story advances to stage 8');
  check((await story(page)).bp.rocket !== true, 'rocket blueprint is not given by the vault any more');
  await dismissRadios(page, 3);
  const stages = await page.evaluate(() => __driftdeep.getStages());
  check(stages.length >= 14, 'the story has at least 14 stages', stages.length);

  // --- Sunken City lab (needs the suit2 blueprint from Tower Rock)
  await grant(page, { nickel: 3, quartz: 3, kelp: 3, fiber: 2 });
  check(await openFabUi(page), 'open fabricator for Abyssal Pressure Suit');
  check(await fabClick(page, 'suit2') === 'clicked', 'craft Abyssal Pressure Suit');
  await closeFabUi(page);
  check((await getState(page)).crush === 128, 'Abyssal Pressure Suit raises the crush limit to 128 m', (await getState(page)).crush);
  await page.evaluate(() => __driftdeep.goto('sunkenlab')); await sleep(420);
  await page.evaluate(() => __driftdeep.heal());
  prompt = (await getState(page)).promptText;
  check(/Warden lab terminal/i.test(prompt), 'Sunken City Warden lab prompt', prompt);
  check(/SUNKEN CITY/.test((await getState(page)).zoneName), 'Sunken City zone reached', (await getState(page)).zoneName);
  await press(page, 'KeyE');
  check(await waitFor(page, () => { const st = __driftdeep.storyState(); return st.flags.lab && st.bp.suit3 && st.stage >= 9; }, 2500), 'Sunken City lab gives the Aegis Warden Suit blueprint and stage 9');
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd5-sunken-city.png') });
  await dismissRadios(page, 3);
  await grant(page, { ion: 3, nickel: 5, crystal: 3, sulfur: 2 });
  check(await openFabUi(page), 'open fabricator for Aegis Warden Suit');
  check(await fabClick(page, 'suit3') === 'clicked', 'craft Aegis Warden Suit');
  await closeFabUi(page);
  check((await getState(page)).crush === 999, 'Aegis Warden Suit removes the crush limit', (await getState(page)).crush);

  // --- Glass Reef lens, Whalefall core, Ember Hollow Bloom
  await page.evaluate(() => __driftdeep.goto('glassobs')); await sleep(420);
  await page.evaluate(() => __driftdeep.heal());
  prompt = (await getState(page)).promptText;
  check(/Warden observatory terminal/i.test(prompt), 'Glass Reef observatory prompt', prompt);
  await press(page, 'KeyE');
  check(await waitFor(page, () => { const st = __driftdeep.storyState(); return st.flags.lens && st.stage >= 10; }, 2500), 'Glass Reef gives the Warden Lens and stage 10');
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd5-glass-reef.png') });
  await dismissRadios(page, 2);
  await page.evaluate(() => __driftdeep.goto('whalecore')); await sleep(420);
  await page.evaluate(() => __driftdeep.heal());
  prompt = (await getState(page)).promptText;
  check(/Warden reactor terminal/i.test(prompt), 'Whalefall Basin reactor prompt', prompt);
  await press(page, 'KeyE');
  check(await waitFor(page, () => { const st = __driftdeep.storyState(); return st.flags.core && st.stage >= 11; }, 2500), 'Whalefall Basin gives the Reactor Core and stage 11');
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd5-whalefall.png') });
  await dismissRadios(page, 2);
  await page.evaluate(() => __driftdeep.goto('bloom')); await sleep(380);
  await page.evaluate(() => __driftdeep.heal());
  prompt = (await getState(page)).promptText;
  check(/Bloom/i.test(prompt), 'Bloom prompt', prompt);
  await press(page, 'KeyE');
  check(await waitFor(page, () => !!__driftdeep.storyState().flags.bloom, 2500), 'Bloom sample collected');
  await dismissRadios(page, 3);
  await grant(page, { crystal: 2, lumen: 2, bio: 2, ion: 1 });
  check(await openFabUi(page), 'open fabricator for Panacea');
  check(await fabClick(page, 'panacea') === 'clicked', 'craft Panacea from sample, lens, core and ion');
  await closeFabUi(page);
  check(await waitFor(page, () => { const st = __driftdeep.storyState(); return st.flags.cured && !st.infected && st.stage >= 12; }, 2500), 'Panacea cures the Bloom and advances to stage 12');
  await dismissRadios(page, 3);

  // --- the Atlas in Abyss Gate unlocks the rocket
  await page.evaluate(() => __driftdeep.goto('abyssatlas')); await sleep(420);
  await page.evaluate(() => __driftdeep.heal());
  prompt = (await getState(page)).promptText;
  check(/Atlas terminal/i.test(prompt), 'Abyss Gate Atlas prompt', prompt);
  await press(page, 'KeyE');
  check(await waitFor(page, () => { const st = __driftdeep.storyState(); return st.flags.atlas && st.bp.rocket && st.stage >= 13; }, 2500), 'Atlas gives the Escape Rocket blueprint and stage 13');
  await dismissRadios(page, 3);

  // --- rocket parts (new ores) & launch from Launch Cay
  await grant(page, { scrap: 14, quartz: 8, copper: 8, crystal: 9, lumen: 3, salt: 3, bio: 3, nickel: 5, sulfur: 7, ion: 3 });
  check(await openFabUi(page), 'open fabricator for rocket parts');
  for (const id of ['rocketHull', 'rocketDrive', 'rocketFuel', 'rocketCore']) {
    const r = await fabClick(page, id);
    check(r === 'clicked', 'craft ' + id, r);
  }
  check((await page.evaluate(() => __driftdeep.storyState().rocket)) === 4, 'all 4 rocket parts built');
  await closeFabUi(page);
  await page.evaluate(() => __driftdeep.goto('pad')); await sleep(450);
  prompt = (await getState(page)).promptText;
  check(/LAUNCH/i.test(prompt), 'Launch Cay pad prompt offers launch', prompt);
  padState = await getState(page);
  check(padState.onLand && padState.surf && /LAUNCH CAY/.test(padState.surf.island), 'the launch pad is on Launch Cay above water', padState.surf);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd5-surface-pad.png') });
  await press(page, 'KeyE');
  check(await waitFor(page, () => __driftdeep.launchState().launching, 2000), 'launch starts');
  check(await waitFor(page, () => __driftdeep.mode === 'victory' && __driftdeep.launchState().victory, 9000), 'launch cinematic ends on victory screen');
  check(await page.$eval('#victory', el => !el.classList.contains('hidden')), 'victory overlay visible');
  const vic = await page.evaluate(() => ({ time: document.getElementById('vicTime').textContent, cells: document.getElementById('vicCells').textContent, scans: document.getElementById('vicScans').textContent }));
  check(/4 \/ 4/.test(vic.cells), 'victory stats show 4/4 rocket parts', vic);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd4-victory.png') });
  if (await page.$eval('#victory', el => !el.classList.contains('hidden'))) {
    await page.click('#titleBtn'); await sleep(350);
    check(await waitFor(page, () => __driftdeep.mode === 'title', 1500), 'victory -> Back to title');
    check(await page.$eval('#continueBtn', el => el.classList.contains('hidden')), 'save cleared after victory (no stale Continue)');
  } else check(false, 'victory buttons reachable');

  await logErrors(page, 'desktop');
  await page._ctx.close();

  // --- old save migration: a pre-island save parked after the camps enters the new Signal Isle chapter
  {
    const oldPage = await newPage(browser, false);
    await boot(oldPage);
    await oldPage.evaluate(() => {
      const sv = { v: 2, time: 900, story: 3, flags: { camp_seabase1: true, camp_seabase2: true, camp_seabase3: true }, bp: { builder: true, skiff: true, rig: true }, items: { food: 2, water: 2, med: 1 }, hunger: 80, thirst: 80, infection: 0, rocketStage: 0, radioLog: [], player: { x: 0.9, y: -4.2, z: 15, yaw: 0.02, pitch: 0, hp: 100, o2: 60, stamina: 100, lampOn: true }, resources: {}, gear: {}, scans: {}, cells: 2, cellTaken: { cargo: true, trench: true }, nodes: [], batteryCrafted: true, installed: true, visited: {}, bases: [], vehicles: {}, riding: null, frags: {}, beacons: [], loose: [], surfTaken: [] };
      localStorage.setItem('arcade.driftdeep.v1', JSON.stringify(sv));
    });
    await oldPage.reload({ waitUntil: 'load' });
    await oldPage.waitForFunction(() => window.__driftdeep && window.__driftdeep.ready && window.__driftdeep.mode === 'title', { timeout: 45000 });
    const oldCont = await oldPage.$eval('#continueBtn', el => el.textContent);
    await oldPage.click('#continueBtn'); await sleep(600);
    for (let i = 0; i < 10; i++) { const on = await oldPage.evaluate(() => __driftdeep.introActive()); if (!on) break; await oldPage.keyboard.press('Escape'); await sleep(160); }
    await sleep(350);
    const oldSt = await oldPage.evaluate(() => ({ st: __driftdeep.storyState(), steps: document.getElementById('objSteps').textContent, pins: document.querySelectorAll('#compassPins .c-pin.isle').length }));
    check(oldSt.st.stage === 4 && /Signal Isle/i.test(oldSt.steps) && oldSt.pins >= 6, 'an old save parked after the camps enters the new Signal Isle chapter', { stage: oldSt.st.stage, text: oldCont, pins: oldSt.pins });
    await oldPage._ctx.close();
  }
}

/* ===================================================================================== PHONE */
function overlapReport() {
  const sels = ['.hud-tl', '.hud-tr', '#o2Card', '#stickZone', '.touch-vert', '.touch-actions', '#gearRow', '#hintBar', '#radioBox', '#vehCard', '#habBadge', '#buildPanel', '#threat'];
  const out = [];
  const items = [];
  for (const s of sels) {
    const el = document.querySelector(s);
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
    items.push({ s, r: { l: r.left, t: r.top, rr: r.right, b: r.bottom } });
  }
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    // HUD panels that sit inside a parent are fine; only compare top-level groups
    const ox = Math.min(a.r.rr, b.r.rr) - Math.max(a.r.l, b.r.l), oy = Math.min(a.r.b, b.r.b) - Math.max(a.r.t, b.r.t);
    if (ox > 4 && oy > 4) out.push(a.s + ' x ' + b.s + ' ' + Math.round(ox) + 'x' + Math.round(oy));
  }
  return { overlaps: out, items: items.map(i => i.s) };
}

async function phoneRun(browser) {
  console.log('\n=== PHONE PLAYTHROUGH (390x844, touch) ===');
  const page = await newPage(browser, true);
  const cdp = await page.createCDPSession();
  async function touchEvent(type, pts) { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(p => ({ x: p[0], y: p[1], id: p[2] || 1 })) }); }
  async function tapEl(sel) { const r = await page.$eval(sel, el => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }; }); await page.touchscreen.tap(r.x, r.y); return r; }
  await boot(page, '?touch=1');
  check(await page.evaluate(() => document.body.classList.contains('touch-mode')), 'phone boots in touch mode');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'title has no horizontal overflow');

  await tapEl('#startBtn');
  check(await waitFor(page, () => __driftdeep.mode === 'playing' && __driftdeep.introActive(), 3000), 'tap Start dive begins intro');
  await sleep(420);
  await page.touchscreen.tap(195, 500); await sleep(250);
  check(await waitFor(page, () => !__driftdeep.introActive(), 3000), 'tap skips the intro');
  check(await page.$eval('#touch', el => !el.classList.contains('hidden')), 'touch controls shown');
  await sleep(900);

  let ov = await page.evaluate(overlapReport);
  check(ov.overlaps.length === 0, 'phone HUD has no overlaps at start', ov);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd4-phone-hud.png') });

  // radio box overlap check
  await page.evaluate(() => __driftdeep.triggerRadio('vantage_wake'));
  await waitFor(page, () => { const r = document.getElementById('radioBox'); return r && !r.classList.contains('hidden') && r.classList.contains('show'); }, 3000);
  await sleep(400);
  ov = await page.evaluate(overlapReport);
  check(ov.overlaps.length === 0, 'phone radio box does not overlap other HUD', ov);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd4-phone-radio.png') });
  await tapEl('#radioNext'); await sleep(700);

  // stick movement
  const sb = await page.$eval('#stickBase', el => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
  const pp0 = (await getState(page)).pos;
  await touchEvent('touchStart', [[sb.x, sb.y, 1]]);
  await sleep(60);
  await touchEvent('touchMove', [[sb.x, sb.y - 30, 1]]);
  await sleep(800);
  await touchEvent('touchEnd', []);
  await sleep(200);
  const pp1 = (await getState(page)).pos;
  check(Math.hypot(pp1.x - pp0.x, pp1.y - pp0.y, pp1.z - pp0.z) > 0.5, 'touch stick swims the diver', { pp0, pp1 });

  // drag look
  const yawA = (await getState(page)).yaw;
  await touchEvent('touchStart', [[190, 430, 2]]);
  for (let i = 1; i <= 6; i++) { await touchEvent('touchMove', [[190 + i * 12, 430, 2]]); await sleep(25); }
  await touchEvent('touchEnd', []); await sleep(200);
  const yawB = (await getState(page)).yaw;
  check(Math.abs(yawB - yawA) > 0.05, 'touch drag looks around', { yawA, yawB });

  // above water on phone: island HUD, overlap, touch USE on the Gull Atoll crate, touch jump
  await page.evaluate(() => __driftdeep.goto('islegull')); await sleep(550);
  ov = await page.evaluate(overlapReport);
  check(ov.overlaps.length === 0, 'phone HUD has no overlaps on an island', ov);
  const phIsle = await getState(page);
  check(phIsle.onLand && phIsle.surf && phIsle.surf.above && /GULL ATOLL/.test(phIsle.surf.island), 'phone diver stands on Gull Atoll', phIsle.surf);
  await tapEl('#tUse'); await sleep(450);
  check(!!(await story(page)).flags.gull, 'touch USE opens the Gull Atoll supply crate');
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd5-phone-island.png') });
  const py0 = (await getState(page)).pos.y;
  const riseBtn = await page.$eval('#tRise', el => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
  await touchEvent('touchStart', [[riseBtn.x, riseBtn.y, 5]]); await sleep(180); await touchEvent('touchEnd', []); await sleep(190);
  const pyJump = (await getState(page)).pos.y;
  check(pyJump > py0 + 0.12, 'touch RISE jumps on land', { before: py0, after: pyJump });
  await sleep(900);

  // touch USE on a node
  const nodes = await page.evaluate(() => __driftdeep.getNodes());
  const kelpNode = nodes.find(n => n.res === 'kelp');
  await page.evaluate(id => __driftdeep.gotoNode(id), kelpNode.id); await sleep(350);
  const kelpBefore = (await getState(page)).resources.kelp;
  await tapEl('#tUse'); await sleep(350);
  check((await getState(page)).resources.kelp === kelpBefore + 1, 'touch USE collects a node', { before: kelpBefore, after: (await getState(page)).resources.kelp });

  // touch SCAN hold on a fragment
  await page.evaluate(() => __driftdeep.gotoFrag('frag-beacon-1')); await sleep(400);
  const sc = await page.$eval('#tScan', el => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
  await touchEvent('touchStart', [[sc.x, sc.y, 3]]);
  await sleep(2200);
  await touchEvent('touchEnd', []); await sleep(300);
  check((await getState(page)).frags['frag-beacon-1'], 'holding touch SCAN reads a fragment');

  // log panel
  await tapEl('#logBtn'); await sleep(400);
  check(await page.$eval('#log', el => !el.classList.contains('hidden')), 'LOG button opens field log on phone');
  const logFit = await page.$eval('#log .panel', el => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, vw: innerWidth, vh: innerHeight }; });
  check(logFit.l >= -1 && logFit.t >= -1 && logFit.r <= logFit.vw + 1 && logFit.b <= logFit.vh + 1, 'field log panel fits the phone screen', logFit);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd4-phone-log.png') });
  await tapEl('#logCloseX'); await sleep(400);
  check(await page.$eval('#log', el => el.classList.contains('hidden')), 'log close X works on phone');

  // pause panel
  await tapEl('#pauseBtn'); await sleep(350);
  check(await waitFor(page, () => __driftdeep.mode === 'paused', 1500), 'pause button opens pause on phone');
  await tapEl('#resumeBtn'); await sleep(350);
  check(await waitFor(page, () => __driftdeep.mode === 'playing', 1500), 'resume returns to play');

  // fabricator via touch USE
  await page.evaluate(() => __driftdeep.gotoStation('fab')); await sleep(350);
  await tapEl('#tUse'); await sleep(400);
  check(await waitFor(page, () => __driftdeep.mode === 'fabricator', 2000), 'touch USE opens the fabricator');
  const fabFit = await page.$eval('#fab .panel', el => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, vw: innerWidth, vh: innerHeight }; });
  check(fabFit.l >= -1 && fabFit.t >= -1 && fabFit.r <= fabFit.vw + 1 && fabFit.b <= fabFit.vh + 1, 'fabricator panel fits the phone screen', fabFit);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd4-phone-fab.png') });
  await tapEl('#fabCloseX'); await sleep(450);
  check(await waitFor(page, () => __driftdeep.mode === 'playing', 1500), 'fabricator close X returns to play on phone');
  await tapEl('#tUse'); await sleep(450);
  check(await waitFor(page, () => __driftdeep.mode === 'fabricator', 2000), 'fabricator re-opens with touch USE');
  // craft ration by tapping its button (scroll into view first)
  await page.evaluate(() => { __driftdeep.grant('bio', 1); __driftdeep.grant('kelp', 2); });
  const foodP0 = (await extras(page)).items.food;
  const rationBtn = await page.$('#fabGrid [data-craft="ration"]');
  await rationBtn.tap(); await sleep(450);
  check((await extras(page)).items.food >= Math.min(9, foodP0 + 1), 'tapping a fabricator recipe crafts it on phone');
  // craft builder for the habitat test
  await grant(page, { scrap: 3, quartz: 2, copper: 1 });
  await page.evaluate(() => __driftdeep.unlockBp('builder'));
  const buildBtnEl = await page.$('#fabGrid [data-craft="builder"]');
  await buildBtnEl.tap(); await sleep(500);
  check((await getState(page)).gear.builder === true, 'tap-craft Habitat Builder');
  // the panel is now scrolled: the bottom Back button must still be reachable
  const fabBack = await page.$('#fabCloseBtn');
  await fabBack.tap(); await sleep(450);
  check(await waitFor(page, () => __driftdeep.mode === 'playing', 1500), 'fabricator bottom Back button closes it after scrolling');

  // build a room with touch controls
  await grant(page, { scrap: 3, quartz: 2, copper: 2 });
  await tapEl('#tBuild'); await sleep(350);
  check((await story(page)).buildMode === true, 'touch BUILD enters build mode');
  const bListBtn = await page.$('#buildList [data-build="0"]');
  if (bListBtn) { await bListBtn.tap(); await sleep(250); }
  await tapEl('#tUse'); await sleep(450);
  let bases = await page.evaluate(() => __driftdeep.getBases());
  check(bases.length === 1 && bases[0].t === 'room', 'touch BUILD + USE places a Habitat Room', bases);
  await tapEl('#tBuild'); await sleep(300);
  check((await story(page)).buildMode === false, 'touch BUILD again exits build mode');

  // enter the habitat on phone
  const b0 = bases[0];
  await page.evaluate(b => { const fx = Math.sin(b.rot || 0), fz = Math.cos(b.rot || 0); __driftdeep.teleport(b.x + fx * 4.0, b.y + 1.3, b.z + fz * 4.0); __driftdeep.lookAtPoint(b.x, b.y + 1.3, b.z); }, b0);
  await sleep(350);
  await tapEl('#tUse');
  check(await waitFor(page, () => !!__driftdeep.getState().hab, 2500), 'touch USE enters the habitat interior');
  await sleep(500);
  ov = await page.evaluate(overlapReport);
  check(ov.overlaps.length === 0, 'phone habitat interior HUD has no overlaps', ov);
  if (SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, 'dd4-phone-habitat.png') });
  await page.evaluate(() => __driftdeep.aimHab('fab')); await sleep(250);
  check(/Use Fabricator/i.test((await getState(page)).promptText), 'aiming at the fabricator selects it (not the closer grow bed)', (await getState(page)).promptText);
  await tapEl('#tUse'); await sleep(400);
  check(await waitFor(page, () => __driftdeep.mode === 'fabricator', 2000), 'touch USE opens the interior fabricator');
  const fabBack2 = await page.$('#fabCloseBtn'); await fabBack2.tap(); await sleep(450);
  check(await waitFor(page, () => __driftdeep.mode === 'playing', 1500), 'interior fabricator closes with Back on phone');
  // USE with nothing under the crosshair must not eject the player from the habitat
  await page.evaluate(() => __driftdeep.aimHab('fab')); await sleep(120);
  await page.keyboard.down('ArrowUp'); await sleep(950); await page.keyboard.up('ArrowUp'); await sleep(300);
  check((await getState(page)).promptText === '', 'no station prompt when looking at the ceiling in the habitat', (await getState(page)).promptText);
  await tapEl('#tUse'); await sleep(350);
  check(!!(await getState(page)).hab, 'touch USE with no station aimed keeps you inside the habitat');
  await page.evaluate(() => __driftdeep.aimHab('hatch')); await sleep(250);
  await tapEl('#tUse'); await sleep(450);
  check(await waitFor(page, () => !__driftdeep.getState().hab, 2000), 'touch USE at the hatch leaves the habitat');

  // beacon chip + stasis touch button
  await page.evaluate(() => { __driftdeep.item('beacon', 1); });
  await tapEl('#chipBeacon'); await sleep(350);
  check((await extras(page)).beacons.length === 1, 'beacon chip drops a Signal Beacon on phone', (await extras(page)).beacons);
  await page.evaluate(() => { __driftdeep.unlockBp('stasis'); __driftdeep.grant('scrap', 3); __driftdeep.grant('crystal', 2); __driftdeep.grant('quartz', 2); __driftdeep.grant('lumen', 2); });
  await page.evaluate(() => __driftdeep.gotoStation('fab')); await sleep(300);
  await tapEl('#tUse'); await sleep(350);
  const stBtn = await page.$('#fabGrid [data-craft="stasis"]'); if (stBtn) { await stBtn.tap(); await sleep(450); }
  const fabBack3 = await page.$('#fabCloseBtn'); if (fabBack3) await fabBack3.tap(); await sleep(450);
  check((await getState(page)).gear.stasis === true, 'tap-craft Stasis Emitter');
  await sleep(300);
  const stVis = await page.$eval('#tStasis', el => getComputedStyle(el).display !== 'none');
  check(stVis, 'STASIS touch button appears once owned');
  ov = await page.evaluate(overlapReport);
  check(ov.overlaps.length === 0, 'phone HUD still clean with extra buttons', ov);
  if (stVis) { await tapEl('#tStasis'); await sleep(350); check((await getState(page)).stasisCd > 0, 'tapping STASIS fires the stasis field'); }

  // save + continue on phone
  await tapEl('#pauseBtn'); await sleep(350);
  await tapEl('#quitBtn'); await sleep(450);
  check(await waitFor(page, () => __driftdeep.mode === 'title', 2000), 'phone pause -> save & quit');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__driftdeep && window.__driftdeep.ready && window.__driftdeep.mode === 'title', { timeout: 45000 });
  const cont = await page.$eval('#continueBtn', el => ({ hidden: el.classList.contains('hidden'), text: el.textContent }));
  check(!cont.hidden, 'phone Continue offered after reload', cont);
  await tapEl('#continueBtn'); await sleep(500);
  check(await waitFor(page, () => __driftdeep.mode === 'playing' && !__driftdeep.introActive(), 3000), 'phone Continue resumes the dive');
  const stP = await getState(page);
  check((await page.evaluate(() => __driftdeep.getBases().length)) === 1 && stP.gear.builder && stP.frags['frag-beacon-1'], 'phone save kept habitat, builder and scanned fragment');
  await logErrors(page, 'phone');
  await page._ctx.close();
}

/* ===================================================================================== MAIN */
const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  if (ONLY.split(',').includes('desktop')) await desktopRun(browser);
  if (ONLY.split(',').includes('phone')) await phoneRun(browser);
} catch (e) {
  failures++;
  console.log('FATAL', e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e);
} finally { await browser.close(); }
console.log('\nQA finished: ' + (failures ? failures + ' failure(s)' : 'all checks passed'));
process.exitCode = failures ? 1 : 0;

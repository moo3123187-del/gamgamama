#!/usr/bin/env node
/* Starlift Program — hand-play QA.
   node tools/qa-starlift.mjs [--only=desktop|phone] [--base=http://127.0.0.1:3005] [--shots=1] [--out=tools/qa-starlift.log]
   Desktop chapter: real mouse/keyboard play through the whole career (title -> VAB -> flight -> orbit -> EVA ->
   Cinder -> docking + station assembly + vessel tracking -> rover -> Moss -> Ember -> victory), plus IVA,
   re-entry ablator, F5/F9, save + reload + Continue and audio checks.
   Phone chapter: 390x844 touch viewport — new career, VAB taps, touch flight controls, rover, overlays, HUD overlap check.
   window.__starlift hooks are used only to speed up time (tick), to skip the science grind (addScience/buyTech),
   and to shorten long coasts between worlds (teleportToBody / teleportToStation / landOn). */
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const base = args.base || 'http://127.0.0.1:3005/games/starlift/';
const SHOTS = args.shots === '1';
const only = args.only ? args.only.split(',') : ['desktop', 'phone'];
const outFile = args.out || 'tools/qa-starlift.log';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const logLines = [];
let passN = 0, failN = 0; const failures = [];
function out(line) { logLines.push(line); console.log(line); }
function check(cond, name, detail) {
  if (cond) { passN++; out('PASS ' + name + (detail != null && detail !== '' ? ' — ' + String(detail).slice(0, 180) : '')); }
  else { failN++; failures.push(name + (detail != null ? ' — ' + String(detail).slice(0, 220) : '')); out('FAIL ' + name + (detail != null ? ' — ' + String(detail).slice(0, 220) : '')); }
  return !!cond;
}
function note(msg) { out('note ' + msg); }

const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

async function newPage(mobile) {
  const page = await browser.newPage();
  if (mobile) await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  else await page.setViewport({ width: 1180, height: 760 });
  const errors = [];
  page.on('pageerror', e => errors.push('js: ' + String(e.message || e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/AudioContext|Autoplay|favicon/i.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.evaluateOnNewDocument(() => {
    window.__audio = { created: 0, ctxs: [] };
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        const wrap = (n) => { const o = AC.prototype[n]; if (o) AC.prototype[n] = function (...a) { window.__audio.created++; return o.apply(this, a); }; };
        ['createOscillator', 'createBufferSource', 'createGain'].forEach(wrap);
        const Sub = function (...a) { const c = new AC(...a); window.__audio.ctxs.push(c); return c; };
        Sub.prototype = AC.prototype; window.AudioContext = Sub; if (window.webkitAudioContext) window.webkitAudioContext = Sub;
      }
    } catch (e) {}
  });
  return { page, errors };
}
const shotDir = 'verification';
async function shot(page, name) { if (!SHOTS) return; try { fs.mkdirSync(shotDir, { recursive: true }); await page.screenshot({ path: path.join(shotDir, 'starlift-qa-' + name + '.png') }); } catch (e) {} }

/* ---------------------------------------------------------------- shared page helpers */
function helpers(page) {
  const ev = (fn, ...a) => page.evaluate(fn, ...a);
  const snap = () => ev(() => { const s = window.__starlift.getState(); const c = document.getElementById('cineCard'); if (s.flight) { s.flight.sciCount = s.flight.scienceCount; s.flight.abl = s.flight.ablator; s.flight.ablMax = s.flight.ablatorMax; } return { ...s, card: !!(c && c.classList.contains('show')) }; });
  async function clearCine() {
    for (let i = 0; i < 8; i++) {
      const card = await ev(() => { const c = document.getElementById('cineCard'); if (c && c.classList.contains('show')) { c.click(); return true; } return false; });
      if (!card) break; await sleep(60);
    }
  }
  async function waitScreen(want, ms = 6000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const st = await ev(() => window.__starlift.getState().screen); if (st === want) return true; await sleep(80); }
    return false;
  }
  async function stepSim(dt) {
    return ev((dt) => {
      const s = window.__starlift; s.tick(dt);
      const st = s.getState(); const f = st.flight; const c = document.getElementById('cineCard');
      return { card: !!(c && c.classList.contains('show')), overlay: st.overlay, completed: st.completed, sideDone: st.sideDone, funds: st.funds, science: st.science, screen: st.screen,
        f: f ? { alt: f.alt, relAlt: f.relAlt, speed: f.speed, relSpeed: f.relSpeed, vs: f.vs, apo: f.apo, pe: f.pe, angle: f.angle, omega: f.omega, warp: f.warp, thr: f.throttle, stage: f.stageIndex, fuel: f.fuelRemaining, hold: f.orbitHold || 0, body: f.body, landed: f.landed, crashed: f.crashed, active: f.active, heat: f.heat, abl: f.ablator, ablMax: f.ablatorMax, chute: f.chuteDeployed, assist: f.landingAssist, eva: !!f.eva, evaDist: f.evaDist, docked: f.docked, landedOn: f.landedOn, hasRover: f.hasRover, canRover: f.canDeployRover, rov: f.rov, result: f.result, missionTime: f.missionTime, maxAlt: f.maxAlt, visited: f.visited, flags: f.flags, sciCount: f.scienceCount, crew: f.crew } : null };
    }, dt);
  }
  async function click(sel) { await page.waitForSelector(sel, { visible: true, timeout: 5000 }); await page.click(sel); await sleep(40); }
  /* Fly loop with real key holds and accelerated time. ctrl(t, i) returns { right, left, pressZ, pressX, press:[codes], warpTo, stop }. */
  async function fly(ctrl, opts) {
    const o = Object.assign({ maxSteps: 600, dt: 0.1, label: 'fly', logEvery: 0, onTick: null }, opts || {});
    const held = {};
    async function hold(code, want) { if (!!held[code] !== !!want) { held[code] = !!want; if (want) await page.keyboard.down(code); else await page.keyboard.up(code); } }
    const hist = []; let res = await stepSim(0);
    for (let i = 0; i < o.maxSteps; i++) {
      if (res.card) { await clearCine(); res = await stepSim(0); continue; }
      if (!res.f || res.overlay || res.f.crashed || !res.f.active) break;
      const want = ctrl(res.f, i, res) || {};
      await hold('KeyD', want.right); await hold('KeyA', want.left); await hold('KeyW', want.thrUpHold); await hold('KeyS', want.thrDownHold);
      if (want.pressZ) { await page.keyboard.press('KeyZ'); await sleep(10); }
      if (want.pressX) { await page.keyboard.press('KeyX'); await sleep(10); }
      for (const k of (want.press || [])) { await page.keyboard.press(k); await sleep(20); }
      if (want.warpTo) for (let w = 0; w < 8; w++) { const wr = await ev(() => window.__starlift.getState().flight.warp); if (wr === want.warpTo) break; await page.keyboard.press(wr < want.warpTo ? 'Period' : 'Comma'); await sleep(25); }
      const cur = await stepSim(o.dt);
      if (cur.card) { await clearCine(); res = await stepSim(0); continue; }
      if (o.onTick) await o.onTick(cur, i);
      if (o.logEvery && i % o.logEvery === 0 && cur.f) { hist.push({ i, alt: Math.round(cur.f.relAlt != null && cur.f.body !== 'verdant' ? cur.f.relAlt : cur.f.alt), sp: Math.round(cur.f.body === 'verdant' ? cur.f.speed : cur.f.relSpeed), vs: Math.round(cur.f.vs), apo: Math.round(cur.f.apo), pe: Math.round(cur.f.pe), ang: Math.round(cur.f.angle * 57.3), st: cur.f.stage, fuel: +cur.f.fuel.toFixed(2), body: cur.f.body, hold: +cur.f.hold.toFixed(1) }); }
      res = cur;
      if (cur.overlay || !cur.f) break;
      if (cur.f.crashed || !cur.f.active || cur.f.landed) break;
      if (want.stop) break;
    }
    for (const c of Object.keys(held)) if (held[c]) { held[c] = false; try { await page.keyboard.up(c); } catch (e) {} }
    if (o.logEvery) note(o.label + ' trace: ' + JSON.stringify(hist.slice(-4)));
    return res;
  }
  return { ev, snap, clearCine, waitScreen, stepSim, click, fly };
}

/* Ascent autopilot: real Z/X/D key input, SAS stays on. Returns telemetry when pe is raised or it stalls. */
function makeAscent() {
  let phase = 'ascent';
  const pitchTarget = (alt) => { if (alt < 900) return 0; if (alt < 2500) return 9; if (alt < 6000) return 20; if (alt < 12000) return 32; if (alt < 20000) return 46; if (alt < 28000) return 58; if (alt < 36000) return 68; if (alt < 46000) return 80; if (alt < 55000) return 88; return 90; };
  return function ctrl(t, i) {
    if (phase === 'ascent') {
      if (t.alt > 55000 && t.apo > 82000) { phase = 'coast'; return { pressX: true }; }
      const tgt = pitchTarget(t.alt) * Math.PI / 180;
      const pred = t.angle + t.omega * 0.28;
      return { pressZ: t.thr < 0.99, right: pred < tgt - 0.015, left: pred > tgt + 0.06, stop: i > 4200 };
    }
    if (phase === 'coast') {
      if (t.alt < 68000) return { stop: i > 4200 };
      if (t.vs < 55) { phase = 'circ'; return { warpTo: 1 }; }
      return { warpTo: 50, stop: i > 4200 };
    }
    if (phase === 'circ') {
      if (t.pe > 78000 || (t.pe > 71000 && t.hold > 0.2)) { phase = 'hold'; return { pressX: true, warpTo: 1 }; }
      return { pressZ: t.thr < 0.99, warpTo: 1, stop: i > 4200 };
    }
    if (phase === 'hold') { return { warpTo: 1, stop: (t.hold || 0) > 6.2 || i > 4200 }; }
    return { stop: true };
  };
}

async function launchAndSkipCine(H, page, mobile) {
  if (mobile) await page.tap('#vabLaunchBtn'); else await page.click('#vabLaunchBtn');
  await sleep(320);
  const cine = await H.ev(() => window.__starlift.launchCineActive);
  if (cine) { await page.keyboard.press('Space'); await sleep(140); }
  await H.clearCine();
  return await H.snap();
}

/* VAB helpers */
async function setSym(H, page, pages) {
  for (let i = 0; i < 4; i++) { const txt = await H.ev(() => document.getElementById('vabSymBtn').textContent); if (/×1\b/.test(txt)) return; await page.click('#vabSymBtn'); await sleep(30); }
}
async function buildRocket(H, page, stack, radials, tapMode) {
  const clickEl = async (sel) => { if (tapMode) await page.tap(sel); else await page.click(sel); await sleep(25); };
  await clickEl('#vabClearBtn');
  for (const id of stack) {
    const sel = `#vabPalette .part-card[data-part="${id}"]`;
    const locked = await H.ev((sel) => { const el = document.querySelector(sel); return !el || el.classList.contains('locked'); }, sel);
    if (locked) { check(false, 'palette part unlocked: ' + id, 'locked or missing'); continue; }
    await clickEl(sel); await sleep(30);
  }
  for (const id of radials) { await clickEl(`#vabPalette .part-card[data-part="${id}"]`); await sleep(30); }
  return await H.snap();
}

/* ================================================================== DESKTOP CHAPTER */
async function desktop() {
  out('\n===== DESKTOP CAREER =====');
  const { page, errors } = await newPage(false);
  const H = helpers(page);
  const { ev, snap, clearCine, waitScreen, stepSim, click, fly } = H;
  await page.goto(base, { waitUntil: 'load', timeout: 30000 });
  await sleep(700);
  check(await ev(() => window.__starlift.ready), 'game loads and reaches title');
  check(await ev(() => document.getElementById('titleSaveLine') !== null), 'title screen rendered');

  // ---- new career through the real UI
  await click('#titleNewBtn');
  check(await ev(() => !document.getElementById('newgame').classList.contains('hidden')), 'New Game modal opens');
  await click('.ng-mode[data-mode="career"]'); await click('.ng-slot[data-slot="0"]');
  await sleep(500);
  for (let i = 0; i < 10; i++) { const on = await ev(() => window.__starlift.introActive); if (!on) break; await page.keyboard.press('Escape'); await sleep(180); }
  await clearCine();
  check(await waitScreen('vab'), 'new career starts in the VAB');
  let s = await snap();
  check(s.mode === 'career' && s.funds === 7500, 'career starts with 7500 funds', 'funds ' + s.funds);
  check(s.activeContract === 'first_flight', 'first story contract is active', s.activeContract);
  check(s.design.stack.map(p => p.id).join(',') === 'chute,pod,sparrow,pip', 'Kestrel I starter rocket is loaded', s.design.stack.map(p => p.id).join(','));

  // ---- VAB interactions
  const lockedRover = await ev(() => document.querySelector('#vabPalette .part-card[data-part="rover"]').classList.contains('locked'));
  check(lockedRover, 'rover part is locked before research');
  await click('#vabPalette .part-card[data-part="fin"]'); // add one fin
  s = await snap(); check(s.design.radials.length === 1, 'palette click adds a part to the stack', 'radials ' + s.design.radials.length);
  await click('#vabUndoBtn'); s = await snap(); check(s.design.radials.length === 0, 'Undo removes the added part');
  await click('#vabRedoBtn'); s = await snap(); check(s.design.radials.length === 1, 'Redo restores the added part');
  { const xb = await page.$$('#vabStack .si-x'); await xb[xb.length - 1].click(); await sleep(40); }
  s = await snap(); check(s.design.radials.length === 0, 'row ✕ button removes the side part');
  // symmetry
  await ev(() => window.__starlift.setSymmetry(1)); await click('#vabSymBtn'); await click('#vabSymBtn');
  const symTxt = await ev(() => document.getElementById('vabSymBtn').textContent);
  check(/×4/.test(symTxt), 'symmetry button cycles to ×4', symTxt);
  await click('#vabSymBtn'); // back to ×1
  // R&D through the UI
  await ev(() => window.__starlift.addScience(600)); // QA shortcut: skip the science grind
  await click('#vabTechBtn');
  check(await ev(() => !document.getElementById('tech').classList.contains('hidden')), 'R&D panel opens');
  await click('#techTree .tc-buy[data-tech="survivability"]'); await sleep(100);
  const sciBefore = (await snap()).science;
  await click('#techTree .tc-buy[data-tech="rocketry"]'); await sleep(120);
  s = await snap();
  check(s.tech.includes('rocketry') && s.science === sciBefore - 35, 'researching Rocketry spends 35 science', 'science ' + s.science);
  await click('#techTree .tc-buy[data-tech="electrics"]'); await sleep(80);
  await click('#techTree .tc-buy[data-tech="science"]'); await sleep(80);
  await click('#techClose');
  // later columns unlock once any technology in the column to the left is researched
  for (const t of ['aeronautics', 'advanced', 'interplanetary', 'exploration']) {
    await click('#vabTechBtn'); await sleep(60); await click(`#techTree .tc-buy[data-tech="${t}"]`); await sleep(80); await click('#techClose');
  }
  s = await snap();
  const allTech = ['basic', 'survivability', 'rocketry', 'electrics', 'science', 'advanced', 'interplanetary', 'aeronautics', 'exploration'].every(t => s.tech.includes(t));
  check(allTech, 'tech tree: all branches researched with real clicks', s.tech.join(','));
  const roverUnlocked = await ev(() => !document.querySelector('#vabPalette .part-card[data-part="rover"]').classList.contains('locked'));
  check(roverUnlocked, 'Exploration unlocks the Pebble Rover in the palette');
  await shot(page, '01-vab');

  // ---- launch 1: Kestrel I suborbital hop -> First Flight contract
  let st = await launchAndSkipCine(H, page);
  check(st.screen === 'flight' && st.flight, 'Launch button starts the flight');
  // 3D flight view checks
  const r3a = await ev(() => window.__starlift.render3d());
  check(!!r3a && r3a.available && r3a.active && r3a.webgl >= 1, 'flight view uses the 3D WebGL renderer', JSON.stringify({ webgl: r3a && r3a.webgl, calls: r3a && r3a.calls, tris: r3a && r3a.triangles }));
  check(!!r3a && r3a.calls > 20 && r3a.triangles > 800 && r3a.rocketParts >= 4, '3D scene draws the rocket and the launch pad', 'calls ' + (r3a && r3a.calls) + ' tris ' + (r3a && r3a.triangles) + ' parts ' + (r3a && r3a.rocketParts));
  const c3 = await ev(() => { const c = document.getElementById('scene3d'); const r = c.getBoundingClientRect(); return { shown: getComputedStyle(c).display !== 'none', w: Math.round(r.width), h: Math.round(r.height), body: document.body.classList.contains('mode-3d') }; });
  check(c3.shown && c3.body && c3.w > 800 && c3.h > 500, '3D canvas is visible behind the HUD', JSON.stringify(c3));
  const hud3 = await ev(() => ({ q: document.getElementById('tQ').textContent, twr: document.getElementById('tTwr').textContent, orb: document.getElementById('tOrbit').textContent }));
  check(/(Pa|kPa)/.test(hud3.q) && /M\d/.test(hud3.q) && parseFloat(hud3.twr) > 0.5 && /^\+/.test(hud3.orb), 'HUD shows dynamic pressure, Mach, TWR and time to apoapsis', JSON.stringify(hud3));
  const cam0 = await ev(() => window.__starlift.render3d());
  await page.mouse.move(590, 420); await page.mouse.down(); await page.mouse.move(660, 440, { steps: 4 }); await page.mouse.up();
  await page.mouse.wheel({ deltaY: 180 }); await sleep(180);
  const cam1 = await ev(() => window.__starlift.render3d());
  check(Math.abs(cam1.yaw - cam0.yaw) > 0.1 && cam1.zoom > cam0.zoom + 0.05, 'dragging and the mouse wheel orbit and zoom the 3D camera', 'yaw ' + cam0.yaw.toFixed(2) + '->' + cam1.yaw.toFixed(2) + ' zoom ' + cam0.zoom.toFixed(2) + '->' + cam1.zoom.toFixed(2));
  await ev(() => window.__starlift.resetCamera()); await sleep(150);
  await shot(page, '01b-flight-3d');
  let hopCut = false, hopChute = false;
  await fly((t, i) => {
    if (!hopCut && t.alt < 5200) return { pressZ: t.thr < 0.99, stop: i > 900 };
    if (!hopCut) { hopCut = true; return { pressX: true }; }
    if (t.alt < 2600 && !t.chute && !hopChute) { hopChute = true; return { press: ['KeyP'] }; }
    if (hopChute) return { stop: true };
    return { stop: i > 900 };
  }, { dt: 0.2, label: 'starter hop' });
  await clearCine();
  // finish the landing (chute / coast) then recover with R
  let landed = false;
  for (let i = 0; i < 700 && !landed; i++) {
    const r = await stepSim(0.5);
    if (r.card) { await clearCine(); continue; }
    if (r.f && r.f.landed) landed = true;
    if (r.overlay) break;
  }
  st = await snap();
  check(st.completed.includes('first_flight'), 'First Flight contract completes after the 5 km hop and landing', st.completed.join(','));
  check(st.flight.landed && st.flight.landedOn === 'verdant' && !st.flight.crashed, 'Kestrel I lands safely under the chute', 'result ' + st.flight.result);
  await page.keyboard.press('KeyR'); await sleep(220); await clearCine();
  st = await snap();
  check(st.overlay === 'results', 'R opens the flight report', st.overlay);
  await click('#resultsPrimaryBtn'); await sleep(250); await clearCine();
  check((await snap()).screen === 'vab', 'Return to Hangar goes back to the VAB');
  await shot(page, '02-results-first-flight');

  // ---- launch 2: orbit rocket (built by palette clicks) -> Reach Space, Orbit Verdant, First Spacewalk
  st = await buildRocket(H, page, ['chute', 'pod', 'sparrow', 'pip', 'clamp', 'albatross', 'skipper'], ['fin', 'fin']);
  check(st.designStats.valid && st.designStats.dv > 4400, 'orbit rocket built from palette parts is valid', 'dv ' + Math.round(st.designStats.dv) + ' twr ' + st.designStats.twr.toFixed(2));
  st = await launchAndSkipCine(H, page);
  await fly(makeAscent(), { maxSteps: 4400, dt: 0.05, label: 'orbit ascent', logEvery: 400 });
  await clearCine();
  s = await snap();
  check(s.completed.includes('reach_space'), 'Reach Space contract completes', s.completed.join(','));
  check(s.completed.includes('orbit_verdant'), 'Orbit Verdant contract completes after holding orbit', s.completed.join(',') + ' pe ' + Math.round(s.flight.pe));
  const r3o = await ev(() => window.__starlift.render3d());
  check(!!r3o && r3o.active && r3o.planet && r3o.planetId === 'verdant' && r3o.triangles > 2500, 'orbit view shows the 3D planet below the ship', JSON.stringify({ planet: r3o && r3o.planet, tris: r3o && r3o.triangles, depth: r3o && Math.round(r3o.planetDepth) }));
  await shot(page, '03-orbit');
  // EVA + EVA report
  await page.keyboard.press('KeyV'); await sleep(120);
  let f1 = (await snap()).flight;
  check(!!f1.eva, 'V steps outside for an EVA in orbit', JSON.stringify(f1.eva));
  await page.keyboard.down('KeyW'); await sleep(180); await page.keyboard.up('KeyW'); await sleep(80);
  await click('#hudScienceBtn'); await sleep(180);
  const evaBtn = await ev(() => { const b = document.querySelector('.sci-run[data-exp="eva"]'); return b && !b.disabled; });
  check(evaBtn, 'EVA Report experiment is available while outside');
  await click('.sci-run[data-exp="eva"]'); await sleep(120);
  await shot(page, '04-science');
  await click('#scienceClose'); await sleep(120);
  await page.keyboard.press('KeyV'); await sleep(150);
  s = await snap();
  check(!s.flight.eva, 'V climbs back aboard (EVA ends)');
  check(s.completed.includes('eva_orbit'), 'First Spacewalk contract completes', s.completed.join(','));
  check(s.flight.sciCount >= 1, 'science data is stored in the hold', 'entries ' + s.flight.sciCount);
  // quick save / quick load in orbit
  const tBefore = s.flight.missionTime;
  await page.keyboard.press('F5'); await sleep(150);
  const qs = await ev(() => { const r = localStorage.getItem('arcade.starlift.quicksave'); return r ? JSON.parse(r) : null; });
  check(!!qs && qs.sim && Math.abs(qs.sim.missionTime - tBefore) < 5, 'F5 writes a quick save', qs ? 'saved sim t=' + Math.round(qs.sim.missionTime) : 'none');
  await stepSim(3); await sleep(100);
  await page.keyboard.press('F9'); await sleep(300); await clearCine();
  s = await snap();
  check(s.screen === 'flight' && Math.abs(s.flight.missionTime - tBefore) < 3, 'F9 restores the quick save', 'mission time ' + Math.round(s.flight.missionTime) + ' vs ' + Math.round(tBefore));
  // deorbit shortcut (QA): re-enter over Verdant and let the chute bring the crew home
  await ev(() => window.__starlift.teleportToBody('verdant', 62000, false, true)); await sleep(150); await clearCine();
  let landedV = false;
  for (let i = 0; i < 900 && !landedV; i++) {
    const r = await stepSim(0.4);
    if (r.card) { await clearCine(); continue; }
    if (r.overlay) break;
    if (r.f && (r.f.landed || r.f.crashed)) landedV = true;
  }
  st = await snap();
  check(st.flight.landed && !st.flight.crashed, 'orbit ship returns under its chute and lands on Verdant', 'result ' + st.flight.result);
  await page.keyboard.press('KeyR'); await sleep(250); await clearCine();
  check((await snap()).overlay === 'results', 'flight report opens after landing on Verdant');
  await click('#resultsPrimaryBtn'); await sleep(250); await clearCine();
  await shot(page, '05-vab-after-orbit');

  // ---- launch 3: Cinder flyby + orbit side contracts, landing assist, EVA & samples on Cinder
  // accept side contracts through the contracts panel before launch
  await click('#vabContractsBtn'); await sleep(120);
  for (const id of ['orbit_cinder', 'eva_cinder', 'science_cinder']) { await click(`.side-take[data-side="${id}"]`); await sleep(60); }
  await click('#contractsClose'); await sleep(100);
  s = await snap(); check(['orbit_cinder', 'eva_cinder', 'science_cinder'].every(x => s.sideActive.includes(x)), 'side contracts accepted (Cinder orbit, boots and dust, field study)', s.sideActive.join(','));
  st = await buildRocket(H, page, ['chute', 'pod', 'dove', 'rover', 'tern', 'clamp', 'albatross', 'skipper', 'heatshield2'], ['fin', 'fin', 'legs', 'legs']);
  check(st.designStats.valid && st.designStats.ablator === 460, 'rover lander built from palette (with Aegis ablator shield)', 'dv ' + Math.round(st.designStats.dv) + ' ablator ' + st.designStats.ablator);
  st = await launchAndSkipCine(H, page);
  // QA coast shortcut: fly to Cinder, settle into a 40 km orbit, hold it for the side contract
  await ev(() => window.__starlift.teleportToBody('cinder', 40000, true)); await sleep(120); await clearCine();
  for (let i = 0; i < 30; i++) { const r = await stepSim(0.25); if (r.card) await clearCine(); if ((r.f && r.f.hold >= 3.4) || r.overlay) break; }
  await clearCine();
  s = await snap();
  check(s.flight.body === 'cinder', 'ship is in Cinder sphere of influence', s.flight.body);
  check(s.completed.includes('cinder_flyby'), 'Cinder Flyby story contract completes', s.completed.join(','));
  check(s.sideDone.includes('orbit_cinder'), 'Cinder Orbit side contract completes after coasting in orbit', s.sideDone.join(','));
  // IVA cockpit view toggles
  await page.keyboard.press('KeyI'); await sleep(220);
  check(await ev(() => window.__starlift.getState().iva), 'I switches to the IVA cockpit view');
  await shot(page, '06-iva');
  await page.keyboard.press('KeyI'); await sleep(150);
  check(!(await ev(() => window.__starlift.getState().iva)), 'I switches back to the external view');
  // landing assist with a real button click, accelerated descent
  await click('#btnAssist'); await sleep(80);
  let landedC = false, maxHeat = 0;
  for (let i = 0; i < 420 && !landedC; i++) {
    const r = await stepSim(1.0);
    if (r.card) { await clearCine(); continue; }
    if (r.overlay) break;
    if (r.f) { maxHeat = Math.max(maxHeat, r.f.heat || 0); if (r.f.landed || r.f.crashed) landedC = true; }
  }
  s = await snap();
  check(s.flight.landed && s.flight.landedOn === 'cinder' && !s.flight.crashed, 'Landing Assist sets the ship down softly on Cinder', 'result ' + s.flight.result + ' impact ' + (s.flight.lastImpact || 0));
  check(!!s.flight.rov === false && s.flight.canDeployRover, 'rover is ready to deploy after landing');
  const r3c = await ev(() => window.__starlift.render3d());
  check(!!r3c && r3c.active && r3c.body === 'cinder' && r3c.planet && r3c.mode === 'rocket', 'Cinder landing renders the 3D moon surface', JSON.stringify({ body: r3c && r3c.body, planet: r3c && r3c.planet, alt: r3c && Math.round(r3c.alt) }));
  await shot(page, '07-cinder-landed');
  // EVA, sample, flag, back aboard
  await page.keyboard.press('KeyV'); await sleep(120);
  check(!!(await snap()).flight.eva, 'V steps out onto the Cinder surface');
  await page.keyboard.down('KeyD'); await sleep(200); await page.keyboard.up('KeyD'); await sleep(60);
  await page.keyboard.press('KeyG'); await sleep(120);
  await page.keyboard.press('KeyF'); await sleep(120);
  await page.keyboard.press('KeyV'); await sleep(150);
  s = await snap();
  check(!s.flight.eva, 'V climbs back aboard on Cinder');
  check(s.sideDone.includes('eva_cinder'), 'Boots and Dust side contract completes', s.sideDone.join(','));
  check(s.flight.flags >= 1, 'flag planted on Cinder', 'flags ' + s.flight.flags);
  check(s.flight.sciCount >= 1, 'surface sample data logged', 'science entries ' + s.flight.sciCount);
  await page.keyboard.press('KeyR'); await sleep(260); await clearCine();
  s = await snap(); check(s.overlay === 'results', 'recover from Cinder opens the flight report', s.overlay);
  check(s.sideDone.includes('science_cinder'), 'Cinder Field Study side contract completes on recovery', s.sideDone.join(','));
  await shot(page, '08-results-cinder');
  await click('#resultsPrimaryBtn'); await sleep(260); await clearCine();

  // ---- launch 4: docking trial at Starlift Station -> Leave & Track -> second ship -> Station Assembly
  st = await buildRocket(H, page, ['chute', 'pod', 'docking', 'sparrow', 'pip', 'clamp', 'albatross', 'skipper'], ['fin', 'fin', 'rcs']);
  check(st.designStats.valid && st.designStats.docking, 'docking ship built (docking port + RCS)', 'dv ' + Math.round(st.designStats.dv));
  st = await launchAndSkipCine(H, page);
  await fly(makeAscent(), { maxSteps: 4400, dt: 0.05, label: 'docking ascent', logEvery: 500 });
  await clearCine();
  s = await snap(); check(s.flight.pe > 68000, 'docking ship reaches low orbit with real controls', 'pe ' + Math.round(s.flight.pe) + ' fuel ' + s.flight.fuelRemaining.toFixed(2));
  // QA shortcut: rendezvous to 140 m from the station (matching velocity), then let orbital drift close the clamps
  await ev(() => window.__starlift.teleportToStation(210, 3)); await sleep(120); // QA rendezvous: 210 m out, closing at 3 m/s
  let docked = false;
  for (let i = 0; i < 900 && !docked; i++) {
    const r = await stepSim(0.5);
    if (r.card) { await clearCine(); continue; }
    if (r.overlay) break;
    if (r.f && r.f.docked) docked = true;
  }
  await clearCine(); s = await snap();
  check(s.flight.docked, 'ship docks at Starlift Station (within 65 m and 6.5 m/s)', 'docked ' + s.flight.docked);
  check(s.completed.includes('dock_station'), 'Docking Trial story contract completes', s.completed.join(','));
  check(s.stationDocked === 1, 'station reports 1 vessel attached', 'docked ' + s.stationDocked);
  await shot(page, '09-docked');
  // Tracking: leave this ship docked and go back to the hangar
  await page.keyboard.press('KeyU'); await sleep(220);
  check(await ev(() => !document.getElementById('tracking').classList.contains('hidden')), 'U opens the tracking station');
  await shot(page, '10-tracking');
  await click('#trackingHangarBtn'); await sleep(280); await clearCine();
  s = await snap();
  check(s.screen === 'vab' && s.vessels.some(v => v.status && /Docked/.test(v.status)), 'Leave & Track keeps the docked ship in the tracking list', JSON.stringify(s.vessels.map(v => v.status)));
  // accept Station Assembly side contract and launch the second docking ship
  await click('#vabContractsBtn'); await sleep(120); await click('.side-take[data-side="dock_assembly"]'); await sleep(80); await click('#contractsClose'); await sleep(100);
  st = await buildRocket(H, page, ['chute', 'pod', 'sparrow', 'pip', 'docking', 'clamp', 'albatross', 'skipper'], ['fin', 'fin', 'rcs']);
  st = await launchAndSkipCine(H, page);
  await fly(makeAscent(), { maxSteps: 4400, dt: 0.05, label: 'second docking ascent', logEvery: 500 });
  await clearCine();
  s = await snap(); check(s.flight.pe > 68000, 'second docking ship reaches orbit', 'pe ' + Math.round(s.flight.pe));
  await ev(() => window.__starlift.teleportToStation(210, 3)); await sleep(120);
  docked = false;
  for (let i = 0; i < 900 && !docked; i++) {
    const r = await stepSim(0.5);
    if (r.card) { await clearCine(); continue; }
    if (r.overlay) break;
    if (r.f && r.f.docked) docked = true;
  }
  await clearCine(); s = await snap();
  check(s.flight.docked && s.stationDocked === 2, 'two vessels are docked at the station at once', 'docked ' + s.stationDocked);
  check(s.sideDone.includes('dock_assembly'), 'Station Assembly side contract completes', s.sideDone.join(','));
  // switch vessels with the tracking UI (real buttons)
  await page.keyboard.press('KeyU'); await sleep(220);
  const rows = await ev(() => [...document.querySelectorAll('#trackingList .vessel-row')].length);
  check(rows >= 2, 'tracking list shows both vessels', 'rows ' + rows);
  const lineTxt = await ev(() => document.getElementById('trackingLine').textContent);
  check(/2 vessels attached/.test(lineTxt), 'tracking line reports two attached vessels', lineTxt.slice(0, 60));
  const flySel = await ev(() => { const b = [...document.querySelectorAll('#trackingList .v-fly')]; return b.length ? b[0].getAttribute('data-vessel') : null; });
  await click(`#trackingList .v-fly[data-vessel="${flySel}"]`); await sleep(300); await clearCine();
  s = await snap();
  check(String(s.currentVessel) === String(flySel) && s.screen === 'flight', 'Fly in the tracking list switches to the other vessel', 'current ' + s.currentVessel + ' vs ' + flySel);
  await page.keyboard.press('KeyU'); await sleep(180); await click('#trackingHangarBtn'); await sleep(280); await clearCine();
  check((await snap()).screen === 'vab', 'back in the hangar with both vessels tracked');

  // ---- launch 5: Cinder landing contract + rover survey + re-entry heating check on the way home
  st = await buildRocket(H, page, ['chute', 'pod', 'dove', 'rover', 'tern', 'clamp', 'albatross', 'skipper', 'heatshield2'], ['fin', 'fin', 'legs', 'legs']);
  st = await launchAndSkipCine(H, page);
  await ev(() => window.__starlift.teleportToBody('cinder', 26000, true)); await sleep(120); await clearCine();
  await click('#btnAssist'); await sleep(60);
  landedC = false;
  for (let i = 0; i < 420 && !landedC; i++) { const r = await stepSim(1.0); if (r.card) { await clearCine(); continue; } if (r.overlay) break; if (r.f && (r.f.landed || r.f.crashed)) landedC = true; }
  await clearCine(); s = await snap();
  check(s.flight.landed && s.flight.landedOn === 'cinder' && !s.flight.crashed, 'rover lander touches down on Cinder', 'result ' + s.flight.result);
  check(s.completed.includes('cinder_landing'), 'Cinder Landing story contract completes', s.completed.join(','));
  // deploy the rover with H (real key), drive with D, run the rover survey from the Science panel
  await page.keyboard.press('KeyH'); await sleep(150);
  f1 = (await snap()).flight;
  check(!!f1.rov, 'H deploys the Pebble Rover on the surface', JSON.stringify(f1.rov));
  await page.keyboard.down('KeyD'); await sleep(300);
  for (let i = 0; i < 8; i++) await stepSim(0.15);
  await page.keyboard.up('KeyD'); await sleep(60);
  f1 = (await snap()).flight;
  check(f1.rov && f1.rov.odo > 1 && Math.abs(f1.rov.rv) > 0.2, 'holding D drives the rover across Cinder', 'odo ' + (f1.rov ? f1.rov.odo.toFixed(1) : 0) + ' m, speed ' + (f1.rov ? f1.rov.rv.toFixed(1) : 0));
  const r3rv = await ev(() => window.__starlift.render3d());
  check(!!r3rv && r3rv.active && r3rv.mode === 'rover' && r3rv.calls > 10, 'rover deploy switches to the 3D rover view', JSON.stringify({ mode: r3rv && r3rv.mode, calls: r3rv && r3rv.calls }));
  await shot(page, '11-rover');
  await click('#hudScienceBtn'); await sleep(200);
  const roverExp = await ev(() => { const b = document.querySelector('.sci-run[data-exp="rover"]'); return b && !b.disabled; });
  check(roverExp, 'Rover Survey experiment is available after driving');
  await click('.sci-run[data-exp="rover"]'); await sleep(120);
  await click('#scienceClose'); await sleep(100);
  s = await snap();
  check(s.milestones.includes('rover'), 'Rover deployed milestone reached', s.milestones.join(','));
  check(s.flight.sciCount >= 1, 'rover survey data is stored', 'entries ' + s.flight.sciCount);
  await page.keyboard.press('KeyR'); await sleep(250); await clearCine();
  await click('#resultsPrimaryBtn'); await sleep(260); await clearCine();

  // ---- launch 6: Moss landing + hot re-entry over Verdant (ablator check)
  st = await buildRocket(H, page, ['chute', 'pod', 'dove', 'rover', 'tern', 'clamp', 'albatross', 'skipper', 'heatshield2'], ['fin', 'fin', 'legs', 'legs']);
  st = await launchAndSkipCine(H, page);
  await ev(() => window.__starlift.teleportToBody('moss', 18000, true)); await sleep(120); await clearCine();
  await click('#btnAssist'); await sleep(60);
  let landedM = false;
  for (let i = 0; i < 420 && !landedM; i++) { const r = await stepSim(1.0); if (r.card) { await clearCine(); continue; } if (r.overlay) break; if (r.f && (r.f.landed || r.f.crashed)) landedM = true; }
  await clearCine(); s = await snap();
  check(s.flight.landed && s.flight.landedOn === 'moss' && !s.flight.crashed, 'ship lands softly on Moss', 'result ' + s.flight.result);
  check(s.completed.includes('moss_landing'), 'Moss Landing story contract completes', s.completed.join(','));
  // re-entry heating: drop the same rocket into Verdant's air from 66 km (QA coast shortcut) and watch the ablator burn
  await ev(() => window.__starlift.teleportToBody('verdant', 71500, false, true)); await sleep(120); await clearCine();
  let peakHeat = 0, minAbl = 9999, reLanded = false;
  const ablStart = (await snap()).flight.abl;
  for (let i = 0; i < 1500 && !reLanded; i++) {
    const r = await stepSim(0.35);
    if (r.card) { await clearCine(); continue; }
    if (r.overlay) break;
    if (r.f) { peakHeat = Math.max(peakHeat, r.f.heat || 0); minAbl = Math.min(minAbl, r.f.abl); if (r.f.landed || r.f.crashed) reLanded = true; }
  }
  s = await snap();
  check(peakHeat > 0.1, 're-entry heats the hull', 'peak heat ' + peakHeat.toFixed(2));
  check(minAbl < ablStart, 'ablator is consumed during re-entry', 'ablator ' + minAbl.toFixed(0) + ' / ' + ablStart.toFixed(0));
  check(s.flight.landed && !s.flight.crashed && s.flight.landedOn === 'verdant', 'ship survives re-entry and lands on Verdant', 'result ' + s.flight.result + ' heat ' + peakHeat.toFixed(2));
  await page.keyboard.press('KeyR'); await sleep(280); await clearCine();
  await click('#resultsPrimaryBtn'); await sleep(260); await clearCine();

  // ---- launch 7: Ember flyby + Ember landing -> campaign victory
  st = await buildRocket(H, page, ['chute', 'pod', 'dove', 'rover', 'tern', 'clamp', 'albatross', 'skipper', 'heatshield2'], ['fin', 'fin', 'legs', 'legs']);
  st = await launchAndSkipCine(H, page);
  await ev(() => window.__starlift.teleportToBody('ember', 30000, true)); await sleep(120);
  for (let i = 0; i < 10; i++) { const r = await stepSim(0.2); if (r.card) await clearCine(); if (r.completed.includes('ember_flyby')) break; }
  await clearCine(); s = await snap();
  check(s.completed.includes('ember_flyby'), 'Ember Flyby story contract completes', s.completed.join(','));
  await click('#btnAssist'); await sleep(60);
  let landedE = false, peakHeatE = 0;
  for (let i = 0; i < 520 && !landedE; i++) {
    const r = await stepSim(1.0);
    if (r.card) { await clearCine(); continue; }
    if (r.overlay) break;
    if (r.f) { peakHeatE = Math.max(peakHeatE, r.f.heat || 0); if (r.f.landed || r.f.crashed) landedE = true; }
  }
  await clearCine(); s = await snap();
  check(s.flight.landed && s.flight.landedOn === 'ember' && !s.flight.crashed, 'ship lands on Ember', 'result ' + s.flight.result + ' heat ' + peakHeatE.toFixed(2));
  check(s.completed.includes('ember_landing') && s.completed.length === 10, 'all 10 story contracts are signed', s.completed.length + ': ' + s.completed.join(','));
  check(s.victory === true, 'landing on Ember marks the campaign as won');
  await shot(page, '12-ember-landed');
  await page.keyboard.press('KeyR'); await sleep(350); await clearCine();
  s = await snap();
  check(s.overlay === 'victory', 'recovering on Ember opens the victory screen', s.overlay);
  const vTxt = await ev(() => ({ h: (document.querySelector('#victory h2') || {}).textContent || '', stats: (document.getElementById('victoryStats') || {}).textContent || '', vis: !document.getElementById('victory').classList.contains('hidden') }));
  check(vTxt.vis && /Story contracts\s*10\s*\/\s*10/.test(vTxt.stats.replace(/\s+/g, ' ')), 'victory screen shows 10 / 10 story contracts', vTxt.stats.slice(0, 120));
  check(/Ember/i.test(vTxt.h), 'victory headline names Ember', vTxt.h);
  await shot(page, '13-victory');
  await click('#victoryTitleBtn'); await sleep(300); await clearCine();
  check(await waitScreen('title'), 'Title button on the victory screen returns to the title');

  // ---- audio checks (instrumented AudioContext)
  const au = await ev(() => ({ created: window.__audio.created, state: window.__audio.ctxs.length ? window.__audio.ctxs[0].state : 'none', n: window.__audio.ctxs.length }));
  check(au.n >= 1 && au.state === 'running', 'audio engine is running after user gestures', JSON.stringify(au));
  check(au.created > 20, 'sound effects and music created Web Audio sources', 'sources/gains ' + au.created);
  const muteBefore = await ev(() => ({ ls: localStorage.getItem('ug.mute'), txt: document.getElementById('titleMute').textContent }));
  await page.click('#titleMute'); await sleep(100);
  const muteAfter = await ev(() => ({ ls: localStorage.getItem('ug.mute'), txt: document.getElementById('titleMute').textContent, pressed: document.getElementById('titleMute').getAttribute('aria-pressed') }));
  check(muteAfter.ls !== muteBefore.ls, 'mute button toggles and saves the setting', muteBefore.ls + ' -> ' + muteAfter.ls + ' (' + muteAfter.txt + ')');
  await page.reload({ waitUntil: 'load' }); await sleep(700);
  const muteReload = await ev(() => ({ ls: localStorage.getItem('ug.mute'), pressed: document.getElementById('titleMute').getAttribute('aria-pressed'), txt: document.getElementById('titleMute').textContent }));
  check(muteReload.pressed === 'true' && muteReload.ls === 'true', 'mute setting survives a page reload', JSON.stringify(muteReload));
  await page.click('#titleMute'); await sleep(100); // back to sound on

  // ---- save persisted across reload: Continue resumes the finished career
  const contVis = await ev(() => !document.getElementById('titleContinueBtn').classList.contains('hidden'));
  check(contVis, 'Continue button is shown after reload');
  await click('#titleContinueBtn'); await sleep(450);
  for (let i = 0; i < 10; i++) { const on = await ev(() => window.__starlift.introActive); if (!on) break; await page.keyboard.press('Escape'); await sleep(180); }
  await clearCine();
  check(await waitScreen('vab'), 'Continue returns to the career hangar');
  s = await snap();
  check(s.completed.length === 10 && s.victory === true, 'save keeps all 10 contracts and the victory flag', 'completed ' + s.completed.length + ' victory ' + s.victory);
  check(s.sideDone.includes('orbit_cinder') && s.sideDone.includes('dock_assembly') && s.sideDone.includes('eva_cinder') && s.sideDone.includes('science_cinder'), 'save keeps completed side contracts', s.sideDone.join(','));
  check(s.tech.length >= 9, 'save keeps researched technology', 'tech ' + s.tech.length);
  const vs = await ev(() => window.__starlift.vessels ? window.__starlift.vessels() : []);
  check(vs.length >= 2, 'save keeps the tracked station vessels', 'vessels ' + vs.length);
  // pause menu -> save & quit to title works
  await page.keyboard.press('Escape'); await sleep(200);
  check(await ev(() => !document.getElementById('pause').classList.contains('hidden')), 'Esc opens the pause menu in the VAB');
  await click('#pauseQuitBtn'); await sleep(300); await clearCine();
  check(await waitScreen('title'), 'Save & Quit returns to the title');
  check(errors.length === 0, 'desktop run had no page or console errors', JSON.stringify(errors.slice(0, 4)));
  out('desktop errors: ' + JSON.stringify(errors.slice(0, 4)));
  await page.close();
}

/* ================================================================== PHONE CHAPTER */
async function phone() {
  out('\n===== PHONE (390x844 touch) =====');
  const { page, errors } = await newPage(true);
  const H = helpers(page);
  const { ev, snap, clearCine, waitScreen, stepSim, click } = H;
  const tap = async (sel) => { await page.waitForSelector(sel, { visible: true, timeout: 5000 }); await page.tap(sel); await sleep(60); };
  const rectInfo = () => ev(() => {
    const pick = ['.hud-top', '.contract-chip', '.hud-top-btns', '.telemetry', '.stage-panel', '#touchFlight .tf-left', '#touchFlight .tf-right', '#touchFlight .tf-throttle', '#tutorialBox', '#mapBar'];
    const items = [];
    for (const sel of pick) {
      const el = document.querySelector(sel); if (!el) continue;
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      if (cs.display === 'none' || cs.visibility === 'hidden' || r.width < 2 || r.height < 2) continue;
      items.push({ sel, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
    }
    const overlaps = [];
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox > 2 && oy > 2) { const nested = (a.sel === '.hud-top' && b.sel.startsWith('.contract-chip') || b.sel === '.hud-top' && a.sel.startsWith('.contract-chip') || a.sel === '.hud-top' && b.sel === '.hud-top-btns' || b.sel === '.hud-top' && a.sel === '.hud-top-btns'); if (!nested) overlaps.push(a.sel + ' x ' + b.sel + ' ' + ox + 'x' + oy); }
    }
    const off = items.filter(i => i.x < -1 || i.y < -1 || i.x + i.w > innerWidth + 1 || i.y + i.h > innerHeight + 1).map(i => i.sel + ' ' + JSON.stringify([i.x, i.y, i.w, i.h]));
    return { items, overlaps, off, vw: innerWidth, vh: innerHeight };
  });
  await page.goto(base, { waitUntil: 'load', timeout: 30000 });
  await sleep(800);
  check(await ev(() => window.__starlift.ready && window.__starlift.screen === 'title'), 'phone: loads to title');
  const titleRects = await ev(() => ['titleNewBtn', 'titleContinueBtn', 'titleTrainingBtn', 'titleHowBtn', 'titleSettingsBtn'].map(id => { const el = document.getElementById(id); if (!el) return { id, vis: false, x: 0, y: 0, w: 0, h: 0 }; const r = el.getBoundingClientRect(); return { id, vis: getComputedStyle(el).display !== 'none' && !el.classList.contains('hidden') && r.width > 0, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; }));
  check(titleRects.filter(r => r.vis).every(r => r.x >= 0 && r.x + r.w <= 390 && r.y >= 0 && r.y + r.h <= 844 && r.w >= 40 && r.h >= 30), 'phone: title buttons are on-screen and tappable', JSON.stringify(titleRects.filter(r => r.vis).map(r => r.id + ' ' + r.w + 'x' + r.h)));
  await shot(page, 'p01-title');
  // New career through taps
  await tap('#titleNewBtn');
  check(await ev(() => !document.getElementById('newgame').classList.contains('hidden')), 'phone: New Game modal opens');
  await tap('.ng-mode[data-mode="career"]'); await tap('.ng-slot[data-slot="0"]'); await sleep(500);
  for (let i = 0; i < 10; i++) { const on = await ev(() => window.__starlift.introActive); if (!on) break; await page.keyboard.press('Escape'); await sleep(180); }
  await clearCine();
  check(await waitScreen('vab'), 'phone: career opens the VAB');
  // research shortcut (QA skips the science grind) so the rover lander parts are unlocked
  await ev(() => { const s = window.__starlift; s.addScience(700); ['survivability', 'rocketry', 'exploration'].forEach(t => s.buyTech(t)); }); await sleep(80);
  // starter + launch bar
  await tap('#vabStarterBtn'); await sleep(100);
  const lr = await ev(() => { const b = document.getElementById('vabLaunchBtn'); const r = b.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), dis: b.disabled, vw: innerWidth, vh: innerHeight }; });
  check(!lr.dis && lr.x >= 0 && lr.y >= 0 && lr.x + lr.w <= lr.vw && lr.y + lr.h <= lr.vh && lr.h >= 34, 'phone: Launch button is fixed on-screen and enabled', JSON.stringify(lr));
  // use the real palette: clear, then tap parts to build a rocket
  await tap('#vabClearBtn');
  for (const id of ['chute', 'pod', 'dove', 'rover', 'tern', 'clamp', 'albatross', 'skipper', 'heatshield2']) { await tap(`#vabPalette .part-card[data-part="${id}"]`); }
  let s = await snap();
  check(s.design.stack.length === 9 && s.designStats.valid, 'phone: tapping palette cards builds a valid rocket', 'parts ' + s.design.stack.length + ' dv ' + Math.round(s.designStats.dv));
  for (const id of ['legs', 'legs']) { await tap(`#vabPalette .part-card[data-part="${id}"]`); }
  await shot(page, 'p02-vab');
  await tap('#vabLaunchBtn'); await sleep(350);
  if (await ev(() => window.__starlift.launchCineActive)) { await page.keyboard.press('Space'); await sleep(120); }
  await clearCine();
  s = await snap();
  check(s.screen === 'flight' && s.flight, 'phone: tapping Launch starts the flight');
  await sleep(250);
  const pr3 = await ev(() => window.__starlift.render3d());
  check(!!pr3 && pr3.active && pr3.webgl >= 1 && pr3.calls > 15 && pr3.canvasW >= 390, 'phone: 3D flight view renders on the touch layout', JSON.stringify({ calls: pr3 && pr3.calls, canvas: (pr3 && pr3.canvasW) + 'x' + (pr3 && pr3.canvasH) }));
  // HUD layout check
  const rc = await rectInfo();
  check(rc.overlaps.length === 0, 'phone: flight HUD panels and touch controls do not overlap', JSON.stringify(rc.overlaps));
  check(rc.off.length === 0, 'phone: flight HUD and touch controls stay inside the 390x844 screen', JSON.stringify(rc.off));
  const touchVis = await ev(() => { const t = document.getElementById('touchFlight'); return !t.classList.contains('hidden') && getComputedStyle(t).display !== 'none'; });
  check(touchVis, 'phone: touch flight controls are shown');
  const tBtns = await ev(() => [...document.querySelectorAll('#touchFlight .tbtn')].filter(b => getComputedStyle(b).display !== 'none' && b.offsetParent !== null).map(b => { const r = b.getBoundingClientRect(); return { id: b.id, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top) }; }));
  check(tBtns.length >= 10 && tBtns.every(b => b.w >= 36 && b.h >= 34 && b.x >= 0 && b.x + b.w <= 390 && b.y >= 0 && b.y + b.h <= 844), 'phone: touch buttons are large enough and on-screen', 'count ' + tBtns.length + ' min ' + Math.min(...tBtns.map(b => Math.min(b.w, b.h))) + 'px');
  await shot(page, 'p03-flight');
  // throttle buttons, SAS, rotation, stage
  const thr0 = (await snap()).flight.throttle;
  await tap('#tfDown'); await sleep(80); const thr1 = (await snap()).flight.throttle;
  await tap('#tfUp'); await sleep(80); const thr2 = (await snap()).flight.throttle;
  check(thr1 < thr0 && thr2 > thr1, 'phone: − / + throttle buttons change the throttle', thr0 + ' -> ' + thr1 + ' -> ' + thr2);
  const sas0 = await ev(() => window.__starlift.getState().flight.sasOn);
  await tap('#tfSas'); await sleep(80); const sas1 = await ev(() => window.__starlift.getState().flight.sasOn);
  check(sas1 !== sas0, 'phone: SAS button toggles steering assist', sas0 + ' -> ' + sas1);
  await tap('#tfSas');
  // hold the rotate-right button with a real press
  const rr = await ev(() => { const r = document.getElementById('tfRight').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const ang0 = (await snap()).flight.angle;
  await page.touchscreen.touchStart(rr.x, rr.y); await sleep(140); await stepSim(0.2); await sleep(120); await page.touchscreen.touchEnd();
  const ang1 = (await snap()).flight.angle;
  check(Math.abs(ang1 - ang0) > 0.02, 'phone: holding ↻ rotates the rocket', ang0.toFixed(2) + ' -> ' + ang1.toFixed(2));
  await tap('#tfStage'); await sleep(100);
  // IVA button
  await tap('#tfIva'); await sleep(180);
  check(await ev(() => window.__starlift.getState().iva), 'phone: IVA button switches to the cockpit view');
  await shot(page, 'p04-iva');
  await tap('#tfIva'); await sleep(120);
  // Map button + close
  await tap('#tfMap'); await sleep(220);
  check(await ev(() => window.__starlift.getState().mapView), 'phone: MAP button opens the orbit map');
  const mapRects = await ev(() => { const b = document.getElementById('mapBar'); const r = b.getBoundingClientRect(); return { vis: !b.classList.contains('hidden'), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight }; });
  check(mapRects.vis && mapRects.x >= -1 && mapRects.x + mapRects.w <= mapRects.vw + 1 && mapRects.y >= 0 && mapRects.y + mapRects.h <= mapRects.vh + 1, 'phone: map controls fit on screen', JSON.stringify(mapRects));
  // zoom button toggles system view
  const zoom0 = await ev(() => window.__starlift.getState().mapZoom);
  await tap('#mapZoomBtn'); await sleep(150);
  const zoom1 = await ev(() => window.__starlift.getState().mapZoom);
  check(zoom1 !== zoom0, 'phone: ZOOM on the map switches to the system view', zoom0 + ' -> ' + zoom1);
  await shot(page, 'p05-system-map');
  await tap('#mapCloseBtn'); await sleep(150);
  check(!(await ev(() => window.__starlift.getState().mapView)), 'phone: CLOSE MAP returns to flight');
  // Science overlay from the touch button
  await tap('#tfSci'); await sleep(200);
  const sciR = await ev(() => { const m = document.querySelector('#science .modal'); const r = m.getBoundingClientRect(); const c = document.getElementById('scienceClose'); const cr = c.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), cx: Math.round(cr.left + cr.width / 2), cy: Math.round(cr.top + cr.height / 2) }; });
  check(sciR.x >= 0 && sciR.x + sciR.w <= 390 && sciR.cy > 0 && sciR.cy < 844, 'phone: Science panel fits the screen', JSON.stringify(sciR));
  await page.touchscreen.tap(sciR.cx, sciR.cy); await sleep(180);
  check(await ev(() => document.getElementById('science').classList.contains('hidden')), 'phone: Science close button responds to touch');
  // EVA on touch (tap tfEva) then board again
  await tap('#tfEva'); await sleep(150);
  check(!!(await snap()).flight.eva, 'phone: EVA button starts a spacewalk');
  await tap('#tfEva'); await sleep(180);
  check(!(await snap()).flight.eva, 'phone: EVA button climbs back aboard');
  // Rover: land on Cinder via hook, tap ROVER, hold ↻ to drive
  await ev(() => window.__starlift.landOn('cinder', 2)); await sleep(100);
  for (let i = 0; i < 12; i++) { const r = await stepSim(0.2); if (r.card) await clearCine(); if (r.f && r.f.landed) break; }
  // make sure the rover part survived (the lander has one)
  s = await snap();
  const roverBtnVis = await ev(() => { const b = document.getElementById('tfRover'); return !b.classList.contains('hidden') && getComputedStyle(b).display !== 'none'; });
  check(roverBtnVis, 'phone: ROVER touch button appears after landing', 'canDeploy ' + (s.flight && s.flight.canDeployRover));
  await tap('#tfRover'); await sleep(180);
  s = await snap(); check(!!(s.flight && s.flight.rov), 'phone: ROVER button deploys the rover');
  const rr0 = await ev(() => { const r = document.getElementById('tfRight').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.touchscreen.touchStart(rr0.x, rr0.y); await sleep(150);
  for (let i = 0; i < 8; i++) await stepSim(0.15);
  await sleep(120); await page.touchscreen.touchEnd();
  s = await snap();
  check(s.flight.rov && s.flight.rov.odo > 1, 'phone: holding ↻ drives the rover', 'odo ' + (s.flight.rov ? s.flight.rov.odo.toFixed(1) : 0));
  await shot(page, 'p06-rover');
  const rc2 = await rectInfo();
  check(rc2.overlaps.length === 0 && rc2.off.length === 0, 'phone: HUD still clean after rover deployment', JSON.stringify(rc2.overlaps.concat(rc2.off)));
  // Tracking overlay on phone
  await tap('#hudTrackBtn'); await sleep(220);
  const tr = await ev(() => { const m = document.querySelector('#tracking .modal'); const r = m.getBoundingClientRect(); const c = document.getElementById('trackingClose'); const cr = c.getBoundingClientRect(); return { vis: !document.getElementById('tracking').classList.contains('hidden'), x: Math.round(r.left), w: Math.round(r.width), cx: Math.round(cr.left + cr.width / 2), cy: Math.round(cr.top + cr.height / 2) }; });
  check(tr.vis && tr.x >= 0 && tr.x + tr.w <= 390, 'phone: Tracking panel fits the screen', JSON.stringify(tr));
  await page.touchscreen.tap(tr.cx, tr.cy); await sleep(180);
  check(await ev(() => document.getElementById('tracking').classList.contains('hidden')), 'phone: Tracking close button responds to touch');
  // audio on phone
  const au = await ev(() => ({ created: window.__audio.created, state: window.__audio.ctxs.length ? window.__audio.ctxs[0].state : 'none' }));
  check(au.state === 'running' && au.created > 5, 'phone: audio runs after touch gestures', JSON.stringify(au));
  check(errors.length === 0, 'phone run had no page or console errors', JSON.stringify(errors.slice(0, 4)));
  out('phone errors: ' + JSON.stringify(errors.slice(0, 4)));
  await page.close();
}

/* ================================================================== CONTENT CHAPTER */
async function contentChecks() {
  out('\n===== CONTENT: NEW PARTS, EXPERIMENTS, EPILOGUE =====');
  const { page, errors } = await newPage(false);
  const H = helpers(page);
  const { ev, snap, clearCine, click } = H;
  await page.goto(base, { waitUntil: 'load', timeout: 30000 });
  await sleep(800);
  const data = await ev(() => {
    const D = window.SLData, P = window.SLPhysics;
    const ids = Object.keys(D.PARTS);
    const inTech = {};
    D.TECHS.forEach(t => t.parts.forEach(id => { if (inTech[id]) inTech[id] += ',' + t.id; else inTech[id] = t.id; }));
    function mk(extra) { const d = D.starterDesign(); (extra || []).forEach((id, i) => d.stack.push({ uid: 'x' + i + id, id })); return new P.SLSim(d); }
    const air = mk(['seismo', 'drill', 'spectro']); air.active = true; air.airborne = true;
    const seismoAir = air.expAvailable('seismo'), drillAir = air.expAvailable('drill'), specAir = air.expAvailable('spectro');
    air.teleportRelative('cinder', 2, true); air.landed = true; air.airborne = false;
    const seismoGround = air.expAvailable('seismo'), drillGround = air.expAvailable('drill'), specGround = air.expAvailable('spectro');
    const bare = mk([]); bare.active = true; bare.airborne = true;
    return {
      parts: ids.length, order: D.PART_ORDER.length,
      noTech: ids.filter(id => !inTech[id]), mismatch: ids.filter(id => inTech[id] !== D.PARTS[id].tech),
      techs: D.TECHS.length, bodies: D.BODIES.map(b => b.id), experiments: D.EXPERIMENTS.length,
      story: D.STORY.length, side: D.SIDE.length, epilogue: D.EPILOGUE.length, milestones: D.MILESTONES.length,
      allByTech: D.partsForTechs(D.TECHS.map(t => t.id)).length,
      seismoAir: seismoAir.ok, drillAir: drillAir.ok, specAir: specAir.ok,
      seismoGround: seismoGround.ok, drillGround: drillGround.ok, specGround: specGround.ok,
      bareSeismo: bare.expAvailable('seismo').ok,
      techParts: { surface: D.techParts('surface'), deepspace: D.techParts('deepspace'), propulsion: D.techParts('propulsion'), orbital: D.techParts('orbital'), aeronautics: D.techParts('aeronautics'), basic: D.techParts('basic'), heavy: D.techParts('heavy'), rocketry: D.techParts('rocketry'), science: D.techParts('science') }
    };
  });
  check(data.parts === 86 && data.order === 86 && data.allByTech === 86, '86 rocket parts, all in PART_ORDER and unlocked by the tech tree', 'parts ' + data.parts + ' byTech ' + data.allByTech);
  check(data.noTech.length === 0 && data.mismatch.length === 0, 'every part belongs to its matching technology', 'missing ' + data.noTech.join(',') + ' mismatch ' + data.mismatch.join(','));
  check(['seismo', 'drill', 'heatshield3', 'legsHeavy', 'ridge'].every(id => data.techParts.surface.includes(id)) && data.techParts.science.includes('spectro'), 'Surface Operations unlocks the new surface parts and Field Science the spectrometer', data.techParts.surface.join(',') + ' / science ' + data.techParts.science.join(','));
  check(['titan', 'reactor', 'solarHuge', 'antennaBig'].every(id => data.techParts.deepspace.includes(id)) && data.techParts.propulsion.includes('atom') && data.techParts.orbital.includes('hub') && data.techParts.heavy.includes('colossus'), 'Deep Space, Advanced Propulsion, Orbital Construction and Heavy Lift unlock their parts');
  check(['delta', 'canard', 'tail'].every(id => data.techParts.aeronautics.includes(id)) && ['wren', 'kite', 'thistle'].every(id => data.techParts.basic.includes(id)) && ['kestrelT', 'skua'].every(id => data.techParts.rocketry.includes(id)), 'Aeronautics, Start and Rocketry unlock the new aero, starter and rocket parts');
  check(data.techs === 14 && data.bodies.length === 14 && data.experiments === 13 && data.side === 27 && data.epilogue === 8 && data.milestones === 33, 'fourteen techs, fourteen worlds, thirteen experiments, 27 side and 8 epilogue contracts, 33 milestones', 'techs ' + data.techs + ' bodies ' + data.bodies.length + ' exp ' + data.experiments);
  check(data.specAir && !data.seismoAir && !data.drillAir && data.seismoGround && data.drillGround && !data.bareSeismo, 'seismometer and core drill need a landing; spectrometer works in flight; missing parts block experiments', JSON.stringify({ air: [data.seismoAir, data.drillAir, data.specAir], ground: [data.seismoGround, data.drillGround, data.specGround], bare: data.bareSeismo }));
  // epilogue: finish the story with the debug hook, then land on Willow for the first epilogue contract
  await ev(() => window.__starlift.newCareer()); await sleep(300); await clearCine();
  for (let i = 0; i < 12; i++) { const id = await ev(() => window.__starlift.completeActiveContract()); if (!id) break; }
  await clearCine();
  let info = await ev(() => window.__starlift.storyInfo());
  check(info.completed.length === 10 && info.story === null, 'all ten story contracts complete', info.completed.join(','));
  check(info.epilogue === 'ep_willow', 'epilogue contracts open after the story', String(info.epilogue));
  await ev(() => window.__starlift.openOverlay('contracts')); await sleep(220);
  const epRow = await ev(() => { const r = document.querySelector('#contractsList [data-epilogue="ep_willow"]'); return { has: !!r, active: !!(r && r.classList.contains('active')), rows: document.querySelectorAll('#contractsList [data-epilogue]').length }; });
  check(epRow.has && epRow.active && epRow.rows === 8, 'Mission Control lists the eight epilogue contracts with the next one active', JSON.stringify(epRow));
  await ev(() => window.__starlift.closeOverlay()); await sleep(120);
  await ev(() => window.__starlift.landOn('willow', 2)); await sleep(150);
  let landedW = false;
  for (let i = 0; i < 30 && !landedW; i++) {
    const r = await ev(() => { window.__starlift.tick(0.2); const st = window.__starlift.getState(); return { landed: !!(st.flight && (st.flight.landed || st.flight.crashed)) }; });
    if (r.landed) landedW = true;
  }
  await clearCine();
  info = await ev(() => window.__starlift.storyInfo());
  const stW = await ev(() => window.__starlift.getState());
  check(landedW && stW.flight && stW.flight.landedOn === 'willow' && !stW.flight.crashed, 'ship lands on the new moon Willow', 'result ' + (stW.flight && stW.flight.result));
  check(info.epiDone.includes('ep_willow'), 'Epilogue · Willow contract completes on landing', info.epiDone.join(','));
  check(stW.milestones.includes('land_willow'), 'Willow landing milestone is granted', stW.milestones.filter(m => /willow/.test(m)).join(','));
  await shot(page, '20-willow-epilogue');
  // sandbox hangar: all 86 parts unlocked, and a rocket built from the new parts is valid
  await ev(() => window.__starlift.startSandbox()); await sleep(350); await clearCine();
  const pal = await ev(() => { const cards = [...document.querySelectorAll('#vabPalette .part-card')]; return { n: cards.length, locked: cards.filter(c => c.classList.contains('locked')).length, hasNew: ['titan', 'colossus', 'atom', 'ion', 'hab', 'seismo', 'ridge'].every(id => !!document.querySelector('#vabPalette .part-card[data-part="' + id + '"]')) }; });
  check(pal.n === 86 && pal.locked === 0 && pal.hasNew, 'sandbox hangar shows all 86 parts unlocked', JSON.stringify(pal));
  await click('#vabClearBtn');
  for (const id of ['chute', 'cupola', 'hab', 'hub', 'titan', 'colossus']) await click(`#vabPalette .part-card[data-part="${id}"]`);
  const stB = await snap();
  check(stB.designStats.valid && stB.designStats.dv > 2500, 'heavy station rocket from new parts is valid in the hangar', 'dv ' + Math.round(stB.designStats.dv) + ' twr ' + stB.designStats.twr.toFixed(2));
  check(errors.length === 0, 'content checks had no page errors', JSON.stringify(errors.slice(0, 3)));
  await page.close();
}

try {
  if (only.includes('desktop')) await desktop();
  if (only.includes('desktop') || only.includes('content')) await contentChecks();
  if (only.includes('phone')) await phone();
} catch (e) {
  failN++; failures.push('FATAL ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
  out('FATAL ' + (e && e.stack ? e.stack : e));
}
await browser.close();
out('\n===== ' + passN + ' passed, ' + failN + ' failed =====');
if (failN) out('FAILED: ' + failures.join(' ;; '));
try { fs.writeFileSync(outFile, logLines.join('\n') + '\n'); } catch (e) {}
process.exitCode = failN ? 1 : 0;

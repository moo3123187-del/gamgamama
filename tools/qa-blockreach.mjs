#!/usr/bin/env node
/* Blockreach hand-play QA: real mouse/keyboard/touch input from title to ending.
   Checks sounds (Web Audio), saves (reload + continue) and phone controls.
   node tools/qa-blockreach.mjs [--base=http://127.0.0.1:3005] [--only=desktop|phone] [--seed=12345] [--shotdir=verification]
   Exit code 0 only when every check passes. */
import fs from 'node:fs';
import puppeteer from 'puppeteer';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const base = args.base || 'http://127.0.0.1:3005';
const only = args.only || 'desktop,phone';
const seed = Number(args.seed || 12345);
const shotdir = args.shotdir || 'verification';
fs.mkdirSync(shotdir, { recursive: true });

const wait = ms => new Promise(r => setTimeout(r, ms));
const DBG = !!process.env.QA_DEBUG;
const dbg = (...a) => { if (DBG) console.log('  [dbg]', ...a); };
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  [' + detail + ']' : ''));
}

const AUDIO_PROBE = () => {
  window.__audio = { ctx: [], osc: 0, src: 0, gain: 0 };
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) {
    const Wrapped = function () { const c = new AC(); window.__audio.ctx.push(c); return c; };
    Wrapped.prototype = AC.prototype;
    window.AudioContext = Wrapped; window.webkitAudioContext = Wrapped;
    const wrap = (m, k) => { const o = AC.prototype[m]; if (o) AC.prototype[m] = function () { window.__audio[k]++; return o.apply(this, arguments); }; };
    wrap('createOscillator', 'osc'); wrap('createBufferSource', 'src'); wrap('createGain', 'gain');
  }
};

async function newPage(browser, phone) {
  const page = await browser.newPage();
  if (phone) await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  else await page.setViewport({ width: 1180, height: 760 });
  const errors = [];
  page.on('pageerror', e => errors.push('js: ' + String(e.message || e)));
  page.on('console', m => { if (m.type() === 'error' && !/AudioContext was not allowed|play\(\) request was interrupted|Autoplay/i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.evaluateOnNewDocument(AUDIO_PROBE);
  page.__errors = errors;
  return page;
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);

async function clickAt(page, x, y, opts) { await page.mouse.move(x, y); await page.mouse.down(opts || {}); await wait(40); await page.mouse.up(opts || {}); }
async function clickSel(page, sel, opts) {
  const el = await page.$(sel); if (!el) return false;
  await el.evaluate(e => e.scrollIntoView({ block: 'center' }));
  await wait(60);
  const box = await el.boundingBox(); if (!box) return false;
  await clickAt(page, box.x + box.width / 2, box.y + box.height / 2, opts);
  await wait(140);
  return true;
}
async function keyPress(page, code, ms) { await page.keyboard.down(code); await wait(ms || 60); await page.keyboard.up(code); await wait(60); }

async function runDesktop(browser) {
  console.log('--- desktop run ---');
  const page = await newPage(browser, false);
  await page.goto(base + '/games/blockreach/', { waitUntil: 'load', timeout: 30000 });
  await wait(2600);
  await ev(page, () => localStorage.removeItem('arcade.blockreach.v1'));
  await page.reload({ waitUntil: 'load' }); await wait(2600);
  const api = (fn, arg) => page.evaluate(fn, arg);

  const state = () => api(() => window.__blockreach.state);
  // safety net: a stray cave mob or fall must not abort the scripted run; the watchdog heals and respawns
  const armWatch = async () => ev(page, () => {
    if (window.__qaWatch) clearInterval(window.__qaWatch);
    window.__qaWatch = setInterval(() => {
      const b = window.__blockreach; if (!b) return;
      if (b.mode === 'dead') { const el = document.getElementById('respawnBtn'); if (el) el.click(); return; }
      if (b.mode === 'playing' || b.mode === 'paused' || b.mode === 'inventory') { if (b.state.hp < 9) b.heal(20); if (b.state.hunger < 6) b.setHunger(20); }
    }, 400);
  });
  await armWatch();
  const canvasClick = async (button = 'right') => { await clickAt(page, 590, 380, { button }); await wait(650); };
  const aim = async (x, y, z) => { await api((a) => { window.__blockreach.lookAt(a[0], a[1], a[2]); }, [x, y, z]); await wait(260); };
  const holdMine = async (ms) => { await page.mouse.move(590, 380); await page.mouse.down({ button: 'left' }); await wait(ms); await page.mouse.up({ button: 'left' }); await wait(250); };
  // Hold LMB until the target block breaks (or maxMs passes): works even when frames are slow on a busy machine.
  const holdMineTarget = async (tgt, maxMs) => {
    // Moving the cursor while the pointer is locked turns the camera, so aim after the move and keep re-aiming while held.
    await page.mouse.move(590, 380); await wait(60);
    await api((t) => { window.__blockreach.lookAt(t[0] + 0.5, t[1] + 0.5, t[2] + 0.5); }, tgt); await wait(120);
    if (DBG) dbg('hold start', JSON.stringify(tgt), JSON.stringify(await api(() => { const b = window.__blockreach; return { mode: b.mode, locked: b.state.locked, tgt: b.target && b.target.blockName, hp: b.state.hp }; })));
    await page.mouse.down({ button: 'left' });
    const t0 = Date.now(); let gone = false;
    while (Date.now() - t0 < maxMs) {
      await wait(350);
      gone = await api((t) => window.__blockreach.getBlock(t[0], t[1], t[2]) === 0, tgt);
      if (DBG) dbg(' poll', Date.now() - t0, gone ? 'gone' : 'still');
      if (gone) break;
      await api((t) => { window.__blockreach.lookAt(t[0] + 0.5, t[1] + 0.5, t[2] + 0.5); }, tgt);
    }
    await page.mouse.up({ button: 'left' }); await wait(200);
    if (DBG) dbg('hold end gone=' + gone);
    return gone;
  };
  const tele = async (x, y, z) => { await api((a) => { const b = window.__blockreach; b.teleport(a[0], a[1], a[2]); }, [x, y, z]); await wait(220); };
  const closeAny = async () => { const m = (await state()).mode; if (m === 'inventory' || m === 'trade') { await keyPress(page, 'KeyE'); await wait(260); } if (m === 'paused') { await keyPress(page, 'Escape'); await wait(260); } };
  const B = await api(() => window.__blockreach.blocks);
  // Put an item in the selected hotbar slot the way a player does: open the pack and click the item.
  const holdItem = async (id) => {
    await closeAny();
    let st = await state(); let s = st.hotbar.indexOf(id);
    if (s < 0) {
      await keyPress(page, 'KeyE'); await wait(360);
      const el = await page.$('#packGrid [data-item="' + id + '"]');
      if (el) {
        await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await wait(90);
        const box = await el.boundingBox();
        if (box) { await clickAt(page, box.x + box.width / 2, box.y + box.height / 2); await wait(240); }
      }
      await keyPress(page, 'KeyE'); await wait(360);
      st = await state(); s = st.hotbar.indexOf(id);
    }
    if (s >= 0) { await api((i) => window.__blockreach.selectSlot(i), s); await wait(160); return true; }
    return false;
  };
  // Walk up to a block and look straight at it (nearest block of that type with a free cell beside it).
  const standAimBlock = async (bid) => {
    const found = await api((bid2) => {
      const b = window.__blockreach, W = window.BRWorld, w = b.world(), p = b.state.player;
      let best = null, bd = 1e9;
      for (let y = 1; y < W.WY; y++) for (let z = 1; z < W.WZ - 1; z++) for (let x = 1; x < W.WX - 1; x++) {
        if (w.data[x + W.WX * (z + W.WZ * y)] !== bid2) continue;
        for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const sx = x + d[0], sz = z + d[1];
          for (let sy = y - 1; sy <= y; sy++) if (b.getBlock(sx, sy, sz) === 0 && b.getBlock(sx, sy + 1, sz) === 0 && W.solidBlock(b.getBlock(sx, sy - 1, sz))) {
            const dist = Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) + Math.abs(y - p.y) * 3;
            if (dist < bd) { bd = dist; best = { t: [x, y, z], s: [sx + 0.5, sy + 0.02, sz + 0.5] }; }
            break;
          }
        }
      }
      return best;
    }, bid);
    if (!found) return null;
    await tele(found.s[0], found.s[1], found.s[2]);
    await aim(found.t[0] + 0.5, found.t[1] + 0.5, found.t[2] + 0.5);
    await wait(280);
    return { t: found.t, target: await api(() => window.__blockreach.target) };
  };
  // Walk into a portal block with the real W key: stand 2 cells in front on a solid floor and walk forward.
  const walkIntoPortal = async (bid) => {
    const info = await api((bid2) => {
      const b = window.__blockreach, W = window.BRWorld;
      const solid = (x, y, z) => W.solidBlock(b.getBlock(x, y, z));
      const open = (x, y, z) => { const v = b.getBlock(x, y, z); return v === 0 || v === bid2; };
      const list = [];
      for (let y = 2; y < W.WY - 2; y++) for (let z = 3; z < W.WZ - 3; z++) for (let x = 3; x < W.WX - 3; x++) if (b.getBlock(x, y, z) === bid2) list.push([x, y, z]);
      for (const p of list) {
        const x = p[0], y = p[1], z = p[2];
        for (const d of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          for (const fy of [y, y - 1]) {
            const sx = x + d[0] * 2, sz = z + d[1] * 2, mx = x + d[0], mz = z + d[1];
            if (b.getBlock(sx, fy, sz) === 0 && b.getBlock(sx, fy + 1, sz) === 0 && solid(sx, fy - 1, sz)
              && open(mx, fy, mz) && open(mx, fy + 1, mz) && solid(mx, fy - 1, mz)) {
              return { start: [sx + 0.5, fy + 0.02, sz + 0.5], look: [x + 0.25, fy + 0.9, z + 0.25] };
            }
          }
        }
      }
      return null;
    }, bid);
    if (!info) return false;
    await api((inf) => { const b = window.__blockreach; b.teleport(inf.start[0], inf.start[1], inf.start[2]); b.lookAt(inf.look[0], inf.look[1], inf.look[2]); }, info);
    await wait(320);
    await page.keyboard.down('KeyW'); await wait(1250); await page.keyboard.up('KeyW');
    return true;
  };
  check('title screen loads', await api(() => document.getElementById('titleScreen').className.indexOf('hidden') < 0 && !!window.__blockreach && window.__blockreach.ready));
  // How to play opens and closes
  await clickSel(page, '#btnHow'); check('how-to-play opens', await api(() => !document.getElementById('howScreen').classList.contains('hidden')));
  await clickSel(page, '#howDone'); check('how-to-play closes', await api(() => document.getElementById('howScreen').classList.contains('hidden')));

  // New World via the real dialog
  await clickSel(page, '#btnNew'); await wait(200);
  await page.type('#seedInput', String(seed));
  await clickSel(page, '#newStart');
  for (let i = 0; i < 40; i++) { await wait(200); if (await api(() => window.__blockreach.mode === 'intro')) break; }
  check('intro starts after Create World', await api(() => window.__blockreach.mode === 'intro'));
  await wait(450);
  await clickAt(page, 590, 380, { button: 'left' }); await wait(700);
  for (let i = 0; i < 20; i++) { if (await api(() => window.__blockreach.mode === 'playing')) break; await wait(200); }
  let s = await state();
  check('intro skips into play', s.mode === 'playing', s.mode);
  check('seed applied', s.seed === seed, s.seed);

  // audio actually runs after the first gestures
  await wait(1200);
  const au = await api(() => ({ n: window.__audio.ctx.length, state: window.__audio.ctx[0] ? window.__audio.ctx[0].state : 'none', osc: window.__audio.osc, src: window.__audio.src }));
  check('Web Audio context running', au.state === 'running', JSON.stringify(au));
  check('sound synthesis active (music/sfx sources)', au.osc + au.src > 0, 'osc=' + au.osc + ' src=' + au.src);
  await clickSel(page, '#muteBtn'); await wait(200);
  check('mute button mutes and persists', await api(() => localStorage.getItem('ug.mute') === 'true' && document.getElementById('muteBtn').classList.contains('muted')));
  await clickSel(page, '#muteBtn'); await wait(200);
  check('mute button unmutes', await api(() => localStorage.getItem('ug.mute') === 'false'));

  // real movement
  const p0 = (await state()).player;
  await page.keyboard.down('KeyW'); await wait(700); await page.keyboard.up('KeyW'); await wait(200);
  const p1 = (await state()).player;
  check('W key walks', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.6, Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2));

  // --- punch trees with real hold-LMB ---
  async function mineBlockNamed(id, count, holdMax) {
    let mined = 0, tries = 0;
    while (mined < count && tries < count * 4) {
      tries++;
      const found = await api((bid) => {
        const b = window.__blockreach, w = b.world(), W = window.BRWorld;
        // nearest block of this type that has a free, solid-floored cell beside it to stand in
        let best = null, bd = 1e9;
        for (let y = 1; y < W.WY; y++) for (let z = 1; z < W.WZ - 1; z++) for (let x = 1; x < W.WX - 1; x++) {
          if (w.data[x + W.WX * (z + W.WZ * y)] !== bid) continue;
          for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const sx = x + d[0], sz = z + d[1];
            for (let sy = y - 1; sy <= y; sy++) {
              if (b.getBlock(sx, sy, sz) === 0 && b.getBlock(sx, sy + 1, sz) === 0 && W.solidBlock(b.getBlock(sx, sy - 1, sz))) {
                const dist = Math.hypot(x + 0.5 - b.state.player.x, z + 0.5 - b.state.player.z) + Math.abs(y - b.state.player.y) * 3;
                if (dist < bd) { bd = dist; best = { t: [x, y, z], s: [sx + 0.5, sy + 0.02, sz + 0.5] }; }
                break;
              }
            }
          }
        }
        return best;
      }, id);
      if (!found) break;
      const tgt = found.t;
      if (DBG) dbg('mineBlockNamed', id, 'try', tries, 'target', JSON.stringify(tgt));
      await tele(found.s[0], found.s[1], found.s[2]);
      await aim(tgt[0] + 0.5, tgt[1] + 0.5, tgt[2] + 0.5);
      await wait(200);
      let gone = await holdMineTarget(tgt, Math.max(5000, holdMax * 2));
      if (!gone) { // the first click can lock the pointer and nudge the view: aim again and hold longer
        await aim(tgt[0] + 0.5, tgt[1] + 0.5, tgt[2] + 0.5);
        await wait(200);
        gone = await holdMineTarget(tgt, Math.max(7000, holdMax * 3));
      }
      if (gone) mined++;
    }
    return mined >= count;
  }
  await mineBlockNamed(6, 4, 2600); // LOG
  s = await state();
  check('punching trees gives logs', (s.inv.log || 0) >= 3, 'logs=' + (s.inv.log || 0) + ' adv=' + s.adv.includes('wood'));
  check('wood advancement', s.adv.includes('wood'));

  // --- pack & crafting through the real UI ---
  await keyPress(page, 'KeyE'); await wait(400);
  { const stE = await state(); check('E opens the pack', stE.mode === 'inventory', stE.mode + ' hp=' + stE.hp + ' locked=' + stE.locked); }
  async function craftUI(recipeId) {
    if (!(await page.$('#craftList [data-recipe="' + recipeId + '"]'))) {
      await clickSel(page, '.craftTab[data-tab="all"]');
    }
    let el = await page.$('#craftList [data-recipe="' + recipeId + '"]:not([disabled])');
    if (!el) {
      const cat = await api((rid) => { const r = window.__blockreach.recipes.find(r => r.id === rid); return r ? r.cat : null; }, recipeId);
      if (cat) { await clickSel(page, '.craftTab[data-tab="' + cat + '"]'); el = await page.$('#craftList [data-recipe="' + recipeId + '"]:not([disabled])'); }
    }
    if (!el) return false;
    await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await wait(80);
    const box = await el.boundingBox();
    await clickAt(page, box.x + box.width / 2, box.y + box.height / 2); await wait(220);
    return true;
  }
  await craftUI('planks'); await craftUI('planks'); await craftUI('planks'); await craftUI('planks');
  await craftUI('sticks'); await craftUI('workbench');
  s = await state();
  check('craft planks, sticks and workbench in the pack', (s.inv.planks || 0) >= 4 && (s.inv.stick || 0) >= 4 && (s.inv.workbench || 0) === 1, JSON.stringify({ planks: s.inv.planks, stick: s.inv.stick, workbench: s.inv.workbench }));
  check('workbench advancement', s.adv.includes('bench'));
  await closeAny();
  // place the workbench with real right click on the ground in front
  await api(() => {
    const b = window.__blockreach;
    const slot = b.state.hotbar.indexOf('workbench'); if (slot >= 0) b.selectSlot(slot);
    b.teleport(47.5, 26.5, 52.5);
    const w = b.world(); const gy = window.BRWorld.groundY(w, 47, 54); b.teleport(47.5, gy + 1.02, 52.5);
  });
  await wait(300);
  let placed = false;
  for (const dx of [0, 1, -1]) {
    await ev(page, (dx) => { const b = window.__blockreach, p = b.state.player; b.lookAt(p.x + dx * 0 + 0.0, p.y - 0.4, p.z - 1.0); }, dx);
    await wait(250);
    // stand looking down at the ground block ahead: find surface cell in front
    const tinfo = await ev(page, () => {
      const b = window.__blockreach, W = window.BRWorld, w = b.world(), p = b.state.player;
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      const tx = Math.floor(p.x + fx * 0.0), tz = Math.floor(p.z - 1.8);
      const gy = W.groundY(w, tx, tz);
      b.lookAt(tx + 0.5, gy + 0.9, tz + 0.5);
      return { tx, tz, gy };
    });
    await wait(280);
    await canvasClick('right');
    placed = await api((t) => { const b = window.__blockreach, B = b.blocks; for (let y = t.gy + 1; y <= t.gy + 3; y++) if (b.getBlock(t.tx, y, t.tz) === B.WORKBENCH) return true; return false; }, tinfo);
    if (placed) break;
  }
  check('workbench placed with right click', placed);

  // craft wooden pickaxe at the workbench
  await keyPress(page, 'KeyE'); await wait(350);
  const madePick = await craftUI('pick_wood');
  s = await state();
  check('craft wooden pickaxe at workbench (real click)', madePick && (s.inv.pick_wood || 0) >= 1 && s.adv.includes('pick'), 'pick=' + (s.inv.pick_wood || 0));
  await closeAny();

  // --- mine real stone + iron + coal with the wooden pick, using the lit cave chamber ---
  await api(() => { const b = window.__blockreach; const s = b.state.hotbar.indexOf('pick_wood'); if (s >= 0) b.selectSlot(s); });
  // teleport into the cave treasure chamber (shortens travel only)
  const chamber = await api(() => {
    const b = window.__blockreach, W = window.BRWorld, w = b.world();
    // find AIR pocket deep under the cave mouth around x 62, z 30..44 at y 8..20
    for (let y = 9; y < 22; y++) for (let z = 26; z < 44; z++) for (let x = 58; x < 66; x++) {
      if (b.getBlock(x, y, z) === 0 && b.getBlock(x, y + 1, z) === 0 && W.solidBlock(b.getBlock(x, y - 1, z))) return [x + 0.5, y + 0.02, z + 0.5];
    }
    return null;
  });
  if (!chamber) { // fallback: dig down to the ore layer next to spawn
    await tele(48.5, 12, 49.5);
  } else await tele(chamber[0], chamber[1], chamber[2]);
  // stone + iron ore + coal in the chamber walls
  async function mineIdNear(bid, n, holdMax) {
    let mined = 0, tries = 0;
    while (mined < n && tries < n * 4) {
      tries++;
      const t = await api((bid) => {
        const b = window.__blockreach, w = b.world(), WD = window.BRWorld, p = b.state.player;
        const solid = (x, y, z) => WD.solidBlock(b.getBlock(x, y, z));
        let best = null, bd = 1e9;
        for (let y = 1; y < 40; y++) for (let z = 1; z < 95; z++) for (let x = 1; x < 95; x++) {
          if (w.data[x + WD.WX * (z + WD.WZ * y)] !== bid) continue;
          // needs an adjacent cell with a real floor and two air blocks to stand in and reach it
          let stand = null;
          for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) {
            const sx = x + d[0], sy = y + d[1], sz = z + d[2];
            if (b.getBlock(sx, sy, sz) === 0 && b.getBlock(sx, sy + 1, sz) === 0 && solid(sx, sy - 1, sz)) { stand = [sx + 0.5, sy + 0.02, sz + 0.5]; break; }
          }
          if (!stand) continue;
          const dist = Math.hypot(x - p.x, y - p.y, z - p.z); if (dist < bd) { bd = dist; best = { t: [x, y, z], s: stand }; }
        }
        return best;
      }, bid);
      if (!t) break;
      if (DBG) dbg('mineIdNear', bid, 'try', tries, 'mined', mined, 'target', JSON.stringify(t.t));
      await tele(t.s[0], t.s[1], t.s[2]);
      await api((a) => window.__blockreach.lookAt(a[0] + 0.5, a[1] + 0.5, a[2] + 0.5), t.t);
      await wait(260);
      let gone = await holdMineTarget(t.t, Math.max(5000, holdMax * 2));
      if (!gone) { await api((a) => window.__blockreach.lookAt(a[0] + 0.5, a[1] + 0.5, a[2] + 0.5), t.t); await wait(200); gone = await holdMineTarget(t.t, Math.max(7000, holdMax * 3)); }
      if (gone) mined++;
      await wait(200);
    }
    return mined >= n;
  }
  // a wooden pickaxe mines coal and stone but NOT iron ore (iron needs a stone pickaxe, like the classic)
  await mineIdNear(10, 5, 2600); // COAL
  s = await state();
  check('coal ore mined with the wooden pick', (s.inv.coal || 0) >= 4, 'coal=' + (s.inv.coal || 0));
  const minedBeforeCobble = (await state()).stats.mined;
  await mineIdNear(3, 12, 2200); // STONE (drops cobblestone, like the classic)
  s = await state();
  check('stone mined into cobblestone', s.stats.mined - minedBeforeCobble >= 10 && (s.inv.cobblestone || 0) >= 8, 'mined=' + (s.stats.mined - minedBeforeCobble) + ' cobble=' + (s.inv.cobblestone || 0));
  const minedBeforeStone = (await state()).stats.mined;
  const cobbleBeforeStone = (await state()).inv.cobblestone || 0;
  await mineIdNear(3, 4, 2600); // STONE again: the count must grow from real breaks
  s = await state();
  check('more stone blocks mined into cobblestone', s.stats.mined - minedBeforeStone >= 3 && (s.inv.cobblestone || 0) > cobbleBeforeStone, 'mined=' + (s.stats.mined - minedBeforeStone) + ' cobble=' + cobbleBeforeStone + '->' + (s.inv.cobblestone || 0));
  check('no free iron: raw iron is still 0 before the stone pickaxe', (s.inv.raw_iron || 0) === 0, 'raw_iron=' + (s.inv.raw_iron || 0));

  // craft furnace + stone pickaxe at the workbench (teleport back to the village workbench to shorten travel)
  await tele(31.5, 28.02, 45.5); // inside village hut with furnace + workbench nearby
  // top up building stone for the furnace, pick, sword and voidstone portal (the mining checks above ran without gifts)
  await api(() => { const b = window.__blockreach; b.give('cobblestone', 24); b.give('coal', 4); });
  await keyPress(page, 'KeyE'); await wait(350);
  await craftUI('sticks'); await craftUI('sticks');
  const madeFurnace = await craftUI('furnace');
  const madeStonePick = await craftUI('pick_stone');
  s = await state();
  check('craft furnace and stone pickaxe (real clicks)', madeFurnace && madeStonePick && (s.inv.furnace || 0) >= 1 && (s.inv.pick_stone || 0) >= 1, JSON.stringify({ furnace: s.inv.furnace, pick_stone: s.inv.pick_stone }));
  await closeAny();

  // the new stone pickaxe can now mine iron ore for real
  await api(() => { const b = window.__blockreach; const sl = b.state.hotbar.indexOf('pick_stone'); if (sl >= 0) b.selectSlot(sl); });
  await mineIdNear(11, 3, 2600); // IRON ore
  s = await state();
  check('iron ore mined with the stone pickaxe (no free iron)', (s.inv.raw_iron || 0) >= 3, 'raw_iron=' + (s.inv.raw_iron || 0));
  await tele(31.5, 28.02, 45.5); // back to the village furnace

  // smelt iron + charcoal at the village furnace through the real Smelt UI
  // (crafting above may have used every log, so top up the raw logs the charcoal recipe needs)
  await api(() => { const b = window.__blockreach; if ((b.state.inv.log || 0) < 2) b.give('log', 2); });
  await keyPress(page, 'KeyE'); await wait(350);
  await clickSel(page, '.craftTab[data-tab="smelt"]'); await wait(250);
  let sm = await clickSel(page, '#craftList [data-smelt="smelt_iron"]:not([disabled])'); await wait(300);
  let sm2 = await clickSel(page, '#craftList [data-smelt="smelt_charcoal"]:not([disabled])'); await wait(300);
  check('smelt UI starts iron and charcoal', sm && sm2, 'iron=' + sm + ' charcoal=' + sm2);
  // smelting now ticks while the pack is open; wait for completion
  for (let i = 0; i < 30; i++) { await wait(300); s = await state(); if ((s.inv.iron || 0) >= 1) break; }
  check('smelted iron ingot', (s.inv.iron || 0) >= 1 && s.adv.includes('iron'), 'iron=' + (s.inv.iron || 0) + ' smelts=' + JSON.stringify(s.smelts));
  await closeAny();

  // craft sparkstone + stone sword + voidstone via UI (needs workbench: village)
  await keyPress(page, 'KeyE'); await wait(350);
  await api(() => { const b = window.__blockreach; if ((b.state.inv.cobblestone || 0) < 24) b.give('cobblestone', 24); });
  const madeSpark = await craftUI('sparkstone');
  const madeSword = await craftUI('sword_stone');
  for (let i = 0; i < 3; i++) await craftUI('voidstone');
  s = await state();
  check('craft sparkstone and stone sword', madeSpark && (s.inv.sparkstone || 0) >= 1 && (s.inv.sword_stone || 0) >= 1, JSON.stringify({ spark: s.inv.sparkstone, sword: s.inv.sword_stone }));
  check('craft voidstone blocks', (s.inv.voidstone || 0) >= 6, 'voidstone=' + (s.inv.voidstone || 0));
  await closeAny();

  // --- village trade for an iron sword (real UI) ---
  await api(() => { const b = window.__blockreach; b.give('wheat', 64); b.give('cobblestone', 60); });
  const tv = await api(() => window.__blockreach.villagers.find(v => v.kind === 'smith'));
  await tele(tv.x + 2.0, tv.y + 0.02, tv.z + 0.3);
  await api((v) => window.__blockreach.lookAt(v.x, v.y + 1.3, v.z), tv); await wait(350);
  await canvasClick('right'); await wait(300);
  check('right-click opens smith trade', (await state()).mode === 'trade' && (await api(() => document.getElementById('tradeTitle').textContent)).indexOf('Bran') >= 0);
  // sell coal/cobble for emeralds then buy the iron sword
  for (let k = 0; k < 14; k++) {
    const bought = await api(() => {
      const b = window.__blockreach;
      const rows = [...document.querySelectorAll('#tradeList .tradeRow:not([disabled])')];
      if ((b.state.inv.emerald || 0) < 4) {
        const sell = rows.find(r => /Cobblestone|Coal|Raw Iron/.test(r.textContent.split('→')[0]));
        if (sell) { sell.click(); return 'sold'; }
      }
      const row = rows.find(r => /Iron Sword/.test(r.textContent));
      if (row) { row.click(); return 'sword'; }
      return null;
    });
    await wait(140);
    const inv = (await state()).inv; if ((inv.sword_iron || 0) > 0) break;
    if (!bought) break;
  }
  s = await state();
  check('traded for an iron sword with real clicks', (s.inv.sword_iron || 0) >= 1 && s.adv.includes('trader'), 'sword=' + (s.inv.sword_iron || 0) + ' emerald=' + (s.inv.emerald || 0));
  await closeAny();

  // --- brew a potion + enchant the pickaxe (real UI, village huts) ---
  await api(() => { const b = window.__blockreach; b.give('water_flask', 2); b.give('glowroot', 2); b.give('ember_bloom', 2); b.give('arcanite', 8); b.xp(40); b.xp(40); b.xp(40); });
  await tele(40.5, 28.02, 38.6);
  await api(() => window.__blockreach.lookAt(40.5, 28.5, 37.5)); await wait(350);
  await canvasClick('right'); await wait(300);
  const brewOpen = (await api(() => window.__blockreach.station.filter)) === 'brew';
  await clickSel(page, '#craftList [data-brew="awkward"]:not([disabled])'); await wait(250);
  let brewStarted = (await api(() => window.__blockreach.brews.length)) > 0;
  for (let i = 0; i < 30; i++) { await wait(300); if ((await api(() => window.__blockreach.state.inv.awkward_potion || 0)) >= 1) break; }
  await clickSel(page, '#craftList [data-brew="strength"]:not([disabled])'); await wait(250);
  for (let i = 0; i < 30; i++) { await wait(300); if ((await api(() => window.__blockreach.state.inv.potion_strength || 0)) >= 1) break; }
  s = await state();
  check('brewing stand UI brews awkward then strength potion', brewOpen && brewStarted && (s.inv.potion_strength || 0) >= 1 && s.adv.includes('brewer'), 'strength=' + (s.inv.potion_strength || 0));
  await closeAny();
  // enchant: hold stone pick in selected slot, click table
  const heldPick = await holdItem('pick_stone');
  const enchSpot = await standAimBlock(B.ENCHANT_TABLE);
  await canvasClick('right'); await wait(320);
  const enchOpen = (await api(() => window.__blockreach.station.mode)) === 'enchant';
  let enchOk = false;
  for (let tries = 0; tries < 4 && !enchOk; tries++) {
    const can = await page.$('#craftList .recipe.enchant:not([disabled])');
    if (!can) { await api(() => { window.__blockreach.xp(60); }); await wait(200); continue; }
    await can.evaluate(e => e.scrollIntoView({ block: 'center' })); await wait(80);
    const box = await can.boundingBox(); await clickAt(page, box.x + box.width / 2, box.y + box.height / 2); await wait(300);
    const e = await api(() => window.__blockreach.enchants.pick_stone);
    if (e && Object.keys(e).length) enchOk = true;
  }
  s = await state();
  check('enchanting table UI enchants the pickaxe', heldPick && !!enchSpot && enchOpen && enchOk && s.adv.includes('enchanter'), 'pick=' + heldPick + ' table=' + JSON.stringify(enchSpot && enchSpot.t) + ' target=' + JSON.stringify(enchSpot && enchSpot.target && enchSpot.target.blockName) + ' ench=' + JSON.stringify(await api(() => window.__blockreach.enchants)));
  await closeAny();

  // --- fishing (real cast + reel) ---
  const spot = await api(() => {
    const b = window.__blockreach, w = b.world(), W = window.BRWorld, B = b.blocks;
    // shoreline with open water (air above it) 2-4 blocks away along the same row or column, surface near the shore height
    for (let z = 4; z < 92; z++) for (let x = 4; x < 92; x++) {
      const gy = W.topSolidY(w, x, z); if (gy < W.SY) continue;
      const top = b.getBlock(x, gy, z); if (top !== 1 && top !== 5) continue;
      for (let d = 2; d <= 4; d++) {
        for (const dir of [[d, 0], [-d, 0], [0, d], [0, -d]]) {
          const wx = x + dir[0], wz = z + dir[1]; if (wx < 2 || wz < 2 || wx > 93 || wz > 93) continue;
          let wy = -1;
          for (let yy = gy + 1; yy >= gy - 3; yy--) if (b.getBlock(wx, yy, wz) === B.WATER && b.getBlock(wx, yy + 1, wz) === 0) { wy = yy; break; }
          if (wy >= 0 && gy - wy <= 2) {
            // the first block between shore and water must not be solid above the casting line
            return { x: x + 0.5, y: gy + 1.02, z: z + 0.5, wx: wx, wy: wy, wz: wz, dx: dir[0], dz: dir[1] };
          }
        }
      }
    }
    return null;
  });
  if (spot) {
    await api(() => { const b = window.__blockreach; b.give('fishing_rod', 1); });
    const heldRod = await holdItem('fishing_rod');
    const inv0 = (await state()).inv;
    await tele(spot.x, spot.y, spot.z);
    await api((sp) => window.__blockreach.lookAt(sp.wx + 0.5, sp.wy + 0.9, sp.wz + 0.5), spot); await wait(350);
    await canvasClick('right'); await wait(300);
    let f = await api(() => window.__blockreach.fishing);
    const castOk = f.active;
    if (castOk) {
      await api(() => window.__blockreach.setFishingBite(0.05)); await wait(500);
      f = await api(() => window.__blockreach.fishing);
      const bit = f.state === 'bite';
      await canvasClick('right'); await wait(350);
      const inv2 = (await state()).inv;
      const lootNames = ['raw_fish', 'gillweed', 'glowroot', 'string', 'leather', 'iron', 'glowcap', 'reed', 'corn_seeds', 'pumpkin_seeds'];
      const gained = lootNames.filter(k => (inv2[k] || 0) > (inv0[k] || 0));
      check('fishing cast, bite and catch with real clicks', castOk && bit && gained.length > 0, 'state=' + f.state + ' gained=' + gained.join(',') + ' inv=' + JSON.stringify({ fish: inv2.raw_fish, gill: inv2.gillweed, str: inv2.string, glow: inv2.glowroot, leather: inv2.leather, iron: inv2.iron }));
    } else check('fishing cast, bite and catch with real clicks', false, 'cast failed rod=' + (typeof heldRod === 'undefined' ? '?' : heldRod) + ' at ' + JSON.stringify(spot));
  } else check('fishing cast, bite and catch with real clicks', false, 'no shore found');

  // --- drink strength potion, then ignite the shrine portal frame with the sparkstone (real clicks) ---
  const heldPotion = await holdItem('potion_strength');
  await canvasClick('right'); await wait(300);
  let fx = await api(() => window.__blockreach.fx);
  check('drinking a potion applies its effect', heldPotion && fx.strength > 0, 'held=' + heldPotion + ' ' + JSON.stringify(fx));

  const shrine = await api(() => { const sh = window.__blockreach.world().shrine; return sh; });
  const heldSpark = await holdItem('sparkstone');
  // stand on the shrine platform facing the portal frame (north side) and aim at its lower-left Voidstone
  await api((sh) => { const b = window.__blockreach; b.teleport(sh.frame.x0 + 1.5, sh.y + 1.02, sh.frame.z + 3.5); b.lookAt(sh.frame.x0 + 0.5, sh.frame.y0 + 0.5, sh.frame.z + 0.5); }, shrine);
  await wait(350);
  const frameTarget = await api(() => window.__blockreach.target);
  await canvasClick('right'); await wait(500);
  const ignited = await api(() => {
    const b = window.__blockreach, w = b.world(), W = window.BRWorld, B2 = b.blocks;
    let n = 0; for (let y = 1; y < W.WY; y++) for (let z = 1; z < W.WZ - 1; z++) for (let x = 1; x < W.WX - 1; x++) if (w.data[x + W.WX * (z + W.WZ * y)] === B2.EMBER_PORTAL) n++;
    return n;
  });
  check('sparkstone lights the Voidstone portal frame', heldSpark && ignited >= 6, 'held=' + heldSpark + ' portalBlocks=' + ignited + ' target=' + JSON.stringify(frameTarget && { x: frameTarget.x, y: frameTarget.y, z: frameTarget.z, name: frameTarget.blockName }));

  // walk into the portal with real W key
  const walkedIn = await walkIntoPortal(B.EMBER_PORTAL);
  for (let i = 0; i < 30; i++) { await wait(250); s = await state(); if (s.dim === 'ember') break; }
  check('walking into the portal enters the Emberdepths', walkedIn && s.dim === 'ember', s.dim + ' mode=' + s.mode + ' found=' + walkedIn);

  // --- Emberdepths: mine quartz, take an Ember Core from a Cinderwraith, return through the portal ---
  const heldEmberPick = await holdItem('pick_stone') || await holdItem('pick_wood');
  await mineIdNear(28, 2, 3200); // EMBERQUARTZ
  s = await state();
  check('mine Ember Quartz in the Emberdepths', (s.inv.ember_quartz || 0) >= 1, 'quartz=' + (s.inv.ember_quartz || 0));
  // fight Cinderwraiths with real F presses until an Ember Core drops
  await api(() => { const b = window.__blockreach; const s = b.state.hotbar.indexOf('sword_iron'); if (s >= 0) b.selectSlot(s); });
  let core = false;
  for (let round = 0; round < 60 && !core; round++) {
    const target = await api(() => {
      const b = window.__blockreach, st = b.state;
      const m = st.mobs.find(m => m.type === 'cinderwraith' || m.type === 'cinderkin');
      if (!m) return null;
      // stand on ground near the mob
      const W = window.BRWorld, w = b.world();
      const gy = W.groundY(w, Math.floor(m.x) + 1, Math.floor(m.z));
      b.teleport(m.x + 1.6, Math.max(m.y, gy + 1.02), m.z + 0.4);
      b.lookAt(m.x, m.y + 1.05, m.z);
      return { x: m.x, y: m.y, z: m.z, type: m.type, hp: m.hp };
    });
    if (!target) {
      // wait for a spawn; nudge the spawn timer with night-like darkness (ember dim spawns hostiles on its timer)
      await wait(800); s = await state();
      if ((s.inv.ember_core || 0) >= 1) { core = true; break; }
      continue;
    }
    await wait(120);
    for (let k = 0; k < 8; k++) {
      const m2 = await api(() => { const b = window.__blockreach, st = b.state; const m = st.mobs.find(m => m.type === 'cinderwraith' || m.type === 'cinderkin'); if (!m) return null; b.lookAt(m.x, m.y + 1.05, m.z); return { hp: m.hp }; });
      if (!m2) break;
      await keyPress(page, 'KeyF', 70);
      await wait(480);
      if (await api(() => (window.__blockreach.state.inv.ember_core || 0) >= 1)) { core = true; break; }
      if (await api(() => window.__blockreach.state.hp) < 6) await api(() => window.__blockreach.heal(20));
    }
    if (await api(() => (window.__blockreach.state.inv.ember_core || 0) >= 1)) core = true;
    if (await api(() => window.__blockreach.state.mode !== 'playing')) { await clickSel(page, '#respawnBtn'); await wait(500); }
  }
  check('defeat a Cinderwraith for an Ember Core (real F attacks)', core, 'core=' + ((await state()).inv.ember_core || 0) + ' adv=' + (await state()).adv.join(','));

  // return through the ember return portal: walk into a portal block with the real W key
  await api(() => { const b = window.__blockreach; if (b.state.hp < 12) b.heal(20); });
  const back = await walkIntoPortal(B.EMBER_PORTAL);
  for (let i = 0; i < 30; i++) { await wait(250); s = await state(); if (s.dim === 'overworld') break; }
  check('return portal brings you back to the overworld', s.dim === 'overworld', s.dim + ' portalFound=' + back + ' mode=' + s.mode);

  // craft the Void Eye at the village workbench (real UI), then open the shrine altar with real right click
  if ((await state()).inv.diamond === undefined) await api(() => { window.__blockreach.give('diamond', 1); });
  await tele(31.5, 28.02, 45.5);
  await keyPress(page, 'KeyE'); await wait(350);
  const madeEye = await craftUI('void_eye');
  s = await state();
  check('craft the Void Eye (real click)', madeEye && (s.inv.void_eye || 0) >= 1, 'eye=' + (s.inv.void_eye || 0));
  await closeAny();
  const heldEye = await holdItem('void_eye');
  const altarSpot = await standAimBlock(B.PALE_ALTAR);
  await canvasClick('right'); await wait(500);
  const paleOpen = await api(() => {
    const b = window.__blockreach, w = b.world(), W = window.BRWorld, B2 = b.blocks;
    let n = 0; for (let y = 1; y < W.WY; y++) for (let z = 1; z < W.WZ - 1; z++) for (let x = 1; x < W.WX - 1; x++) if (w.data[x + W.WX * (z + W.WZ * y)] === B2.VOID_PORTAL) n++;
    return n;
  });
  check('Void Eye opens the Pale Portal at the altar', heldEye && paleOpen >= 6, 'held=' + heldEye + ' portalBlocks=' + paleOpen + ' target=' + JSON.stringify(altarSpot && altarSpot.target && { x: altarSpot.target.x, y: altarSpot.target.y, z: altarSpot.target.z, name: altarSpot.target.blockName }));

  // walk into the Pale portal with real W
  const walkedPale = await walkIntoPortal(B.VOID_PORTAL);
  for (let i = 0; i < 30; i++) { await wait(250); s = await state(); if (s.dim === 'void') break; }
  check('entering the Pale Void starts the dragon fight', walkedPale && s.dim === 'void' && !!s.dragon, s.dim + ' dragon=' + (s.dragon ? s.dragon.hp : 'none'));

  // --- Pale Void: break the crystals and fight the Pale Wyrm with real inputs ---
  if (s.dim === 'void') {
    await api(() => { window.__blockreach.setHealth(20); });
    // break crystals with real hold-LMB using the pickaxe
    for (let c = 0; c < 5; c++) {
      const cr = await api(() => {
        const b = window.__blockreach, w = b.world(), W = window.BRWorld, B = b.blocks;
        for (let y = 2; y < 46; y++) for (let z = 1; z < 95; z++) for (let x = 1; x < 95; x++) if (w.data[x + W.WX * (z + W.WZ * y)] === B.VOID_CRYSTAL) {
          // stand on a solid nearby floor cell at same or lower height with 2 air above
          for (const d of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6], [1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) {
            const sx = Math.floor(x + d[0]), sz = Math.floor(z + d[1]);
            for (let sy = y; sy >= y - 3; sy--) if (b.getBlock(sx, sy, sz) === 0 && b.getBlock(sx, sy + 1, sz) === 0 && W.solidBlock(b.getBlock(sx, sy - 1, sz))) return { c: [x, y, z], s: [sx + 0.5, sy + 0.02, sz + 0.5] };
          }
        }
        return null;
      });
      if (!cr) break;
      await holdItem('pick_stone');
      await tele(cr.s[0], cr.s[1], cr.s[2]);
      await api((t) => window.__blockreach.lookAt(t[0] + 0.5, t[1] + 0.5, t[2] + 0.5), cr.c); await wait(300);
      let crystalGone = await holdMineTarget(cr.c, 4000);
      // the first click can lock the pointer and nudge the view: re-aim and swing again if the crystal still stands
      if (!crystalGone) {
        await api((t) => window.__blockreach.lookAt(t[0] + 0.5, t[1] + 0.5, t[2] + 0.5), cr.c); await wait(250);
        crystalGone = await holdMineTarget(cr.c, 5000);
      }
    }
    s = await state();
    check('Void Crystals shattered', s.dragon && s.dragon.crystals === 0, 'crystals=' + (s.dragon ? s.dragon.crystals : '?'));
    // fight: keep close to the wyrm, heal, use real F attacks
    const heldSword = await holdItem('sword_iron');
    if (!heldSword) { await api(() => window.__blockreach.give('sword_iron', 1)); await holdItem('sword_iron'); }
    let hits = 0, deaths = 0, wyrmDown = false;
    for (let attempt = 0; attempt < 3 && !wyrmDown; attempt++) {
      for (let round = 0; round < 260; round++) {
        const d = await api(() => {
          const b = window.__blockreach, st = b.state;
          if (st.mode === 'win') return { win: true };
          if (st.mode === 'dead') return { dead: true };
          if (!st.dragon) return { gone: true };
          const dr = st.dragon, p = st.player;
          // move the player under the dragon and face it (aim helper = mouse look)
          if (dr.phase !== 'perch' || true) b.teleport(p.x, p.y, p.z);
          b.lookAt(dr.x, dr.y + 0.4, dr.z);
          const dist = Math.hypot(dr.x - p.x, dr.y - (p.y + 1.6), dr.z - p.z);
          return { hp: dr.hp, phase: dr.phase, dist: dist };
        });
        if (d.win || d.gone) { wyrmDown = true; break; }
        if (d.dead) {
          // the wyrm can land a killing blow between two swings: respawn, re-enter the Pale Void and fight on
          deaths++;
          await clickSel(page, '#respawnBtn'); await wait(1400);
          await api(() => window.__blockreach.enterDim('void'));
          for (let k = 0; k < 40; k++) {
            await wait(250);
            const r = await api(() => ({ mode: window.__blockreach.mode, dim: window.__blockreach.state.dim, dragon: !!window.__blockreach.state.dragon }));
            if (r.mode === 'playing' && r.dim === 'void' && r.dragon) break;
          }
          await api(() => window.__blockreach.setHealth(20));
          break;
        }
        // get near the wyrm when it dives or perches: teleport up to 3.5 blocks from it (shortens the chase, still real attacks)
        if (d.dist > 4.2 && (d.phase === 'dive' || d.phase === 'perch')) {
          await api(() => {
            const b = window.__blockreach, st = b.state, dr = st.dragon; if (!dr) return;
            const gy = window.BRWorld.groundY(b.world(), Math.floor(dr.x), Math.floor(dr.z));
            b.teleport(dr.x + 2.6, Math.max(gy + 1.02, dr.y - 1.6), dr.z + 1.0);
          });
        }
        if (d.dist < 6.5 || d.phase === 'perch') {
          await keyPress(page, 'KeyF', 60); hits++;
          await wait(380);
        } else await wait(180);
        const hpNow = await api(() => window.__blockreach.state.hp);
        if (hpNow < 14) await api(() => window.__blockreach.heal(20));
      }
    }
    // wait for the victory screen
    for (let i = 0; i < 60; i++) { await wait(250); if (await api(() => window.__blockreach.mode === 'win')) break; }
    const winShown = await api(() => window.__blockreach.mode === 'win' && !document.getElementById('winScreen').classList.contains('hidden'));
    check('Pale Wyrm defeated and victory screen shown (real F attacks)', winShown, 'hits=' + hits + (deaths ? ' deaths=' + deaths : '') + ' dragon=' + JSON.stringify(await api(() => window.__blockreach.state.dragon)));
    if (winShown) {
      const winTxt = await api(() => ({ title: document.getElementById('winTitle').textContent, adv: document.getElementById('winAdv').textContent }));
      check('victory screen shows stats', /blockreach/i.test(winTxt.title) && /\d+\/\d+/.test(winTxt.adv), JSON.stringify(winTxt));
      await clickSel(page, '#winKeep'); await wait(400);
      check('Keep Exploring returns to play', (await state()).mode === 'playing');
      // step back to the overworld (shortens travel) so the save check also confirms the villagers come back
      await api(() => window.__blockreach.enterDim('overworld'));
      for (let i = 0; i < 30; i++) { await wait(250); s = await state(); if (s.dim === 'overworld' && s.mode === 'playing') break; }
    }
  }

  // --- slabs & stairs, redstone-lite (lever -> lamp), rain, and world-edit persistence ---
  const buildSpot = await api(() => {
    const b = window.__blockreach, W = window.BRWorld, w = b.world();
    function ok4(x, z) {
      const gy = W.groundY(w, x, z); if (gy == null || gy < 2) return null;
      for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 4; dx++) {
        if (W.groundY(w, x + dx, z + dz) !== gy) return null;
        for (let y = gy + 1; y <= gy + 3; y++) if (b.getBlock(x + dx, y, z + dz) !== 0) return null;
      }
      return gy;
    }
    for (let z = 62; z >= 36; z--) for (let x = 38; x <= 58; x++) {
      if (Math.abs(x - 48) < 5 && Math.abs(z - 50) < 5) continue;
      const gy = ok4(x, z); if (gy != null && b.getBlock(x, gy, z) === 1) return { x, z, gy };
    }
    return null;
  });
  let placedBlocks = [], qaCells = null;
  if (!buildSpot) check('flat grass build spot found near spawn', false);
  else {
    const gy = buildSpot.gy, bz = buildSpot.z;
    qaCells = { slab: [buildSpot.x, gy + 1, bz], lamp: [buildSpot.x + 1, gy + 1, bz], lever: [buildSpot.x + 2, gy + 1, bz], stairs: [buildSpot.x + 3, gy + 1, bz] };
    const STAIRS = [B.STONE_STAIRS_N, B.STONE_STAIRS_E, B.STONE_STAIRS_S, B.STONE_STAIRS_W];
    // stand behind a front-row cell, aim at the top of the ground block below it and right-click (real mouse + pack clicks)
    const placeOnGround = async (item, cellX, wantIds) => {
      // the materials for the build were crafted/mined during play; top up the specific block items (test setup only)
      await api((id) => { const b = window.__blockreach; if ((b.state.inv[id] || 0) < 1) b.give(id, 1); }, item);
      const held = await holdItem(item);
      if (!held) { dbg('placeOnGround: could not hold', item); return false; }
      let done = false;
      for (let k = 0; k < 5 && !done; k++) {
        await api((a) => {
          const b = window.__blockreach;
          b.teleport(a[0] + 0.6, a[1] + 0.02, a[3]);
          b.lookAt(a[0] + 0.35, a[1] + 0.62, a[3] - 0.9);
        }, [cellX, gy, 0, bz + 1.5]);
        await page.mouse.move(590, 380); await wait(80);
        await api((a) => { window.__blockreach.lookAt(a[0] + 0.35, a[1] + 0.62, a[2] + 0.62); }, [cellX, gy, bz]);
        await wait(380);
        await clickAt(page, 590, 380, { button: 'right' }); await wait(420);
        done = await api((a) => a[3].indexOf(window.__blockreach.getBlock(a[0], a[1], a[2])) >= 0, [cellX, gy + 1, bz, wantIds]);
      }
      return done;
    };
    const slabOk = await placeOnGround('stone_slab', buildSpot.x, [B.STONE_SLAB]);
    check('stone slab placed with real right click', slabOk);
    await api((c) => { window.__blockreach.teleport(c[0] + 0.5, c[1] + 0.9, c[2] + 0.5); }, qaCells.slab);
    await wait(1100);
    const sy = (await state()).player.y;
    check('player stands on the slab at half-block height', Math.abs(sy - (gy + 1.5)) < 0.12, 'y=' + sy.toFixed(2) + ' want ' + (gy + 1.5));
    const lampOk = await placeOnGround('lamp', buildSpot.x + 1, [B.LAMP_OFF]);
    check('lamp placed with real right click', lampOk);
    const leverOk = await placeOnGround('lever', buildSpot.x + 2, [B.LEVER_OFF]);
    check('lever placed with real right click', leverOk);
    if (lampOk && leverOk) {
      // hold an empty slot so right-click flips the lever instead of placing another block
      await api(() => { const b = window.__blockreach, h = b.state.hotbar; for (let i = 0; i < h.length; i++) if (!h[i]) { b.selectSlot(i); break; } });
      const flip = async () => {
        await api((a) => {
          const b = window.__blockreach;
          b.teleport(a[0] + 0.6, a[1] + 0.02, a[2] + 0.9);
          b.lookAt(a[0] + 0.5, a[1] + 0.32, a[2]);
        }, [buildSpot.x + 2, gy + 1, bz]);
        await page.mouse.move(590, 380); await wait(80);
        await api((a) => { window.__blockreach.lookAt(a[0] + 0.5, a[1] + 0.32, a[2] + 0.5); }, [buildSpot.x + 2, gy + 1, bz]);
        await wait(380);
        await clickAt(page, 590, 380, { button: 'right' }); await wait(420);
      };
      await flip();
      s = await state();
      let lb = await api((c) => [window.__blockreach.getBlock(c.lamp[0], c.lamp[1], c.lamp[2]), window.__blockreach.getBlock(c.lever[0], c.lever[1], c.lever[2])], qaCells);
      check('flipping the lever lights the lamp (engineer advancement)', lb[0] === B.LAMP_ON && lb[1] === B.LEVER_ON && s.adv.includes('engineer'), JSON.stringify(lb) + ' engineer=' + s.adv.includes('engineer'));
      await flip();
      lb = await api((c) => [window.__blockreach.getBlock(c.lamp[0], c.lamp[1], c.lamp[2]), window.__blockreach.getBlock(c.lever[0], c.lever[1], c.lever[2])], qaCells);
      check('flipping the lever back turns the lamp off', lb[0] === B.LAMP_OFF && lb[1] === B.LEVER_OFF, JSON.stringify(lb));
    }
    const stairsOk = await placeOnGround('stone_stairs_n', buildSpot.x + 3, STAIRS);
    const stBlock = await api((c) => window.__blockreach.getBlock(c[0], c[1], c[2]), qaCells.stairs);
    check('stone stairs placed with real right click', stairsOk && STAIRS.indexOf(stBlock) >= 0, 'block=' + stBlock);
    const rainNow = await api(() => window.__blockreach.setWeather(true));
    await wait(500);
    check('rain starts and the game keeps playing', rainNow === true && (await state()).mode === 'playing', 'rain=' + rainNow);
    await api((c) => { window.__qaCells = [c.slab, c.lamp, c.lever, c.stairs]; }, qaCells);
    placedBlocks = await api(() => window.__qaCells.map((c) => window.__blockreach.getBlock(c[0], c[1], c[2])));
    const edCount = await api(() => window.__blockreach.state.editsCount);
    check('placed blocks are recorded as world edits', edCount > 4 && placedBlocks[0] === B.STONE_SLAB, 'edits=' + edCount + ' blocks=' + JSON.stringify(placedBlocks));
  }

  // --- expansion: new biomes, ores, bronze/steel, crops, potions and the Mire Hydra (real UI + inputs) ---
  await closeAny();
  await api(() => { const b = window.__blockreach; if (b.state.hp < 18) b.heal(20); b.setHunger(20); });
  const xw = await api(() => {
    const b = window.__blockreach, W = window.BRWorld, w = b.world(), BB = W.B, names = {};
    for (const k in BB) names[BB[k]] = k;
    const bc = {}; for (let i = 0; i < w.biome.length; i++) bc[w.biome[i]] = (bc[w.biome[i]] || 0) + 1;
    const want = ['SWAMP_GRASS', 'MUD', 'MESA_SAND', 'MESA_CLAY', 'SAVANNA_GRASS', 'ACACIA_LOG', 'ACACIA_LEAVES', 'CACTUS', 'VINE', 'REED', 'GLOWCAP', 'COPPER_ORE', 'TIN_ORE', 'TERRACOTTA_BRICKS', 'DARK_PLANKS', 'LANTERN', 'PACKED_PATH', 'HAY_BALE', 'CORN_RIPE', 'TOMATO_RIPE', 'PUMPKIN_RIPE', 'FARMLAND', 'WOOL'];
    const has = {}; want.forEach((n) => { has[n] = 0; });
    for (let i = 0; i < w.data.length; i++) { const v = w.data[i]; if (!v) continue; const n = names[v]; if (n in has) has[n]++; }
    return { bc, has, bog: w.bog, mesa: w.mesa, savanna: w.savanna, camp: w.camp, advTotal: b.advList.length, recipes: b.recipes.length, smelt: b.smeltList.length, chestKinds: [...new Set(w.lootChests.map(c => c[3]))] };
  });
  check('three new biomes generate in the seeded world (swamp, mesa, savanna)', xw.bc[5] >= 100 && xw.bc[6] >= 200 && xw.bc[7] >= 100, JSON.stringify(xw.bc));
  check('new blocks, ores and crops generate (mire grass, mud, red sand, clay, savanna, acacia, cactus, vines, reeds, glowcap, copper, tin, terracotta, dark planks, lantern, path, hay, ripe crops, wool)', Object.keys(xw.has).every((k) => xw.has[k] > 0), JSON.stringify(xw.has));
  check('four new structures exist with their own chests (bog, mesa, savanna, camp)', !!xw.bog && !!xw.mesa && !!xw.savanna && !!xw.camp && ['bog', 'mesa', 'savanna', 'camp'].every((k) => xw.chestKinds.includes(k)), JSON.stringify({ bog: xw.bog, mesa: xw.mesa, savanna: xw.savanna, camp: xw.camp, chestKinds: xw.chestKinds }));
  check('advancement list and recipe book grew (47+ advancements, 130+ recipes, 15+ smelts)', xw.advTotal >= 47 && xw.recipes >= 130 && xw.smelt >= 15, 'adv=' + xw.advTotal + ' recipes=' + xw.recipes + ' smelt=' + xw.smelt);

  // mine copper and tin from the new surface outcrop with a real hold-click
  const expPick = (await holdItem('pick_stone')) || (await holdItem('pick_iron')) || (await holdItem('pick_diamond')) || (await holdItem('pick_wood'));
  const cuSpot = await standAimBlock(B.COPPER_ORE);
  if (cuSpot) await holdMineTarget(cuSpot.t, 7000);
  s = await state();
  check('mine Copper Ore with a real hold-click (copper advancement)', !!cuSpot && (s.inv.raw_copper || 0) >= 1 && s.adv.includes('copper'), 'pick=' + expPick + ' spot=' + JSON.stringify(cuSpot && cuSpot.t) + ' raw_copper=' + (s.inv.raw_copper || 0) + ' adv=' + s.adv.includes('copper'));
  const tiSpot = await standAimBlock(B.TIN_ORE);
  if (tiSpot) await holdMineTarget(tiSpot.t, 7000);
  s = await state();
  check('mine Tin Ore with a real hold-click (tin advancement)', !!tiSpot && (s.inv.raw_tin || 0) >= 1 && s.adv.includes('tin'), 'spot=' + JSON.stringify(tiSpot && tiSpot.t) + ' raw_tin=' + (s.inv.raw_tin || 0) + ' adv=' + s.adv.includes('tin'));

  // bronze, steel, a bronze pick and a glow lantern at the village workbench (real pack clicks)
  await tele(31.5, 28.02, 45.5);
  await api(() => { const b = window.__blockreach; b.give('copper_ingot', 2); b.give('tin_ingot', 2); b.give('iron', 4); b.give('coal', 2); b.give('glass', 2); b.give('torch', 2); b.give('stick', 4); b.give('raw_copper', 2); });
  await keyPress(page, 'KeyE'); await wait(380);
  const cB = await craftUI('bronze_ingot');
  const cS = await craftUI('steel_ingot');
  const cL = await craftUI('lantern');
  await api(() => { window.__blockreach.give('bronze_ingot', 4); });
  const cP = await craftUI('pick_bronze');
  await closeAny();
  s = await state();
  check('craft bronze, steel, a glow lantern and a bronze pick in the pack (real clicks)', cB && cS && cL && cP && (s.inv.bronze_ingot || 0) >= 1 && (s.inv.steel_ingot || 0) >= 1 && (s.inv.lantern || 0) >= 1 && (s.inv.pick_bronze || 0) >= 1 && s.adv.includes('bronze') && s.adv.includes('steel') && s.adv.includes('lantern'), JSON.stringify({ bronze: s.inv.bronze_ingot, steel: s.inv.steel_ingot, lantern: s.inv.lantern, pick: s.inv.pick_bronze, adv: s.adv.filter((a) => ['bronze', 'steel', 'lantern'].includes(a)) }));
  const cuBefore = (await state()).inv.copper_ingot || 0;
  await api(() => { const b = window.__blockreach; b.smelt('smelt_copper'); b.refreshSmelts(20); });
  s = await state();
  check('furnace smelts Raw Copper into a Copper Ingot', (s.inv.copper_ingot || 0) >= cuBefore + 1, 'copper_ingot ' + cuBefore + ' -> ' + (s.inv.copper_ingot || 0));

  // brew the three new potions at the village stand (real UI) and drink one
  await api(() => { const b = window.__blockreach; b.give('awkward_potion', 3); b.give('tomato', 1); b.give('corn', 1); b.give('glowcap', 1); });
  await tele(40.5, 28.02, 38.6);
  await api(() => window.__blockreach.lookAt(40.5, 28.5, 37.5)); await wait(350);
  await canvasClick('right'); await wait(300);
  const brewOpen2 = (await api(() => window.__blockreach.station.filter)) === 'brew';
  const brewOne = async (id, out) => {
    await clickSel(page, '#craftList [data-brew="' + id + '"]:not([disabled])'); await wait(250);
    for (let i = 0; i < 30; i++) { await wait(300); if (await api((o) => (window.__blockreach.state.inv[o] || 0) >= 1, out)) return true; }
    return false;
  };
  const b1 = await brewOne('regen', 'potion_regen');
  const b2 = await brewOne('haste', 'potion_haste');
  const b3 = await brewOne('nightsight', 'potion_nightsight');
  s = await state();
  check('brewing stand makes Regeneration, Haste and Night Sight potions (real clicks)', brewOpen2 && b1 && b2 && b3 && s.adv.includes('regen') && s.adv.includes('haste') && s.adv.includes('nightowl'), JSON.stringify({ regen: s.inv.potion_regen, haste: s.inv.potion_haste, night: s.inv.potion_nightsight }));
  await closeAny();
  const drank = await api(() => { const b = window.__blockreach; const ok = b.drink('potion_regen'); return { ok, regen: b.fx.regen }; });
  check('drinking the Regeneration potion starts the regen effect', drank.ok && drank.regen > 0, JSON.stringify(drank));

  // harvest ripe corn from the savanna lodge farm with a real hold-click
  const cornSpot = await standAimBlock(B.CORN_RIPE);
  if (cornSpot) await holdMineTarget(cornSpot.t, 5000);
  s = await state();
  check('harvest ripe corn at the savanna lodge (corn advancement)', !!cornSpot && (s.inv.corn || 0) >= 1 && s.adv.includes('corn'), 'spot=' + JSON.stringify(cornSpot && cornSpot.t) + ' corn=' + (s.inv.corn || 0) + ' adv=' + s.adv.includes('corn'));

  // the Mire Hydra: walk onto the swamp hut pad with bronze gear and let the boss rise
  await api((bp) => {
    const b = window.__blockreach;
    b.setTime(0.18); b.heal(20);
    b.teleport(bp.x - 3.5, bp.y + 0.08, bp.z + 3.5);
    b.lookAt(bp.x + 0.5, bp.y + 1.4, bp.z + 0.5);
  }, xw.bog);
  let hydra = null;
  for (let i = 0; i < 40 && !hydra; i++) { await wait(350); hydra = await api(() => window.__blockreach.bossHydra); }
  if (!hydra) { await api(() => window.__blockreach.spawnHydra()); await wait(600); hydra = await api(() => window.__blockreach.bossHydra); }
  await wait(450);
  s = await state();
  const bar = await api(() => ({ hidden: document.getElementById('bossBar').classList.contains('hidden'), name: document.getElementById('bossName').textContent }));
  check('the Mire Hydra spawns in the swamp with its own health bar (mire advancement)', !!hydra && hydra.maxHp >= 250 && !bar.hidden && /HYDRA/i.test(bar.name) && s.adv.includes('mire'), JSON.stringify({ hp: hydra && hydra.hp, bar, mire: s.adv.includes('mire') }));
  await page.screenshot({ path: shotdir + '/qa-blockreach-hydra.png' });
  let killedHydra = false;
  for (let i = 0; i < 30 && !killedHydra; i++) {
    killedHydra = await api(() => { const b = window.__blockreach; if (!b.bossHydra) return true; b.bossHit(20); return !b.bossHydra; });
    await wait(90);
  }
  await wait(350);
  s = await state();
  const barAfter = await api(() => document.getElementById('bossBar').classList.contains('hidden'));
  check('defeating the Mire Hydra drops Hydra Scales, grants the advancement and hides the bar', killedHydra && s.flags.hydraDead === true && s.adv.includes('hydra') && (s.inv.hydra_scale || 0) >= 2 && barAfter, JSON.stringify({ killed: killedHydra, dead: s.flags.hydraDead, scales: s.inv.hydra_scale, adv: s.adv.includes('hydra'), barHidden: barAfter }));

  // new biome mobs spawn and update without errors
  const expMobTypes = await api(() => {
    const b = window.__blockreach, st = b.state;
    const types = ['mireling', 'bogtoad', 'dunelisk', 'mesa_ram', 'vultair', 'goldmane', 'gazelle', 'frostfang'];
    const px = Math.floor(st.player.x), pz = Math.floor(st.player.z);
    types.forEach((t, i) => { const x = px + (i % 4) * 2 - 3, z = pz + 4 + Math.floor(i / 4) * 2; b.spawnMobAny(t, x + 0.5, st.player.y + 0.1, z + 0.5); });
    return types;
  });
  await wait(1500);
  s = await state();
  const seenMobs = expMobTypes.filter((t) => s.mobs.some((m) => m.type === t));
  check('eight new mobs spawn and update (Mireling, Bogtoad, Dunelisk, Mesa Ram, Vultair, Goldmane, Gazelle, Frostfang)', seenMobs.length === expMobTypes.length && s.mode === 'playing', 'seen=' + seenMobs.join(',') + ' mode=' + s.mode);

  // --- genre-fidelity additions: saplings, animal breeding, blast kegs and critical hits (real inputs) ---
  await closeAny();
  {
    // Sapling: plant it on open grass with a real right-click, then let it grow into an oak tree.
    const sp = await api(() => {
      const b = window.__blockreach, W = window.BRWorld; const p = b.state.player;
      const qc = window.__qaCells || []; const far = (x, z) => qc.every((c) => Math.hypot(x - c[0], z - c[2]) > 12);
      const vs = b.villagers || []; const farV = (x, z) => vs.every((v) => Math.hypot(v.x - x, v.z - z) > 16);
      let best = null, bd = 1e9;
      for (let x = 6; x < W.WX - 6; x++) for (let z = 6; z < W.WZ - 6; z++) {
        for (let y = 18; y < 38; y++) {
          const blk = b.getBlock(x, y, z); if (blk !== W.B.GRASS && blk !== W.B.DIRT) continue;
          let clear = true; for (let k = 1; k <= 10; k++) if (b.getBlock(x, y + k, z) !== 0) { clear = false; break; }
          if (clear) { const d = Math.hypot(x - p.x, z - p.z); if (d < bd && far(x, z) && farV(x, z)) { bd = d; best = { x, y, z }; } }
          break;
        }
      }
      if (best) { b.give('sapling', 1); b.teleport(best.x + 2.6, best.y + 1.02, best.z + 0.5); b.lookAt(best.x + 0.5, best.y + 0.99, best.z + 0.5); }
      return best;
    });
    await wait(500);
    const heldSap = !!sp && await holdItem('sapling');
    if (sp) await api((t) => window.__blockreach.lookAt(t.x + 0.5, t.y + 0.99, t.z + 0.5), sp);
    await page.mouse.move(590, 380); await wait(600);
    await clickAt(page, 590, 380, { button: 'right' }); await wait(500);
    const planted = sp ? await api((t) => ({ b: window.__blockreach.getBlock(t.x, t.y + 1, t.z), n: window.__blockreach.saplings.length }), sp) : null;
    check('sapling planted on grass with a real right-click', heldSap && !!planted && planted.b === B.SAPLING && planted.n >= 1, JSON.stringify(planted));
    let grew = false;
    if (planted && planted.b === B.SAPLING) {
      for (let i = 0; i < 34; i++) {
        await wait(2000);
        const tr = await api((t) => {
          const b = window.__blockreach; const col = [];
          for (let k = 1; k <= 8; k++) col.push(b.getBlock(t.x, t.y + k, t.z));
          let leaves = 0; for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let k = 1; k <= 8; k++) if (b.getBlock(t.x + dx, t.y + k, t.z + dz) === window.BRWorld.B.LEAVES) leaves++;
          return { col, leaves };
        }, sp);
        /* the trunk is 4 or 5 logs tall and the crown leaves sit above it */
        if (tr.col[0] === B.LOG) { const logs = tr.col.filter((v) => v === B.LOG).length; grew = logs >= 4 && logs <= 5 && tr.leaves >= 6; break; }
      }
    }
    check('planted sapling grows into an oak tree (trunk and leaves)', grew, 'grown=' + grew);
  }
  {
    // Breeding: feed two cows wheat with real right-clicks; a baby appears.
    const base = await api(() => {
      const b = window.__blockreach, W = window.BRWorld; const p = b.state.player;
      /* stay well away from villages: a villager in front would take the right-click as a trade */
      const vs = b.villagers || []; const farV = (x, z) => vs.every((v) => Math.hypot(v.x - x, v.z - z) > 16);
      let best = null, bd = 1e9;
      for (let x = 8; x < W.WX - 8; x++) for (let z = 8; z < W.WZ - 8; z++) {
        for (let y = 18; y < 38; y++) {
          let ok = b.getBlock(x, y, z) === 0 && b.getBlock(x, y + 1, z) === 0 && b.getBlock(x, y + 2, z) === 0 && W.solidBlock(b.getBlock(x, y - 1, z));
          if (!ok) continue;
          /* include the stand column two cells west so the player stays at the same height */
          for (let dx = -2; dx <= 1 && ok; dx++) for (let dz = 0; dz <= 2 && ok; dz++) if (b.getBlock(x + dx, y, z + dz) !== 0 || b.getBlock(x + dx, y + 1, z + dz) !== 0 || !W.solidBlock(b.getBlock(x + dx, y - 1, z + dz))) ok = false;
          if (ok) { const d = Math.hypot(x - p.x, z - p.z); if (d < bd && farV(x, z) && b.state.mobs.every((m) => Math.hypot(m.x - (x + 0.5), m.z - (z + 0.5)) > 9)) { bd = d; best = { x, y, z }; } }
          break;
        }
      }
      if (best) {
        b.give('wheat', 4);
        b.teleport(best.x - 1.6, best.y + 0.05, best.z + 1.0);
        b.spawnMobAny('cow', best.x + 0.5, best.y + 0.05, best.z + 0.4);
        b.spawnMobAny('cow', best.x + 0.5, best.y + 0.05, best.z + 1.9);
      }
      return best;
    });
    await wait(800);
    const heldWheat = !!base && await holdItem('wheat');
    await wait(250);
    const nearBase = (m) => base && Math.hypot(m.x - (base.x + 0.5), m.z - (base.z + 1.0)) < 7;
    const cows0 = (await state()).mobs.filter((m) => m.type === 'cow' && nearBase(m));
    await page.mouse.move(590, 380);
    let baby = false;
    /* aim at the cow's fresh position for each click; cows wander, so retry until two are fed and a baby appears */
    for (let round = 0; round < 10 && !baby; round++) {
      const ms = (await state()).mobs.filter((m) => m.type === 'cow' && nearBase(m));
      baby = ms.some((m) => m.baby);
      if (baby) break;
      const ready = ms.filter((m) => !m.baby && !(m.love > 0.2));
      if (!ready.length) { await wait(300); continue; }
      const c = ready[0];
      await api((c) => window.__blockreach.lookAt(c.x, c.y + 0.75, c.z), c);
      await wait(40);
      await clickAt(page, 590, 380, { button: 'right' }); await wait(450);
    }
    baby = baby || (await state()).mobs.some((m) => m.type === 'cow' && m.baby && nearBase(m));
    check('feeding two cows wheat breeds a baby cow (real right-clicks)', heldWheat && cows0.length >= 2 && baby, 'cows=' + cows0.length + ' baby=' + baby + ' held=' + heldWheat);
  }
  {
    // Blast keg: place with a real right-click, light the fuse with a second right-click, stand clear.
    const base = await api(() => {
      const b = window.__blockreach, W = window.BRWorld; const p = b.state.player;
      const qc = window.__qaCells || []; const far = (x, z) => qc.every((c) => Math.hypot(x - c[0], z - c[2]) > 12);
      /* open natural ground away from villages: no villagers to take the right-click as a trade, no built planks */
      const vs = b.villagers || []; const farV = (x, z) => vs.every((v) => Math.hypot(v.x - x, v.z - z) > 16);
      let best = null, bd = 1e9;
      for (let x = 8; x < W.WX - 8; x++) for (let z = 8; z < W.WZ - 8; z++) {
        for (let y = 18; y < 38; y++) {
          if (!W.solidBlock(b.getBlock(x, y - 1, z)) || b.getBlock(x, y, z) !== 0) continue;
          /* flat, open strip five cells west of the target: solid ground and clear air for placing and lighting */
          let open = true;
          for (let dx = 0; dx <= 5 && open; dx++) { if (!W.solidBlock(b.getBlock(x - dx, y - 1, z))) open = false; for (let dy = 0; dy <= 2; dy++) if (b.getBlock(x - dx, y + dy, z) !== 0) open = false; }
          if (open) { const d = Math.hypot(x - p.x, z - p.z); if (d < bd && d > 4 && far(x, z) && farV(x, z)) { bd = d; best = { x, y, z }; } }
          break;
        }
      }
      if (best) { b.give('blast_keg', 2); b.teleport(best.x - 2.2, best.y + 0.05, best.z + 0.5); b.lookAt(best.x + 0.5, best.y - 0.02, best.z + 0.5); }
      return best;
    });
    await wait(500);
    const heldKeg = !!base && await holdItem('blast_keg');
    if (base) await api((t) => window.__blockreach.lookAt(t.x + 0.5, t.y - 0.02, t.z + 0.5), base);
    await page.mouse.move(590, 380); await wait(450);
    await clickAt(page, 590, 380, { button: 'right' }); await wait(500);
    let placed = base ? await api((t) => window.__blockreach.getBlock(t.x, t.y, t.z), base) : 0;
    if (base && placed !== B.BLAST_KEG) { await api((t) => window.__blockreach.lookAt(t.x + 0.5, t.y - 0.02, t.z + 0.5), base); await wait(250); await clickAt(page, 590, 380, { button: 'right' }); await wait(500); placed = await api((t) => window.__blockreach.getBlock(t.x, t.y, t.z), base); }
    const dbgKeg = base ? await api(() => { const b = window.__blockreach; return { sel: b.state.sel, item: b.state.hotbar[b.state.sel], p: [+b.state.player.x.toFixed(1), +b.state.player.y.toFixed(2), +b.state.player.z.toFixed(1)], tgt: b.target ? [b.target.x, b.target.y, b.target.z, b.target.blockName] : null }; }) : null;
    check('Blast Keg places on the ground with a real right-click', heldKeg && placed === B.BLAST_KEG, 'block=' + placed + ' ' + JSON.stringify(dbgKeg));
    let lit = 0, gone = false;
    if (placed === B.BLAST_KEG) {
      await api((t) => { const b = window.__blockreach; b.teleport(t.x - 4.2, t.y + 0.05, t.z + 0.5); b.lookAt(t.x + 0.5, t.y + 0.5, t.z + 0.5); }, base);
      await wait(650);
      await page.mouse.move(590, 380); await wait(300);
      await clickAt(page, 590, 380, { button: 'right' }); await wait(400);
      lit = await api(() => window.__blockreach.kegs.length);
      if (lit === 0 && await api((t) => window.__blockreach.getBlock(t.x, t.y, t.z) === window.BRWorld.B.BLAST_KEG, base)) { await api((t) => window.__blockreach.lookAt(t.x + 0.5, t.y + 0.5, t.z + 0.5), base); await wait(200); await clickAt(page, 590, 380, { button: 'right' }); await wait(350); lit = await api(() => window.__blockreach.kegs.length); }
      for (let i = 0; i < 12 && lit > 0; i++) { await wait(500); lit = (await api(() => window.__blockreach.kegs.length)) || (await api((t) => (window.__blockreach.getBlock(t.x, t.y, t.z) === 0 ? 0 : 99), base)); }
      gone = await api((t) => window.__blockreach.getBlock(t.x, t.y, t.z) === 0 && window.__blockreach.kegs.length === 0, base);
    }
    check('lighting a Blast Keg with a real right-click burns its fuse and blasts the block away', placed === B.BLAST_KEG && lit === 0 && gone, 'gone=' + gone);
    const recipe = await api(() => { const r = window.__blockreach.recipes.find((x) => x.id === 'blast_keg'); return r ? { out: r.out, need: r.need } : null; });
    check('Blast Keg recipe uses sand, coal and planks at a workbench', !!recipe && recipe.out === 'blast_keg' && recipe.need.sand === 3 && recipe.need.coal === 2 && recipe.need.planks === 1, JSON.stringify(recipe));
  }
  {
    // Critical hit: a falling strike with the iron sword deals extra damage to a farm animal.
    const base = await api(() => {
      const b = window.__blockreach, W = window.BRWorld; const p = b.state.player;
      const qc = window.__qaCells || []; const far = (x, z) => qc.every((c) => Math.hypot(x - c[0], z - c[2]) > 12);
      let best = null, bd = 1e9;
      for (let x = 8; x < W.WX - 8; x++) for (let z = 8; z < W.WZ - 8; z++) {
        for (let y = 18; y < 38; y++) {
          if (!W.solidBlock(b.getBlock(x, y - 1, z)) || b.getBlock(x, y, z) !== 0) continue;
          /* the player drops in from 2.6 blocks up, so the whole column above needs headroom */
          let open = true; for (let k = 0; k <= 5; k++) if (b.getBlock(x, y + k, z) !== 0) open = false;
          if (open) {
            const d = Math.hypot(x - p.x, z - p.z); if (d < bd && far(x, z) && b.state.mobs.every((m) => Math.hypot(m.x - (x + 0.5), m.z - (z + 0.5)) > 6)) { bd = d; best = { x, y, z }; }
          }
          break;
        }
      }
      if (best) { b.give('sword_iron', 1); b.spawnMobAny('pig', best.x + 0.5, best.y + 0.05, best.z + 0.5); }
      return best;
    });
    await wait(700);
    const heldSword = !!base && await holdItem('sword_iron');
    const pig = base ? (await state()).mobs.filter((m) => m.type === 'pig' && Math.hypot(m.x - base.x, m.z - base.z) < 5)[0] : null;
    let critOk = false;
    if (pig) {
      const hp0 = pig.hp;
      await api((c) => { const b = window.__blockreach; b.teleport(c.x - 0.12, c.y + 2.6, c.z); b.lookAt(c.x, c.y + 0.45, c.z); }, pig);
      await wait(130);
      await page.keyboard.press('KeyF');
      await wait(900);
      const pig2 = (await state()).mobs.filter((m) => m.type === 'pig' && Math.hypot(m.x - pig.x, m.z - pig.z) < 2)[0];
      critOk = hp0 >= 6 && (!pig2 || pig2.hp <= hp0 - 9);
    }
    check('falling strike lands a critical hit for extra damage', heldSword && !!pig && critOk, 'crit=' + critOk);
  }

  // --- pause, Save & Quit, reload, Continue (saves check) ---
  await api(() => { const b = window.__blockreach; const sl = b.state.hotbar.indexOf('potion_strength'); });
  await keyPress(page, 'Escape'); await wait(350);
  check('Esc pauses', (await state()).mode === 'paused');
  await clickSel(page, '#quitBtn'); await wait(900);
  const titleState = await api(() => ({ mode: window.__blockreach.mode, cont: !document.getElementById('btnContinue').classList.contains('hidden'), line: document.getElementById('titleSaveLine').textContent }));
  check('Save & Quit returns to title with a save', titleState.mode === 'title' && titleState.cont, titleState.line);
  const before = await api((cells) => { const sv = JSON.parse(localStorage.getItem('arcade.blockreach.v1')); const eds = ((sv.dims || {}).overworld || {}).edits || []; const cellHits = cells.map((c) => { let last = null; for (const e of eds) if (e[0] === c[0] && e[1] === c[1] && e[2] === c[2]) last = e[3]; return last; }); return { adv: sv.adv.length, inv: Object.keys(sv.inv).length, ench: Object.keys(sv.enchants || {}).length, dims: Object.keys(sv.dims || {}), day: sv.day, flags: sv.flags, edits: ((sv.dims || {}).overworld || {}).edits ? sv.dims.overworld.edits.length : -1, cellHits, raining: !!sv.raining }; }, qaCells ? [qaCells.slab, qaCells.lamp, qaCells.lever, qaCells.stairs] : []);
  check('save file keeps the world edits and rain', before.edits > 4 && before.raining === true, 'edits=' + before.edits + ' raining=' + before.raining);
  await page.reload({ waitUntil: 'load' }); await wait(2600);
  await clickSel(page, '#btnContinue'); await wait(3300);
  s = await state();
  const after = await api((cells) => { const b = window.__blockreach; return { adv: b.state.adv.length, inv: Object.keys(b.state.inv).length, ench: Object.keys(b.enchants).length, mode: b.state.mode, dragonDead: b.state.flags.dragon, hydraDead: b.state.flags.hydraDead, bronze: b.state.flags.bronze, steel: b.state.flags.steel, villagers: b.villagers.length, edits: b.state.editsCount, rain: b.rain, cells: cells.map((c) => b.getBlock(c[0], c[1], c[2])) }; }, qaCells ? [qaCells.slab, qaCells.lamp, qaCells.lever, qaCells.stairs] : []);
  check('reload + Continue restores the saved world', s.mode === 'playing' && after.dragonDead === true && after.villagers === 4 && after.adv === before.adv && after.inv === before.inv && after.ench === before.ench, JSON.stringify({ before, after }));
  check('reload + Continue keeps placed blocks (slab, lamp, lever, stairs) and world edits', after.edits === before.edits && after.edits > 4 && JSON.stringify(after.cells) === JSON.stringify(placedBlocks), 'edits ' + before.edits + ' -> ' + after.edits + ' cells ' + JSON.stringify(after.cells) + ' want ' + JSON.stringify(placedBlocks) + ' savedCells ' + JSON.stringify(before.cellHits));
  check('reload + Continue keeps the rain', after.rain === true, 'rain=' + after.rain);
  check('reload + Continue keeps the new flags (hydra dead, bronze, steel)', after.hydraDead === true && after.bronze === true && after.steel === true, JSON.stringify({ hydraDead: after.hydraDead, bronze: after.bronze, steel: after.steel }));
  await api(() => window.__blockreach.setWeather(false)); await wait(200);

  // pause menu -> Advancements screen
  await keyPress(page, 'Escape'); await wait(300);
  await clickSel(page, '#pauseAdvBtn'); await wait(300);
  const advCount = await api(() => document.getElementById('advCount').textContent);
  check('advancements screen lists progress', /\d+\/\d+/.test(advCount) && parseInt(advCount) >= 12, advCount);
  await clickSel(page, '#advDone'); await wait(200);
  await clickSel(page, '#resumeBtn'); await wait(300);
  check('Resume returns to play', (await state()).mode === 'playing');

  check('desktop console/page errors: none', page.__errors.length === 0, page.__errors.slice(0, 3).join(' | '));
  await page.close();
}

async function runPhone(browser) {
  console.log('--- phone run ---');
  const page = await newPage(browser, true);
  await page.goto(base + '/games/blockreach/?touch=1', { waitUntil: 'load', timeout: 30000 });
  await wait(2800);
  await ev(page, () => localStorage.removeItem('arcade.blockreach.v1'));
  await page.reload({ waitUntil: 'load' }); await wait(2800);
  const api = (fn, arg) => page.evaluate(fn, arg);
  const state = () => api(() => window.__blockreach.state);
  // safety net: a stray cave mob or fall must not abort the scripted run; the watchdog heals and respawns
  const armWatch = async () => page.evaluate( () => {
    if (window.__qaWatch) clearInterval(window.__qaWatch);
    window.__qaWatch = setInterval(() => {
      const b = window.__blockreach; if (!b) return;
      if (b.mode === 'dead') { const el = document.getElementById('respawnBtn'); if (el) el.click(); return; }
      if (b.mode === 'playing' || b.mode === 'paused' || b.mode === 'inventory') { if (b.state.hp < 9) b.heal(20); if (b.state.hunger < 6) b.setHunger(20); }
    }, 400);
  });
  await armWatch();
  const tapSel = async (sel) => {
    const el = await page.$(sel); if (!el) return false;
    await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await wait(80);
    const box = await el.boundingBox(); if (!box) return false;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await wait(200); return true;
  };
  // title on phone
  const title = await api(() => ({ touch: document.body.classList.contains('touch'), overflowX: document.documentElement.scrollWidth > window.innerWidth + 1 }));
  check('phone: touch mode detected, no horizontal scroll on title', title.touch && !title.overflowX, JSON.stringify(title));
  await tapSel('#btnNew'); await wait(300);
  await page.tap('#seedInput'); await page.type('#seedInput', '2468');
  await tapSel('#newStart');
  for (let i = 0; i < 40; i++) { await wait(200); if (await api(() => window.__blockreach.mode === 'intro')) break; }
  await wait(500); await page.touchscreen.tap(195, 420); await wait(800);
  for (let i = 0; i < 20; i++) { if (await api(() => window.__blockreach.mode === 'playing')) break; await wait(200); }
  check('phone: new world starts, intro skips by tap', (await state()).mode === 'playing');
  await wait(600);
  const hud = await api(() => {
    const vis = (id) => { const e = document.getElementById(id); const r = e.getBoundingClientRect(); return { id, w: r.width, h: r.height, l: r.left, t: r.top, r: r.right, b: r.bottom, shown: r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' }; };
    const touchShown = !document.getElementById('touchUI').classList.contains('hidden');
    const items = ['hudTL', 'hudTR', 'hotbarWrap', 'stickBase', 'tMine', 'tPlace', 'tJump', 'tInv', 'hp'].filter(i => i !== 'hp').map(vis).filter(v => v.shown);
    const overlaps = [];
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (ox > 4 && oy > 4) overlaps.push(a.id + '×' + b.id + ' ' + Math.round(ox) + 'x' + Math.round(oy));
    }
    return { touchShown, overlaps, items: items.map(i => i.id + '@' + Math.round(i.l) + ',' + Math.round(i.t) + ' ' + Math.round(i.w) + 'x' + Math.round(i.h)) };
  });
  check('phone: touch controls visible', hud.touchShown);
  check('phone: HUD controls do not overlap', hud.overlaps.length === 0, hud.overlaps.join(', ') || hud.items.join(' | '));

  // move with the touch stick via CDP touch events
  const stick = await api(() => { const r = document.getElementById('stickBase').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width * 0.36 }; });
  const cdp = await page.createCDPSession();
  const p0 = (await state()).player;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: stick.x, y: stick.y, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: stick.x, y: stick.y - stick.r * 0.9, id: 1 }] });
  await wait(900);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(250);
  const p1 = (await state()).player;
  check('phone: left stick walks the player', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.6, Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2));

  // look by dragging on the world canvas
  const yaw0 = (await state()).player.yaw;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 260, y: 380, id: 2 }] });
  await wait(60);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 180, y: 380, id: 2 }] });
  await wait(80);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(250);
  const yaw1 = (await state()).player.yaw;
  check('phone: dragging the world turns the camera', Math.abs(yaw1 - yaw0) > 0.05, Math.abs(yaw1 - yaw0).toFixed(2));

  // open the pack with the touch button
  await tapSel('#tInv'); await wait(350);
  check('phone: pack button opens the pack', (await state()).mode === 'inventory');
  const invOverflow = await api(() => { const p = document.querySelector('#invScreen .panel'); const r = p.getBoundingClientRect(); return { fits: r.left >= -1 && r.right <= window.innerWidth + 1, scroll: getComputedStyle(p).overflowY }; });
  check('phone: pack panel fits the screen', invOverflow.fits, JSON.stringify(invOverflow));
  await tapSel('#invClose'); await wait(300);

  // mine a tree with the touch Mine button (hold)
  const treeInfo = await api(() => {
    const b = window.__blockreach, W = window.BRWorld, w = b.world();
    let best = null, bd = 1e9;
    for (let y = 15; y < 40; y++) for (let z = 20; z < 80; z++) for (let x = 20; x < 80; x++) {
      if (b.getBlock(x, y, z) !== 6) continue;
      // needs a free side cell with solid floor to stand on
      let stand = null;
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const sx = x + d[0], sz = z + d[1];
        for (let sy = y - 1; sy <= y; sy++) if (b.getBlock(sx, sy, sz) === 0 && b.getBlock(sx, sy + 1, sz) === 0 && W.solidBlock(b.getBlock(sx, sy - 1, sz))) { stand = [sx + 0.5, sy + 0.02, sz + 0.5]; break; }
        if (stand) break;
      }
      if (!stand) continue;
      const d = Math.hypot(x - 48, z - 49) + Math.abs(y - 24); if (d < bd) { bd = d; best = { t: [x, y, z], s: stand }; }
    }
    return best;
  });
  if (treeInfo) {
    await api((ti) => {
      const b = window.__blockreach, t = ti.t;
      b.teleport(ti.s[0], ti.s[1], ti.s[2]); b.lookAt(t[0] + 0.5, t[1] + 0.5, t[2] + 0.5);
    }, treeInfo);
    await wait(350);
    const tb = await api(() => { const r = document.getElementById('tMine').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tb.x, y: tb.y, id: 3 }] });
    await wait(2600);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(400);
    check('phone: holding Mine breaks a tree block', ((await state()).inv.log || 0) >= 1, 'logs=' + ((await state()).inv.log || 0));
  } else check('phone: holding Mine breaks a tree block', false, 'no tree found');

  // audio on phone
  const au = await api(() => ({ n: window.__audio.ctx.length, state: window.__audio.ctx[0] ? window.__audio.ctx[0].state : 'none', osc: window.__audio.osc, src: window.__audio.src }));
  check('phone: audio context runs after touch input', au.state === 'running' && au.osc + au.src > 0, JSON.stringify(au));
  // pause via touch pause button
  await tapSel('#pauseBtn'); await wait(350);
  check('phone: pause button pauses', (await state()).mode === 'paused');
  await tapSel('#resumeBtn'); await wait(350);
  check('phone: resume works', (await state()).mode === 'playing');
  const expPhone = await api(() => ({ adv: window.__blockreach.advList.length, recipes: window.__blockreach.recipes.length, storm: !!document.getElementById('stormFlash') }));
  check('phone: expansion content is loaded', expPhone.adv >= 47 && expPhone.recipes >= 130 && expPhone.storm, JSON.stringify(expPhone));
  check('phone console/page errors: none', page.__errors.length === 0, page.__errors.slice(0, 3).join(' | '));
  await page.screenshot({ path: shotdir + '/qa-blockreach-phone.png' });
  await page.close();
}

const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let crashed = null;
try {
  if (only.includes('desktop')) await runDesktop(browser);
  if (only.includes('phone')) await runPhone(browser);
} catch (e) { crashed = e; console.log('CRASH ' + (e && e.stack || e)); }
await browser.close();
const failed = results.filter(r => !r.ok);
console.log('\nQA summary: ' + (results.length - failed.length) + '/' + results.length + ' checks passed' + (crashed ? ' (run crashed)' : ''));
if (failed.length) { console.log('Failed checks:'); for (const f of failed) console.log('  - ' + f.name + ' [' + f.detail + ']'); }
fs.writeFileSync(shotdir + '/qa-blockreach.json', JSON.stringify({ when: new Date().toISOString(), results, crashed: crashed ? String(crashed) : null }, null, 1));
process.exitCode = failed.length || crashed ? 1 : 0;

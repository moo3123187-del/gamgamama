#!/usr/bin/env node
/* Frame-time + CPU-per-frame profile for Blockreach: title -> new world intro -> gameplay.
   node tools/perf-blockreach.mjs [--base=http://127.0.0.1:3005] [--phone=1] [--query=...] */
import fs from 'node:fs';
import puppeteer from 'puppeteer';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const base = args.base || 'http://127.0.0.1:3005';
const query = args.query ? '?' + args.query : '';

function procs() {
  const out = {};
  for (const p of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(p)) continue;
    try {
      const st = fs.readFileSync(`/proc/${p}/stat`, 'utf8');
      const m = st.match(/^(\d+) \((.*)\) ([A-Z]) (.*)$/);
      const rest = m[4].split(' ');
      out[+p] = { ppid: +rest[1], ticks: (+rest[11]) + (+rest[12]) };
    } catch (e) {}
  }
  return out;
}
function cpuTicks(rootPid) {
  const ps = procs(); let total = 0;
  for (const pid of Object.keys(ps)) {
    let p = +pid, hops = 0, ok = false;
    while (p > 1 && hops++ < 12) { if (p === rootPid) { ok = true; break; } p = ps[p] ? ps[p].ppid : 0; }
    if (ok) total += ps[pid].ticks;
  }
  return total;
}

const browser = await puppeteer.launch({
  headless: 'shell',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const bpid = browser.process().pid;
const page = await browser.newPage();
if (args.phone) await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
else await page.setViewport({ width: 1180, height: 760 });
const errors = [];
page.on('pageerror', e => errors.push(String(e.message || e)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.evaluateOnNewDocument(() => {
  window.__frames = [];
  window.__long = [];
  const t0 = performance.now();
  function tick(now) { window.__frames.push([Math.round(now - t0)]); requestAnimationFrame(tick); }
  requestAnimationFrame(tick);
  try { new PerformanceObserver(list => { for (const e of list.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
});

await page.goto(base + '/games/blockreach/' + query, { waitUntil: 'load', timeout: 30000 });
await new Promise(r => setTimeout(r, 2500));
async function snap() {
  const f = await page.evaluate(() => window.__frames.length);
  return { f, cpu: cpuTicks(bpid), t: Date.now(), mode: await page.evaluate(() => window.__blockreach && window.__blockreach.mode) };
}
const sTitle = await snap();
await new Promise(r => setTimeout(r, 2500));
const sTitle2 = await snap();

await page.click('#btnNew');
await new Promise(r => setTimeout(r, 150));
await page.click('#newStart');
let modeLog = [], last = '', tClick = Date.now();
for (let i = 0; i < 400; i++) {
  const s = await page.evaluate(() => ({ mode: window.__blockreach && window.__blockreach.mode }));
  if (s.mode !== last) { modeLog.push([Date.now() - tClick, s.mode]); last = s.mode; }
  if (s.mode === 'playing' && Date.now() - tClick > 6000) break;
  await new Promise(r => setTimeout(r, 50));
}
const sPlay = await snap();
await new Promise(r => setTimeout(r, 7000));
const sPlay2 = await snap();
const out = await page.evaluate(() => {
  const f = window.__frames.map(x => x[0]);
  const st = window.__blockreach.state;
  return { f, long: window.__long, state: { mode: st.mode, mobs: st.mobs.length, edits: st.editsCount, x: st.player.x, y: st.player.y, z: st.player.z }, ri: window.__blockreach.renderInfo(), canvas: [document.querySelector('canvas').width, document.querySelector('canvas').height] };
});
console.log('modeLog', JSON.stringify(modeLog), 'canvas', JSON.stringify(out.canvas), 'render', JSON.stringify(out.ri), 'mobs', out.state.mobs);
const cpu = (a, b) => (((b.cpu - a.cpu) * 10) / Math.max(1, b.f - a.f)).toFixed(1) + 'ms cpu/frame (' + (((b.cpu - a.cpu) / 100) / ((b.t - a.t) / 1000) * 100).toFixed(0) + '% of 1 core), fps ' + ((b.f - a.f) / ((b.t - a.t) / 1000)).toFixed(1);
console.log('TITLE   ', cpu(sTitle, sTitle2));
console.log('PLAYING ', cpu(sPlay, sPlay2));
console.log('longtasks', JSON.stringify(out.long.slice(0, 25)));
const bins = {}; let prev = null;
for (const t of out.f) { if (prev != null) { const b = Math.floor(t / 500) * 500; (bins[b] = bins[b] || []).push(t - prev); } prev = t; }
const line = [];
for (const b of Object.keys(bins).map(Number).sort((a, c) => a - c)) { const a = bins[b]; line.push(b + ':' + (1000 / (a.reduce((s, v) => s + v, 0) / a.length)).toFixed(0)); }
console.log('fps/500ms', line.join(' '));
console.log('errors', JSON.stringify(errors.slice(0, 6)));
await browser.close();

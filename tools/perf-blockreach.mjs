#!/usr/bin/env node
/* Frame-rate profile for Blockreach: title -> new-world intro -> gameplay.
   Reports title/playing fps, frame-time spread, slow frames, long tasks after play starts
   and 500 ms fps bins for the whole run.
   node tools/perf-blockreach.mjs [--base=http://127.0.0.1:3005] [--phone=1] [--query=...] */
import puppeteer from 'puppeteer';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const base = args.base || 'http://127.0.0.1:3005';
const query = args.query ? '?' + args.query : '';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  headless: 'shell',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
if (args.phone) await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
else await page.setViewport({ width: 1180, height: 760 });
const errors = [];
page.on('pageerror', e => errors.push(String(e.message || e)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.evaluateOnNewDocument(() => {
  window.__frames = [];
  window.__long = [];
  function tick(now) { window.__frames.push(Math.round(now)); requestAnimationFrame(tick); }
  requestAnimationFrame(tick);
  try { new PerformanceObserver(list => { for (const e of list.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
});

await page.goto(base + '/games/blockreach/' + query, { waitUntil: 'load', timeout: 30000 });
await sleep(2500);
async function snap() {
  return page.evaluate(() => ({ f: window.__frames.length, t: Math.round(performance.now()), mode: window.__blockreach && window.__blockreach.mode }));
}
const sTitle = await snap();
await sleep(2500);
const sTitle2 = await snap();

await page.click('#btnNew');
await sleep(150);
await page.click('#newStart');
let modeLog = [], last = '', tClick = null, tPlay = null;
for (let i = 0; i < 500; i++) {
  const s = await page.evaluate(() => ({ mode: window.__blockreach && window.__blockreach.mode, t: performance.now() }));
  if (tClick == null) tClick = s.t;
  if (s.mode !== last) { modeLog.push([Math.round(s.t - tClick), s.mode]); last = s.mode; }
  if (s.mode === 'playing' && tPlay == null) tPlay = s.t;
  if (tPlay != null && s.t - tPlay > 500) break;
  await sleep(50);
}
const sPlay = await snap();
await sleep(7000);
const sPlay2 = await snap();
const out = await page.evaluate(() => {
  const st = window.__blockreach.state;
  return {
    f: window.__frames, long: window.__long,
    state: { mode: st.mode, mobs: st.mobs.length, edits: st.editsCount, x: st.player.x, y: st.player.y, z: st.player.z },
    ri: window.__blockreach.renderInfo(),
    canvas: [document.querySelector('canvas').width, document.querySelector('canvas').height],
  };
});
console.log('modeLog', JSON.stringify(modeLog), 'canvas', JSON.stringify(out.canvas), 'render', JSON.stringify(out.ri), 'mobs', out.state.mobs);

function phaseStats(a, b) {
  const d = [];
  for (let i = a.f + 1; i < b.f; i++) d.push(out.f[i] - out.f[i - 1]);
  d.sort((x, y) => x - y);
  const avg = d.reduce((s, v) => s + v, 0) / Math.max(1, d.length);
  const p = q => d[Math.min(d.length - 1, Math.floor(d.length * q))] || 0;
  return { fps: (1000 / avg).toFixed(1), p50: p(0.5), p95: p(0.95), max: d[d.length - 1] || 0, slow: d.filter(v => v > 50).length, n: d.length };
}
const tt = phaseStats(sTitle, sTitle2), pt = phaseStats(sPlay, sPlay2);
console.log('TITLE   ', JSON.stringify(tt));
console.log('PLAYING ', JSON.stringify(pt));
const startT = out.f[0] || 0;
const rel = out.long.map(([t, d]) => [t, d]);
const afterPlay = tPlay == null ? [] : out.long.filter(([t]) => t >= tPlay).map(([t, d]) => [Math.round(t - tPlay), d]);
console.log('longtasks after play start [ms after play, duration]', JSON.stringify(afterPlay.slice(0, 20)));
console.log('longtasks before play start', JSON.stringify(out.long.filter(([t]) => tPlay != null && t < tPlay).map(([t, d]) => [Math.round(t), d]).slice(0, 20)));
const bins = {}; let prev = null;
for (const t of out.f) { if (prev != null) { const b = Math.floor((t - startT) / 500) * 500; (bins[b] = bins[b] || []).push(t - prev); } prev = t; }
const line = [];
for (const b of Object.keys(bins).map(Number).sort((a, c) => a - c)) { const a = bins[b]; line.push(b + ':' + (1000 / (a.reduce((s, v) => s + v, 0) / a.length)).toFixed(0)); }
console.log('fps/500ms (ms since first frame)', line.join(' '));
console.log('playStartedAt', tPlay == null ? 'n/a' : Math.round(tPlay - startT), 'ms since first frame');
console.log('errors', JSON.stringify(errors.slice(0, 6)));
await browser.close();

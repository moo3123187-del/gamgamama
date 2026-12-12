#!/usr/bin/env node
/* Smoke test every game in a real headless browser.
   node tools/smoke-games.mjs [--only=slug,slug] [--concurrency=4] [--shot=slug] [--base=http://localhost:3005]
   Each game: load, collect JS errors and failed local requests, click a start button, press a few keys, look at the result.
*/
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import puppeteer from 'puppeteer';

const root = path.resolve(import.meta.dirname, '..');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const base = args.base || 'http://localhost:3005';
const concurrency = Math.max(1, Number(args.concurrency || 4));
const only = args.only ? args.only.split(',') : null;
const shot = args.shot || null;

const sandbox = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/games-data.js'), 'utf8') + '\n;globalThis.__G = GAMES;', sandbox);
let slugs = sandbox.__G.map(g => g.slug);
if (only) slugs = only;

const NOISE = [
  /AudioContext was not allowed to start/i,
  /play\(\) request was interrupted/i,
  /Autoplay/i,
  /favicon/i,
  /The user aborted a request/i,
  /was blocked from use because it is not allowed/i,
  /WebGL.*(blocked|denied)/i,
];

const browser = await puppeteer.launch({
  headless: 'shell',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const results = [];
let done = 0;

async function testOne(slug) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1180, height: 760 });
  const errors = [], failed = [];
  page.on('pageerror', e => errors.push('js: ' + String(e.message || e).slice(0, 200)));
  page.on('console', m => {
    if (m.type() === 'error') {
      const t = m.text();
      if (!NOISE.some(r => r.test(t))) errors.push('console: ' + t.slice(0, 200));
    }
  });
  page.on('requestfailed', r => {
    if (r.url().startsWith(base) && !/favicon/.test(r.url())) failed.push('failed: ' + r.url().slice(base.length) + ' ' + (r.failure() || {}).errorText);
  });
  page.on('response', r => {
    if (r.status() >= 400 && r.url().startsWith(base) && !/favicon/.test(r.url())) failed.push('http ' + r.status() + ': ' + r.url().slice(base.length));
  });
  const t0 = Date.now();
  let loaded = false;
  try {
    await page.goto(base + '/games/' + slug + '/', { waitUntil: 'load', timeout: 20000 });
    loaded = true;
  } catch (e) { errors.push('nav: ' + e.message.slice(0, 120)); }
  await new Promise(r => setTimeout(r, 1400));

  let info = {};
  try {
    info = await page.evaluate(() => {
      const canvases = [...document.querySelectorAll('canvas')];
      const btns = [...document.querySelectorAll('button, a.btn, input[type=button]')];
      const start = btns.find(b => /start|play|race|begin|new game|go\b|spin|deal/i.test((b.textContent || b.value || '') + ' ' + (b.id || '')));
      return {
        title: document.title,
        text: (document.body.innerText || '').replace(/\s+/g, ' ').trim().length,
        canvases: canvases.map(c => ({ w: c.width, h: c.height })),
        startText: start ? (start.textContent || start.id).trim().slice(0, 40) : '',
        hasStart: !!start,
      };
    });
  } catch (e) { errors.push('eval: ' + e.message.slice(0, 100)); }

  // try a small interaction: click start, then press the usual keys
  let interacted = false;
  try {
    const clicked = await page.evaluate(() => {
      const btns = [...document.querySelectorAll('button, a.btn')];
      const start = btns.find(b => /start|play|race|begin|new game|go\b|spin|deal/i.test((b.textContent || '') + ' ' + (b.id || '')));
      if (start) { start.click(); return true; }
      return false;
    });
    interacted = clicked;
    await new Promise(r => setTimeout(r, 900));
    for (const key of ['ArrowUp', 'ArrowLeft', 'ArrowRight', 'Space']) {
      await page.keyboard.down(key); await new Promise(r => setTimeout(r, 120)); await page.keyboard.up(key);
    }
    await new Promise(r => setTimeout(r, 500));
  } catch (e) { errors.push('input: ' + e.message.slice(0, 100)); }

  const state = await page.evaluate(() => ({
    text: (document.body.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    overlays: document.querySelectorAll('.ov:not(.hide), .overlay:not(.hidden), #gameOver:not(.hidden)').length,
  })).catch(() => ({}));

  if (shot === slug) {
    fs.mkdirSync(path.join(root, 'tools/shots'), { recursive: true });
    await page.screenshot({ path: path.join(root, 'tools/shots', slug + '.png') });
  }

  await page.close();
  const ms = Date.now() - t0;
  const ok = loaded && errors.length === 0 && failed.length === 0;
  return { slug, ok, ms, title: info.title || '', hasStart: info.hasStart, interacted, canvas: info.canvases || [], text: info.text || 0, state, errors, failed };
}

const queue = slugs.slice();
async function worker() {
  while (queue.length) {
    const slug = queue.shift();
    try {
      results.push(await testOne(slug));
    } catch (e) {
      results.push({ slug, ok: false, errors: ['harness: ' + e.message.slice(0, 150)], failed: [] });
    }
    done++;
    if (done % 10 === 0) process.stdout.write(`  ${done}/${slugs.length} checked\n`);
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
await browser.close();

results.sort((a, b) => (a.slug < b.slug ? -1 : 1));
const bad = results.filter(r => !r.ok);
const outFile = path.join(root, args.out || 'tools/smoke-results.json');
fs.writeFileSync(outFile, JSON.stringify({ when: new Date().toISOString(), total: results.length, bad: bad.length, results }, null, 1));

console.log(`\nchecked ${results.length} games: ${results.length - bad.length} clean, ${bad.length} with problems`);
for (const r of bad) {
  console.log(`\n${r.slug}  (${r.ms}ms, title "${r.title}", canvas ${r.canvas.length}, start ${r.hasStart})`);
  for (const e of r.errors.slice(0, 6)) console.log('   ' + e);
  for (const f of r.failed.slice(0, 6)) console.log('   ' + f);
}
process.exitCode = bad.length ? 1 : 0;

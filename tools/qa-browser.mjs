#!/usr/bin/env node
/* Hidden browser — hand-play QA.
   node tools/qa-browser.mjs [--base=http://127.0.0.1:3005/] [--shots=1] [--out=tools/qa-browser.log]
   Desktop chapter: hidden triggers, start page, adult filter, live search, reader page, in-page link,
   back button, example.com, Site view frame, about:blank address, about:blank cloaked hub tab (home,
   game open, game carried into a second about:blank tab), Escape handling with a game open.
   Phone chapter: 390x844 touch layout, start page, search, article, close, horizontal overflow. */
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const base = args.base || 'http://127.0.0.1:3005/';
const SHOTS = args.shots === '1';
const outFile = args.out || 'tools/qa-browser.log';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const logLines = [];
let passN = 0, failN = 0; const failures = [];
function out(line) { logLines.push(line); console.log(line); }
function check(cond, name, detail) {
  if (cond) { passN++; out('PASS ' + name + (detail != null && detail !== '' ? ' — ' + String(detail).slice(0, 190) : '')); }
  else { failN++; failures.push(name + (detail != null ? ' — ' + String(detail).slice(0, 240) : '')); out('FAIL ' + name + (detail != null ? ' — ' + String(detail).slice(0, 240) : '')); }
  return !!cond;
}
const shotDir = 'verification';
async function shot(page, name) { if (!SHOTS) return; try { fs.mkdirSync(shotDir, { recursive: true }); await page.screenshot({ path: path.join(shotDir, 'web-' + name + '.png') }); } catch (e) {} }

async function waitFor(fn, timeout = 20000, step = 200) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await fn()) return true; } catch (e) {}
    await sleep(step);
  }
  return false;
}

const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

async function typeIn(page, sel, text) {
  await page.evaluate((s) => { const i = document.querySelector(s); i.focus(); i.value = ''; }, sel);
  await page.type(sel, text);
  await page.keyboard.press('Enter');
}

/* ============================================================== desktop */
out('== desktop 1180x760 ==');
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 760 });
const errors = [];
page.on('pageerror', e => errors.push('js: ' + String(e.message || e).slice(0, 200)));
await page.goto(base, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#grid .card', { timeout: 15000 });

check(await page.evaluate(() => !!window.__hiddenBrowser), 'hidden browser script is loaded');
check(await page.evaluate(() => document.getElementById('web').classList.contains('hidden')), 'browser is hidden on load');
check(await page.evaluate(() => {
  const b = document.getElementById('browserDot'); const r = b.getBoundingClientRect();
  return !!b && r.width > 0 && r.width <= 12 && r.height <= 12 && /browser/i.test(b.getAttribute('title') || '');
}), 'footer dot trigger is small and present');
check(await page.evaluate(() => !/browse the web|hidden browser/i.test(document.querySelector('.hero').textContent + document.querySelector('.topbar').textContent)), 'top bar and hero do not advertise the browser');

/* open with Ctrl+Shift+B */
await page.keyboard.down('Control'); await page.keyboard.down('Shift'); await page.keyboard.press('KeyB'); await page.keyboard.up('Shift'); await page.keyboard.up('Control');
await sleep(400);
check(await page.evaluate(() => window.__hiddenBrowser.getState().opened && !document.getElementById('web').classList.contains('hidden')), 'Ctrl+Shift+B opens the browser');
check(await page.evaluate(() => document.querySelectorAll('.web-quick button').length >= 10 && !!document.getElementById('webStartForm')), 'start page lists quick sites and a search box');
check(await page.evaluate(() => document.activeElement && document.activeElement.id === 'webUrl'), 'address bar takes focus when the browser opens');
check(await page.evaluate(() => document.getElementById('webUrl').value === 'about:blank'), 'start page shows about:blank in the address bar');
await shot(page, 'start');

/* adult filter unit checks */
const filt = await page.evaluate(() => {
  const b = window.__hiddenBrowser;
  return {
    ph: b.isBlockedUrl('https://www.pornhub.com/'), xv: b.isBlockedUrl('https://xvideos.com/watch?v=1'), sub: b.isBlockedUrl('https://de.pornhub.com/'),
    only: b.isBlockedUrl('https://onlyfans.com/someone'), hentai: b.isBlockedUrl('https://nhentai.net/g/1/'),
    essex: b.isBlockedUrl('https://www.essex.ac.uk/'), wiki: b.isBlockedUrl('https://en.wikipedia.org/wiki/Rocket'),
    nasa: b.isBlockedUrl('https://www.nasa.gov/'), sussex: b.isBlockedUrl('https://www.sussex.ac.uk/'),
    q1: b.isBlockedQuery('porn'), q2: b.isBlockedQuery('free nudes'), q3: b.isBlockedQuery('rocket engine'),
    q4: b.isBlockedQuery('sex education'), q5: b.isBlockedQuery('xxx videos'), q6: b.isBlockedQuery('18+ chat')
  };
});
check(filt.ph && filt.xv && filt.sub && filt.only && filt.hentai, 'adult domains are blocked (pornhub, xvideos, onlyfans, nhentai, sub-domains)');
check(!filt.essex && !filt.wiki && !filt.nasa && !filt.sussex, 'safe sites are not blocked (essex, sussex, wikipedia, nasa)');
check(filt.q1 && filt.q2 && filt.q5 && filt.q6 && !filt.q3 && !filt.q4, 'adult searches are blocked and normal searches pass');

/* blocked query and blocked address through the address bar */
await typeIn(page, '#webUrl', 'porn');
await sleep(500);
check(await page.evaluate(() => /Blocked/.test(document.getElementById('webDoc').textContent) && /Blocked/.test(document.getElementById('webStatus').textContent)), 'adult search shows the blocked page');
await shot(page, 'blocked');
await typeIn(page, '#webUrl', 'https://www.pornhub.com/');
await sleep(600);
check(await page.evaluate(() => /Blocked/.test(document.getElementById('webDoc').textContent) && /pornhub/i.test(document.getElementById('webDoc').textContent)), 'adult address shows the blocked page');
check(await page.evaluate(() => document.getElementById('webFrame').classList.contains('hidden') && !document.getElementById('webFrame').getAttribute('src')), 'blocked addresses never reach the frame');

/* home → start page, then a real search */
await page.click('#webHome'); await sleep(300);
check(await page.evaluate(() => !!document.getElementById('webStartForm') && document.getElementById('webUrl').value === 'about:blank'), 'Home shows the about:blank start page');

await typeIn(page, '#webStartInput', 'space station');
const gotResults = await waitFor(() => page.evaluate(() => document.querySelectorAll('.web-result').length > 0 || /No results found/.test(document.getElementById('webDoc').textContent)), 70000);
await sleep(400);
const res = await page.evaluate(() => {
  const urls = [...document.querySelectorAll('.web-rtitle')].map(a => a.getAttribute('href'));
  return {
    n: urls.length, urls,
    blocked: urls.filter(u => window.__hiddenBrowser.isBlockedUrl(u)).length,
    titles: [...document.querySelectorAll('.web-rtitle')].slice(0, 4).map(a => a.textContent),
    snippets: [...document.querySelectorAll('.web-rsnip')].filter(p => p.textContent.length > 20).length,
    status: document.getElementById('webStatus').textContent
  };
});
check(gotResults && res.n >= 3, 'search returns results inside the hub', res.n + ' results · ' + res.status);
check(res.blocked === 0, 'no adult result is shown');
check(res.titles.every(t => t && t.length > 2) && res.urls.every(u => /^https:\/\//.test(u)), 'every result has a title and a https link', res.titles.join(' | '));
check(res.snippets >= 2, 'results include snippets', res.snippets + ' snippets');
await shot(page, 'results');

/* open the first result in Reader view */
const firstUrl = res.urls[0];
await page.click('.web-rtitle');
const gotArticle = await waitFor(() => page.evaluate((u) => {
  const d = document.getElementById('webDoc');
  const h = d.querySelector('.web-article h1');
  return !!h && h.textContent.trim().length > 1 && document.getElementById('webUrl').value === u;
}, firstUrl), 70000);
await sleep(1200);
const art = await page.evaluate(() => {
  const a = document.querySelector('.web-article');
  return a ? {
    title: a.querySelector('h1').textContent, len: a.textContent.length,
    links: a.querySelectorAll('a[data-web-link]').length, imgs: a.querySelectorAll('img').length,
    url: document.getElementById('webUrl').value, status: document.getElementById('webStatus').textContent,
    depth: window.__hiddenBrowser.getState().depth,
    h: document.querySelector('.web-article h1').textContent
  } : null;
});
check(gotArticle && art && art.len > 500, 'first result opens in the hub reader', art ? art.title + ' · ' + art.len + ' chars' : 'no article');
check(art && /Reader view/.test(art.status) && art.url === firstUrl, 'address bar and status show the reader page', art ? art.status.slice(0, 80) : '');
check(art && art.links > 3, 'reader page keeps clickable links', art ? art.links + ' links, ' + art.imgs + ' images' : '');
await shot(page, 'article');

/* click a link inside the article, then go Back */
const linkInfo = await page.evaluate(() => {
  const cur = document.getElementById('webUrl').value;
  const all = [...document.querySelectorAll('.web-article a[data-web-link]')].filter(a => {
    const h = a.getAttribute('href') || '';
    if (!/^https?:\/\//.test(h) || h === cur || /#/.test(h)) return false;
    if (window.__hiddenBrowser.isBlockedUrl(h)) return false;
    if (/\.(png|jpe?g|gif|svg|webp|pdf|zip|mp4|mp3)(\?|$)/i.test(h)) return false;
    return (a.textContent || '').trim().length > 3;
  });
  const pref = all.find(a => /^https:\/\/en\.wikipedia\.org\/wiki\//.test(a.getAttribute('href')) && !/File:|Special:|Main_Page|Help:|Portal:|Category:/.test(a.getAttribute('href')));
  const a = pref || all[0];
  if (!a) return null;
  a.setAttribute('data-qa-target', '1');
  return { href: a.getAttribute('href'), text: a.textContent.trim().slice(0, 40), depth: window.__hiddenBrowser.getState().depth };
});
if (linkInfo) {
  await page.click('.web-article a[data-qa-target="1"]');
  const moved = await waitFor(() => page.evaluate((u) => document.getElementById('webUrl').value === u && !!document.querySelector('.web-article h1') && !document.querySelector('.web-loading'), linkInfo.href), 70000);
  await sleep(600);
  const art2 = await page.evaluate(() => ({ title: (document.querySelector('.web-article h1') || {}).textContent || '', depth: window.__hiddenBrowser.getState().depth }));
  check(moved && art2.depth === linkInfo.depth + 1, 'in-page link opens inside the hub reader', linkInfo.text + ' → ' + art2.title.slice(0, 50));
  await page.click('#webBack');
  const backOk = await waitFor(() => page.evaluate((u) => { const h = document.querySelector('.web-article h1'); return !!h && document.getElementById('webUrl').value === u && !document.querySelector('.web-loading'); }, firstUrl), 70000);
  await sleep(300);
  check(backOk, 'Back returns to the previous page');
} else {
      check(false, 'in-page link opens inside the hub reader', 'no safe link found in the article');
}

/* type a plain address: example.com */
await typeIn(page, '#webUrl', 'example.com');
const exOk = await waitFor(() => page.evaluate(() => { const h = document.querySelector('.web-article h1'); return !!h && /Example Domain/i.test(h.textContent); }), 70000);
check(exOk && await page.evaluate(() => /documentation/i.test(document.getElementById('webDoc').textContent)), 'typing a domain opens it in the reader', 'example.com → Example Domain');
const exUrl = await page.evaluate(() => document.getElementById('webUrl').value);
check(exUrl === 'https://example.com/', 'address bar normalises the domain to https', exUrl);
await shot(page, 'example');

/* Site view frame */
await page.click('#webDirect');
await sleep(4000);
const cdp = await page.createCDPSession();
const ftree = await cdp.send('Page.getFrameTree');
function collectFrames(node, acc) { acc.push(node.frame.url); (node.childFrames || []).forEach(c => collectFrames(c, acc)); return acc; }
const frameUrls = collectFrames(ftree.frameTree, []);
const directUi = await page.evaluate(() => ({ frameVisible: !document.getElementById('webFrame').classList.contains('hidden'), docHidden: document.getElementById('webDoc').classList.contains('hidden'), pressed: document.getElementById('webDirect').getAttribute('aria-pressed'), src: document.getElementById('webFrame').getAttribute('src') }));
check(directUi.frameVisible && directUi.docHidden && /example\.com/.test(directUi.src || ''), 'Site view opens the real page in a frame', directUi.src);
check(frameUrls.some(u => /example\.com/.test(u)), 'the Site view frame requested the real site', frameUrls.join(' | ').slice(0, 150));
await shot(page, 'site');
await page.click('#webDirect');
const readerBack = await waitFor(() => page.evaluate(() => { const h = document.querySelector('.web-article h1'); return !!h && !document.getElementById('webDoc').classList.contains('hidden'); }), 70000);
check(readerBack, 'Site view toggles back to Reader view');

/* back history still works */
await page.click('#webBack');
await sleep(300);
const backAfterDirect = await page.evaluate(() => window.__hiddenBrowser.getState());
check(backAfterDirect.at >= 1 && backAfterDirect.entry && backAfterDirect.entry.type === 'page', 'Back button keeps working after Site view', JSON.stringify(backAfterDirect.entry));

/* about:blank typed in the address bar */
await typeIn(page, '#webUrl', 'about:blank');
await sleep(500);
const abState = await page.evaluate(() => ({ form: !!document.getElementById('webStartForm'), val: document.getElementById('webUrl').value, status: document.getElementById('webStatus').textContent, doc: document.getElementById('webDoc').textContent.slice(0, 50) }));
check(abState.form && abState.val === 'about:blank' && /about:blank/.test(abState.status), 'typing about:blank shows the start page', JSON.stringify(abState));

/* about:blank tab with the whole hub */
async function newPageAfter(action, timeout = 12000) {
  const known = new Set(await browser.pages());
  await action();
  let found = null;
  await waitFor(async () => { const ps = await browser.pages(); found = ps.find(p => !known.has(p)) || null; return !!found; }, timeout, 150);
  return found;
}
const cloaked = await newPageAfter(() => page.click('#webBlank'));
const tabOpened = !!cloaked;
let cstate = { href: '', title: '', cards: 0 };
if (cloaked) {
  await cloaked.waitForSelector('#grid .card', { timeout: 20000 }).catch(() => {});
  await sleep(800);
  cstate = await cloaked.evaluate(() => ({
    href: location.href, title: document.title, cards: document.querySelectorAll('#grid .card').length,
    hasBrowser: !!window.__hiddenBrowser,
    topbar: document.querySelector('.topbar') ? getComputedStyle(document.querySelector('.topbar')).position : '',
    bg: getComputedStyle(document.body).backgroundColor,
    scripts: [...document.scripts].map(s => s.getAttribute('src') || '').filter(Boolean).length
  }));
}
check(tabOpened, 'the about:blank button opens a new tab');
check(cstate.href === 'about:blank', 'the new tab address bar is exactly about:blank', cstate.href);
check(cstate.cards >= 100 && cstate.hasBrowser, 'the full hub runs in the about:blank tab', cstate.cards + ' cards loaded');
check(cstate.topbar === 'sticky' && cstate.scripts >= 3, 'hub CSS and scripts load in the about:blank tab', 'topbar=' + cstate.topbar + ', scripts=' + cstate.scripts);
await shot(cloaked, 'cloak-hub');

if (tabOpened) {
  await cloaked.evaluate(() => { const c = document.querySelector('.card[data-slug="starlift"]'); if (c) c.click(); });
  let gameInCloak = await waitFor(() => cloaked.evaluate(() => !document.getElementById('player').classList.contains('hidden') && /games\/starlift\/index\.html/.test(document.getElementById('frame').getAttribute('src') || '')), 12000);
  await sleep(2500);
  const g1 = await cloaked.evaluate(() => {
    let title = '';
    try { title = document.getElementById('frame').contentDocument.title; } catch (e) {}
    return { href: location.href, playerOpen: !document.getElementById('player').classList.contains('hidden'), src: document.getElementById('frame').getAttribute('src'), title };
  });
  check(gameInCloak && g1.playerOpen, 'a game opens inside the about:blank tab', g1.src);
  check(g1.href === 'about:blank', 'the address bar stays about:blank while playing', g1.href);
  check(!!g1.title, 'the game page loads in the cloaked frame', g1.title);
  await shot(cloaked, 'cloak-game');

  /* open the hidden browser inside the cloaked tab and cloak again with the game running */
  await cloaked.click('#browserDot2'); await sleep(400);
  check(await cloaked.evaluate(() => window.__hiddenBrowser.getState().opened), 'the player-bar dot opens the browser while a game runs');
  const cloaked2 = await newPageAfter(() => cloaked.click('#webBlank'));
  const tab2 = !!cloaked2;
  let c2 = {};
  if (cloaked2) {
    await waitFor(() => cloaked2.evaluate(() => !!document.getElementById('frame') && !document.getElementById('player').classList.contains('hidden') && /games\/starlift\/index\.html/.test(document.getElementById('frame').getAttribute('src') || '')), 12000);
    c2 = await cloaked2.evaluate(() => ({ href: location.href, playerOpen: !document.getElementById('player').classList.contains('hidden'), src: document.getElementById('frame').getAttribute('src') || '', title: document.title }));
  }
  check(tab2 && c2.href === 'about:blank' && c2.playerOpen && /games\/starlift\/index\.html/.test(c2.src), 'a second about:blank tab reopens with the current game', JSON.stringify(c2).slice(0, 150));
}

/* Escape: closes the browser, keeps the hub and a running game */
await page.keyboard.press('Escape'); await sleep(300);
check(await page.evaluate(() => !window.__hiddenBrowser.getState().opened && document.getElementById('web').classList.contains('hidden')), 'Escape closes the browser');
await page.evaluate(() => { const c = document.querySelector('.card[data-slug="hollowroot"]'); if (c) c.click(); });
await sleep(1200);
check(await page.evaluate(() => !document.getElementById('player').classList.contains('hidden')), 'a hub game opens before the Escape test');
await page.click('#browserDot2'); await sleep(400);
check(await page.evaluate(() => window.__hiddenBrowser.getState().opened), 'the player-bar dot opens the browser over a game');
await page.keyboard.press('Escape'); await sleep(300);
const escState = await page.evaluate(() => ({ webHidden: document.getElementById('web').classList.contains('hidden'), opened: window.__hiddenBrowser.getState().opened, playerOpen: !document.getElementById('player').classList.contains('hidden') }));
check(escState.webHidden && !escState.opened && escState.playerOpen, 'Escape closes the browser but keeps the game open', JSON.stringify(escState));
await page.click('#browserDot2'); await sleep(400);
check(await page.evaluate(() => window.__hiddenBrowser.getState().opened), 'the player-bar dot opens the browser from inside a game');
await page.keyboard.press('Escape'); await sleep(250);
check(await page.evaluate(() => !window.__hiddenBrowser.getState().opened && !document.getElementById('player').classList.contains('hidden')), 'Escape closes the browser and leaves the game running');
check(errors.length === 0, 'desktop run had no page errors', errors.slice(0, 3).join(' | '));

/* ============================================================== phone */
out('== phone 390x844 ==');
const phone = await browser.newPage();
await phone.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const perrors = [];
phone.on('pageerror', e => perrors.push('js: ' + String(e.message || e).slice(0, 200)));
await phone.goto(base, { waitUntil: 'domcontentloaded' });
await phone.waitForSelector('#grid .card', { timeout: 15000 });
await phone.evaluate(() => document.getElementById('browserDot').click());
await sleep(500);
check(await phone.evaluate(() => window.__hiddenBrowser.getState().opened), 'phone: footer dot opens the browser');
const phStart = await phone.evaluate(() => {
  const bar = document.querySelector('.web-bar').getBoundingClientRect();
  return { barH: Math.round(bar.height), sw: document.documentElement.scrollWidth, iw: window.innerWidth, quick: document.querySelectorAll('.web-quick button').length, btnW: Math.round(document.getElementById('webBlank').getBoundingClientRect().width) };
});
check(phStart.sw <= phStart.iw + 1, 'phone: start page has no horizontal overflow', JSON.stringify(phStart));
await shot(phone, 'phone-start');
await typeIn(phone, '#webStartInput', 'international space station');
const phRes = await waitFor(() => phone.evaluate(() => document.querySelectorAll('.web-result').length > 0 || /No results found/.test(document.getElementById('webDoc').textContent)), 70000);
const phr = await phone.evaluate(() => ({ n: document.querySelectorAll('.web-result').length, sw: document.querySelector('.web-doc').scrollWidth, cw: document.querySelector('.web-doc').clientWidth }));
check(phRes && phr.n >= 2, 'phone: search returns results', phr.n + ' results');
check(phr.sw <= phr.cw + 2, 'phone: results fit the screen width', phr.sw + ' vs ' + phr.cw);
await shot(phone, 'phone-results');
await phone.evaluate(() => document.querySelector('.web-rtitle').click());
const phArt = await waitFor(() => phone.evaluate(() => { const h = document.querySelector('.web-article h1'); return !!h && document.getElementById('webDoc').textContent.length > 500 && !document.querySelector('.web-loading'); }), 70000);
const pha = await phone.evaluate(() => ({ sw: document.querySelector('.web-doc').scrollWidth, cw: document.querySelector('.web-doc').clientWidth, title: (document.querySelector('.web-article h1') || {}).textContent || '' }));
check(phArt, 'phone: result opens in the reader', pha.title.slice(0, 50));
check(pha.sw <= pha.cw + 2, 'phone: article fits the screen width', pha.sw + ' vs ' + pha.cw);
await shot(phone, 'phone-article');
await phone.evaluate(() => document.getElementById('webClose').click());
await sleep(300);
check(await phone.evaluate(() => !window.__hiddenBrowser.getState().opened), 'phone: Close button closes the browser');
check(perrors.length === 0, 'phone run had no page errors', perrors.slice(0, 3).join(' | '));

out('');
out('===== ' + passN + ' passed, ' + failN + ' failed =====');
if (failures.length) { out('FAILURES:'); failures.forEach(f => out(' - ' + f)); }
fs.writeFileSync(outFile, logLines.join('\n') + '\n');
await browser.close();
process.exit(failN ? 1 : 0);

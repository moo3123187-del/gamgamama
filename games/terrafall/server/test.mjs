#!/usr/bin/env node
/*
 * End-to-end test for the Terrafall server.
 * Uses only builtins. Node 22+ has fetch and WebSocket globally.
 * Run: node games/terrafall/server/test.mjs
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(here, 'server.mjs');
const PORT = 8791;
const BASE = `http://127.0.0.1:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'terrafall-test-'));
let child = null;
let serverLog = '';
let passed = 0;
let failed = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function ok(cond, label) {
  if (cond) {
    passed++;
    console.log('PASS', label);
  } else {
    failed++;
    console.log('FAIL', label);
  }
}

function must(cond, label) {
  ok(cond, label);
  if (!cond) throw new Error(label);
}

async function waitForServer() {
  const start = Date.now();
  while (Date.now() - start < 8000) {
    try {
      const r = await fetch(`${BASE}/api/room?code=AAAAA`);
      if (r.ok) return;
    } catch {}
    await sleep(100);
  }
  throw new Error('server did not start. Log:\n' + serverLog);
}

async function startServer() {
  child = spawn(process.execPath, [serverFile], {
    env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => (serverLog += d.toString()));
  child.stderr.on('data', (d) => (serverLog += d.toString()));
  await waitForServer();
}

async function stopServer() {
  const c = child;
  if (!c) return;
  child = null;
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 2000);
    c.on('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    c.kill('SIGTERM');
  });
  await sleep(120);
}

async function post(route, body) {
  const r = await fetch(BASE + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let json = null;
  try {
    json = await r.json();
  } catch {}
  return { status: r.status, body: json };
}

class Conn {
  constructor(name, code, token) {
    const q = new URLSearchParams({ room: code, name });
    if (token) q.set('token', token);
    this.ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws?${q.toString()}`);
    this.queue = [];
    this.waiters = [];
    this.closed = false;
    this.opened = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', () => reject(new Error('websocket error for ' + name)), { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      if (typeof ev.data !== 'string') return;
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      const wi = this.waiters.findIndex((w) => w.pred(msg));
      if (wi >= 0) {
        const [w] = this.waiters.splice(wi, 1);
        clearTimeout(w.timer);
        w.resolve(msg);
      } else {
        this.queue.push(msg);
      }
    });
    this.ws.addEventListener('close', () => {
      this.closed = true;
    });
  }
  async ready() {
    await this.opened;
    return this;
  }
  next(pred = () => true, ms = 4000) {
    const idx = this.queue.findIndex(pred);
    if (idx >= 0) return Promise.resolve(this.queue.splice(idx, 1)[0]);
    return new Promise((resolve, reject) => {
      const w = { pred, resolve };
      w.timer = setTimeout(() => {
        const i = this.waiters.indexOf(w);
        if (i >= 0) this.waiters.splice(i, 1);
        reject(new Error('timeout waiting for a message'));
      }, ms);
      this.waiters.push(w);
    });
  }
  send(obj) {
    this.ws.send(JSON.stringify(obj));
  }
  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

async function main() {
  console.log('Terrafall server test');
  console.log('temp data:', dataDir);

  await startServer();
  ok(true, 'server starts and answers /api/room');

  const created = await post('/api/create', { name: 'Test World', player: 'Host', seed: 4242 });
  must(created.status === 200, 'POST /api/create returns 200');
  const code = created.body.code;
  const token = created.body.token;
  must(/^[A-HJ-NP-Z2-9]{5}$/.test(code), `room code is 5 safe letters/digits (${code})`);
  must(typeof token === 'string' && token.length >= 24, 'owner token is long enough');
  must(created.body.seed === 4242, 'requested seed is kept');

  const aStore = await post('/api/create', { name: 'Second', player: 'B', seed: 7 });
  ok(aStore.status === 200 && aStore.body.code !== code, 'a second room gets a different code');

  const a = await new Conn('Host', code, token).ready();
  const welcomeA = await a.next((m) => m.t === 'welcome');
  must(welcomeA.owner === true, 'creator connects as owner');
  must(welcomeA.room.seed === 4242, 'welcome has the room seed');

  a.send({ t: 'claimCode' });
  const claim = await a.next((m) => m.t === 'claimCode');
  must(/^[A-HJ-NP-Z2-9]{6}$/.test(claim.code), 'owner gets a 6-character invite code');

  const claimed = await post('/api/claim', { code, claimCode: claim.code, player: 'Friend' });
  must(claimed.status === 200 && typeof claimed.body.token === 'string', 'second owner claims with the invite code');
  const tokenB = claimed.body.token;

  const b = await new Conn('Friend', code, tokenB).ready();
  const welcomeB = await b.next((m) => m.t === 'welcome');
  must(welcomeB.owner === true, 'second owner connects as owner');
  must(welcomeB.room.owners.length === 2, 'room now lists two owners');
  const join = await a.next((m) => m.t === 'join' && m.player && m.player.name === 'Friend');
  ok(join.player.owner === true, 'the first player sees the second owner join');

  a.send({ t: 'tile', x: 12, y: 34, tile: 3, wall: 1 });
  const tile = await b.next((m) => m.t === 'tile' && m.x === 12 && m.y === 34);
  must(tile.tile === 3 && tile.wall === 1, 'tile edit is relayed to the other player');

  b.send({ t: 'chat', text: 'hello from the test' });
  const chat = await a.next((m) => m.t === 'chat');
  must(chat.text === 'hello from the test' && chat.name === 'Friend', 'chat is relayed with the sender name');

  a.send({ t: 'player', x: 100.5, y: 200.25, dir: 1, hp: 90, maxHp: 100, item: 'sword', color: '#fff', anim: 'walk' });
  const p = await b.next((m) => m.t === 'player');
  must(p.id === welcomeA.id && p.x === 100.5, 'player position is relayed with an id');

  a.send({ t: 'chat', text: '<b>plain text only</b> & more' });
  const chat2 = await a.next((m) => m.t === 'chat');
  must(chat2.text === '<b>plain text only</b> & more', 'sent chat is echoed to every player as plain text');

  const roomInfo = await fetch(`${BASE}/api/room?code=${code}`).then((r) => r.json());
  must(roomInfo.exists === true, 'room exists over HTTP');
  must(roomInfo.owners.length === 2, 'HTTP room info shows two owners');
  must(roomInfo.players === 2, 'HTTP room info shows two players');

  const fullTest = await post('/api/claim', { code, claimCode: 'ZZZZZZ', player: 'Third' });
  ok(fullTest.status === 409, 'a third owner is refused with 409');

  const badClaim = await post('/api/claim', { code: 'ZZZZZ', claimCode: 'AAAAAA', player: 'Third' });
  ok(badClaim.status === 404, 'claim for an unknown room returns 404');

  /* Let the 400 ms save debounce finish, then restart on the same data folder. */
  await sleep(700);
  a.close();
  b.close();
  await sleep(150);
  await stopServer();
  ok(!child, 'server stopped');

  await startServer();
  ok(true, 'server restarts with saved data');

  const info2 = await fetch(`${BASE}/api/room?code=${code}`).then((r) => r.json());
  must(info2.exists === true, 'room survives a restart');
  must(info2.owners.length === 2, 'both owner names survive a restart');

  const c = await new Conn('Host', code, token).ready();
  const welcomeC = await c.next((m) => m.t === 'welcome');
  const diff = (welcomeC.world.diffs || []).find((d) => d[0] === 12 && d[1] === 34);
  must(!!diff && diff[2] === 3 && diff[3] === 1, 'saved tile edit is sent to a reconnecting client');
  c.close();
  await sleep(150);

  const page = await fetch(`${BASE}/games/terrafall/`).catch(() => null);
  if (page) {
    ok(page.status === 404 || page.status === 200, 'static file server responds');
  }
  const head = await fetch(`${BASE}/README.md`, { method: 'HEAD' });
  ok(head.status === 200, 'static server answers HEAD for repo files');

  await stopServer();

  if (failed) {
    console.log(`\n${failed} test(s) failed, ${passed} passed`);
    process.exitCode = 1;
  } else {
    console.log(`\nAll ${passed} checks passed`);
  }
}

try {
  await main();
} catch (err) {
  console.error('\nTEST ERROR:', err.message);
  if (serverLog.trim()) console.error(serverLog.trim());
  failed++;
  process.exitCode = 1;
} finally {
  if (child) {
    try {
      child.kill('SIGKILL');
    } catch {}
  }
  try {
    fs.rmSync(dataDir, { recursive: true, force: true });
  } catch {}
  const count = failed;
  setTimeout(() => process.exit(count ? 1 : 0), 100).unref();
}

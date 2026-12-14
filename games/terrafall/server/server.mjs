#!/usr/bin/env node
/*
 * Terrafall shared-world server.
 *
 * One file, no npm packages. It does two jobs:
 *   1. Serves the static arcade site from the repo root.
 *   2. Relays a small shared world for one room of players.
 *
 * Rooms are saved as JSON on disk. Only tile edits are saved, not the whole
 * map, because every client can rebuild the same terrain from the room seed.
 *
 * Start:  node games/terrafall/server/server.mjs
 * Open:   http://localhost:8787/games/terrafall/
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const PORT = Number(process.env.PORT) || 8787;
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(import.meta.dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'rooms.json');
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no O, 0, I or 1
const MAX_CLIENTS = 8;
const MAX_FRAME = 64 * 1024;
const CLAIM_MS = 15 * 60 * 1000;

/* ------------------------------------------------------------------ rooms */

const rooms = new Map();
let saveTimer = null;
let dirty = false;

function makeCode(len) {
  let out = '';
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[crypto.randomBytes(1)[0] % CODE_ALPHABET.length];
  return out;
}

function makeToken() {
  return crypto.randomBytes(16).toString('hex');
}

function cleanText(value, max, fallback) {
  if (typeof value !== 'string') return fallback;
  const s = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
  return s || fallback;
}

function loadRooms() {
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    for (const [code, r] of Object.entries(raw.rooms || {})) {
      if (!r || typeof r !== 'object') continue;
      rooms.set(code, {
        code,
        name: cleanText(r.name, 40, 'Terrafall World'),
        seed: Number.isFinite(r.seed) ? r.seed | 0 : 1,
        owners: Array.isArray(r.owners)
          ? r.owners
              .filter((o) => o && typeof o.token === 'string')
              .slice(0, 2)
              .map((o) => ({ name: cleanText(o.name, 18, 'Owner'), token: o.token }))
          : [],
        diffs: r.diffs && typeof r.diffs === 'object' ? r.diffs : {},
        time: Number.isFinite(r.time) ? Math.max(0, Math.min(1, r.time)) : 0.3,
        created: Number.isFinite(r.created) ? r.created : Date.now(),
        clients: new Set(),
        claimCodes: new Map(),
      });
    }
    console.log(`loaded ${rooms.size} room(s) from ${DATA_FILE}`);
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn('could not read rooms:', err.message);
  }
}

function saveNowSync() {
  if (!dirty) return;
  dirty = false;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    const out = { rooms: {} };
    for (const [code, r] of rooms) {
      out.rooms[code] = {
        name: r.name,
        seed: r.seed,
        owners: r.owners.map((o) => ({ name: o.name, token: o.token })),
        diffs: r.diffs,
        time: r.time,
        created: r.created,
      };
    }
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(out));
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.error('save failed:', err.message);
  }
}

function scheduleSave() {
  dirty = true;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveNowSync();
  }, 400);
}

function roomSummary(room) {
  return {
    code: room.code,
    name: room.name,
    seed: room.seed,
    owners: room.owners.map((o) => o.name),
    players: room.clients.size,
  };
}

function playerList(room) {
  return [...room.clients].map((c) => ({ id: c.id, name: c.name, owner: c.owner }));
}

function broadcast(room, msg, except) {
  for (const c of room.clients) {
    if (c !== except) c.sendJSON(msg);
  }
}

function sendRoom(room) {
  broadcast(room, {
    t: 'room',
    name: room.name,
    owners: room.owners.map((o) => o.name),
    players: playerList(room),
  });
}

/* ------------------------------------------------------------------- http */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

function sendJSON(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, limit = 65536) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJSON(req) {
  const raw = await readBody(req);
  if (!raw) return {};
  return JSON.parse(raw);
}

function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad path');
    return;
  }
  if (rel === '/') rel = '/index.html';
  const abs = path.resolve(ROOT, '.' + rel);
  if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }
  let file = abs;
  try {
    let st = fs.statSync(file);
    if (st.isDirectory()) {
      file = path.join(file, 'index.html');
      st = fs.statSync(file);
    }
    if (!st.isFile()) throw new Error('not a file');
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const liveCode = type.startsWith('text/html') || type.startsWith('text/css') || type.includes('javascript');
    const headers = {
      'Content-Type': type,
      'Content-Length': st.size,
      'Cache-Control': liveCode ? 'no-cache' : 'public, max-age=300',
      'Access-Control-Allow-Origin': '*',
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const method = (req.method || 'GET').toUpperCase();
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  const pathname = url.pathname;

  /* CORS preflight for the API. */
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    });
    res.end();
    return;
  }

  if (pathname === '/api/create' && method === 'POST') {
    try {
      const body = await readJSON(req);
      const name = cleanText(body.name, 40, 'Terrafall World');
      const player = cleanText(body.player, 18, 'Host');
      let seed = Number(body.seed);
      if (!Number.isFinite(seed)) seed = crypto.randomBytes(4).readUInt32BE(0) % 2147483647;
      seed = Math.abs(Math.trunc(seed)) || 1;
      let code = makeCode(5);
      while (rooms.has(code)) code = makeCode(5);
      const token = makeToken();
      const room = {
        code,
        name,
        seed,
        owners: [{ name: player, token }],
        diffs: {},
        time: 0.3,
        created: Date.now(),
        clients: new Set(),
        claimCodes: new Map(),
      };
      rooms.set(code, room);
      scheduleSave();
      console.log(`room ${code} created by ${player} (seed ${seed})`);
      sendJSON(res, 200, { code, token, seed, room: roomSummary(room) });
    } catch (err) {
      sendJSON(res, 400, { error: 'bad request' });
    }
    return;
  }

  if (pathname === '/api/claim' && method === 'POST') {
    try {
      const body = await readJSON(req);
      const code = cleanText(body.code, 5, '').toUpperCase();
      const claimCode = cleanText(body.claimCode, 6, '').toUpperCase();
      const player = cleanText(body.player, 18, 'Co-owner');
      const room = rooms.get(code);
      if (!room) {
        sendJSON(res, 404, { error: 'room not found' });
        return;
      }
      if (room.owners.length >= 2) {
        sendJSON(res, 409, { error: 'this room already has two owners' });
        return;
      }
      const expires = room.claimCodes.get(claimCode);
      if (!expires || expires < Date.now()) {
        sendJSON(res, 404, { error: 'invite code is wrong or expired' });
        return;
      }
      room.claimCodes.delete(claimCode);
      const token = makeToken();
      room.owners.push({ name: player, token });
      scheduleSave();
      sendRoom(room);
      console.log(`room ${code} now has a second owner: ${player}`);
      sendJSON(res, 200, { token, code: room.code, name: room.name, seed: room.seed });
    } catch {
      sendJSON(res, 400, { error: 'bad request' });
    }
    return;
  }

  if (pathname === '/api/room' && (method === 'GET' || method === 'HEAD')) {
    const code = cleanText(url.searchParams.get('code') || '', 5, '').toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      sendJSON(res, 200, { exists: false });
      return;
    }
    sendJSON(res, 200, {
      exists: true,
      name: room.name,
      seed: room.seed,
      players: room.clients.size,
      owners: room.owners.map((o) => o.name),
    });
    return;
  }

  if (pathname.startsWith('/api/')) {
    sendJSON(res, 404, { error: 'unknown API route' });
    return;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD, OPTIONS' });
    res.end('Method not allowed');
    return;
  }
  serveStatic(req, res, pathname);
});

/* -------------------------------------------------------------- websocket */

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const OPEN = 1;

function frame(opcode, payload) {
  const len = payload.length;
  let head;
  if (len < 126) {
    head = Buffer.from([0x80 | opcode, len]);
  } else if (len < 65536) {
    head = Buffer.alloc(4);
    head[0] = 0x80 | opcode;
    head[1] = 126;
    head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.alloc(10);
    head[0] = 0x80 | opcode;
    head[1] = 127;
    head.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([head, payload]);
}

class WSClient {
  constructor(socket, room, name, owner) {
    this.socket = socket;
    this.room = room;
    this.name = name;
    this.owner = owner;
    this.id = crypto.randomBytes(4).toString('hex');
    this.alive = true;
    this.closed = false;
    this.buf = Buffer.alloc(0);
    this.fragOpcode = 0;
    this.fragBuf = [];
    this.playerWindow = { at: 0, n: 0 };
    this.timeWindow = { at: 0, n: 0 };

    socket.setNoDelay(true);
    socket.on('data', (chunk) => this.onData(chunk));
    socket.on('error', () => this.destroy());
    socket.on('close', () => this.cleanup());
  }

  sendRaw(buf) {
    if (this.closed) return;
    try {
      this.socket.write(buf);
    } catch {
      this.destroy();
    }
  }

  sendFrame(opcode, payload = Buffer.alloc(0)) {
    this.sendRaw(frame(opcode, Buffer.isBuffer(payload) ? payload : Buffer.from(payload)));
  }

  sendJSON(obj) {
    if (this.closed) return;
    let str;
    try {
      str = JSON.stringify(obj);
    } catch {
      return;
    }
    if (Buffer.byteLength(str) > MAX_FRAME) return;
    this.sendFrame(0x1, Buffer.from(str));
  }

  close(code = 1000, reason = '') {
    if (this.closed) return;
    const r = Buffer.from(String(reason).slice(0, 100));
    const payload = Buffer.alloc(2 + r.length);
    payload.writeUInt16BE(code, 0);
    r.copy(payload, 2);
    this.sendFrame(0x8, payload);
    this.closed = true;
    try {
      this.socket.end();
    } catch {}
    this.cleanup();
  }

  destroy() {
    try {
      this.socket.destroy();
    } catch {}
    this.cleanup();
  }

  cleanup() {
    if (this.removed) return;
    this.removed = true;
    this.closed = true;
    const room = this.room;
    if (room && room.clients.delete(this)) {
      broadcast(room, { t: 'leave', id: this.id });
    }
  }

  onData(chunk) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, chunk]) : chunk;
    if (this.buf.length > MAX_FRAME * 2) {
      this.close(1009, 'Too much data');
      return;
    }
    for (;;) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = (b[0] & 0x80) !== 0;
      const opcode = b[0] & 0x0f;
      const masked = (b[1] & 0x80) !== 0;
      let len = b[1] & 0x7f;
      let off = 2;
      if (len === 126) {
        if (b.length < 4) return;
        len = b.readUInt16BE(2);
        off = 4;
      } else if (len === 127) {
        if (b.length < 10) return;
        const big = b.readBigUInt64BE(2);
        if (big > BigInt(MAX_FRAME)) {
          this.close(1009, 'Frame too large');
          return;
        }
        len = Number(big);
        off = 10;
      }
      if (len > MAX_FRAME) {
        this.close(1009, 'Frame too large');
        return;
      }
      if (!masked) {
        this.close(1002, 'Client frames must be masked');
        return;
      }
      if (b.length < off + 4 + len) return;
      const mask = b.subarray(off, off + 4);
      off += 4;
      const payload = Buffer.allocUnsafe(len);
      for (let i = 0; i < len; i++) payload[i] = b[off + i] ^ mask[i & 3];
      this.buf = b.subarray(off + len);
      this.onFrame(fin, opcode, payload);
      if (this.closed) return;
    }
  }

  onFrame(fin, opcode, payload) {
    if (opcode === 0x8) {
      let code = 1000;
      let reason = '';
      if (payload.length >= 2) {
        code = payload.readUInt16BE(0);
        reason = payload.subarray(2).toString('utf8');
      }
      this.close(code, reason);
      return;
    }
    if (opcode === 0x9) {
      this.sendFrame(0xa, payload);
      return;
    }
    if (opcode === 0xa) {
      this.alive = true;
      return;
    }
    if (opcode === 0x1 || opcode === 0x2 || opcode === 0x0) {
      if (opcode !== 0x0) {
        this.fragOpcode = opcode;
        this.fragBuf = [];
      }
      this.fragBuf.push(payload);
      if (!fin) return;
      const total = Buffer.concat(this.fragBuf);
      this.fragBuf = [];
      if (this.fragOpcode === 0x1) this.onText(total.toString('utf8'));
      return;
    }
    /* Unknown opcode: ignore, as the spec allows. */
  }

  onText(text) {
    let msg;
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return;
    const room = this.room;

    switch (msg.t) {
      case 'tile': {
        const x = Number(msg.x);
        const y = Number(msg.y);
        const tile = Number(msg.tile);
        const wall = Number(msg.wall);
        if (![x, y, tile, wall].every(Number.isInteger)) return;
        if (x < 0 || x >= 4096 || y < 0 || y >= 4096) return;
        if (tile < 0 || tile > 255 || wall < 0 || wall > 255) return;
        room.diffs[`${x},${y}`] = [tile, wall];
        scheduleSave();
        broadcast(room, { t: 'tile', x, y, tile, wall, by: this.id }, this);
        return;
      }
      case 'player': {
        const now = Date.now();
        if (now - this.playerWindow.at > 1000) this.playerWindow = { at: now, n: 0 };
        this.playerWindow.n++;
        if (this.playerWindow.n > 25) return;
        const out = { t: 'player', id: this.id };
        for (const key of ['x', 'y', 'dir', 'hp', 'maxHp', 'name', 'color', 'item', 'anim']) {
          const v = msg[key];
          if (typeof v === 'number' && Number.isFinite(v)) out[key] = Math.round(v * 100) / 100;
          else if (typeof v === 'string') out[key] = cleanText(v, 40, '');
        }
        out.name = this.name;
        broadcast(room, out, this);
        return;
      }
      case 'chat': {
        const text = cleanText(msg.text, 160, '');
        if (!text) return;
        broadcast(room, { t: 'chat', id: this.id, name: this.name, text });
        return;
      }
      case 'time': {
        const value = Number(msg.value);
        if (!Number.isFinite(value)) return;
        const now = Date.now();
        if (now - this.timeWindow.at > 1000) this.timeWindow = { at: now, n: 0 };
        this.timeWindow.n++;
        if (this.timeWindow.n > 5) return;
        room.time = Math.max(0, Math.min(1, value));
        scheduleSave();
        broadcast(room, { t: 'time', value: room.time, by: this.id }, this);
        return;
      }
      case 'boss': {
        const out = { ...msg, t: 'boss', id: this.id, by: this.id };
        broadcast(room, out, this);
        return;
      }
      case 'claimCode': {
        if (!this.owner) return;
        if (room.owners.length >= 2) {
          this.sendJSON({ t: 'error', message: 'This server already has two owners.' });
          return;
        }
        const code = makeCode(6);
        room.claimCodes.set(code, Date.now() + CLAIM_MS);
        this.sendJSON({ t: 'claimCode', code, expires: Date.now() + CLAIM_MS });
        return;
      }
      case 'kick': {
        if (!this.owner) return;
        const targetId = cleanText(msg.id, 32, '');
        const target = [...room.clients].find((c) => c.id === targetId);
        if (!target || target === this) return;
        target.close(4001, 'Kicked');
        return;
      }
      case 'rename': {
        if (!this.owner) return;
        room.name = cleanText(msg.name, 40, room.name);
        scheduleSave();
        sendRoom(room);
        return;
      }
      case 'reset': {
        if (!this.owner) return;
        room.diffs = {};
        scheduleSave();
        broadcast(room, { t: 'reset' });
        console.log(`room ${room.code} world reset by ${this.name}`);
        return;
      }
      case 'ping': {
        this.sendJSON({ t: 'pong' });
        return;
      }
      default:
        return;
    }
  }
}

server.on('upgrade', (req, socket, head) => {
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    socket.destroy();
    return;
  }
  if (url.pathname !== '/ws') {
    socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const key = req.headers['sec-websocket-key'];
  if (!key || req.headers.upgrade?.toLowerCase() !== 'websocket') {
    socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const code = cleanText(url.searchParams.get('room') || '', 5, '').toUpperCase();
  const room = rooms.get(code);
  if (!room) {
    socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const token = cleanText(url.searchParams.get('token') || '', 80, '');
  const ownerRec = room.owners.find((o) => o.token === token);
  const owner = !!ownerRec;
  const name = cleanText(url.searchParams.get('name') || '', 18, 'Adventurer');

  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );
  if (head && head.length) socket.unshift(head);

  if (room.clients.size >= MAX_CLIENTS) {
    const tmp = new WSClient(socket, room, name, owner);
    tmp.close(4002, 'Room is full');
    return;
  }

  const client = new WSClient(socket, room, name, owner);
  room.clients.add(client);

  const diffs = Object.entries(room.diffs).map(([k, v]) => {
    const [x, y] = k.split(',').map(Number);
    return [x, y, v[0], v[1]];
  });

  client.sendJSON({
    t: 'welcome',
    id: client.id,
    name: client.name,
    owner: client.owner,
    room: {
      code: room.code,
      name: room.name,
      seed: room.seed,
      owners: room.owners.map((o) => o.name),
      players: playerList(room),
    },
    world: { diffs },
    time: room.time,
  });
  broadcast(room, { t: 'join', player: { id: client.id, name: client.name, owner: client.owner } }, client);
  console.log(`room ${room.code}: ${client.name}${owner ? ' (owner)' : ''} joined (${room.clients.size}/${MAX_CLIENTS})`);
});

/* ---------------------------------------------------------------- lifecycle */

setInterval(() => {
  for (const room of rooms.values()) {
    for (const c of [...room.clients]) {
      if (!c.alive) {
        c.destroy();
        continue;
      }
      c.alive = false;
      c.sendFrame(0x9, Buffer.from('t'));
    }
  }
}, 25000).unref();

function shutdown(sig) {
  console.log(`\n${sig}: saving and closing`);
  saveNowSync();
  try {
    server.close();
  } catch {}
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

loadRooms();
server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  Terrafall server is running');
  console.log(`  Game:   http://localhost:${PORT}/games/terrafall/`);
  console.log(`  Arcade: http://localhost:${PORT}/`);
  console.log(`  Data:   ${DATA_FILE}`);
  console.log('  Stop:   Ctrl+C');
  console.log('');
});

/* Terrafall — shared worlds.
   local: two tabs in one browser, no server, using BroadcastChannel + a tile log.
   online: the zero-dependency Node server in games/terrafall/server.
   The server stores the seed, world edits and the two owner keys. */
import { clamp, hash2, mulberry32 } from "./util.js";
import { itemIcon } from "./art.js";

const $ = (id) => document.getElementById(id);

export function roomFromCode(code) {
  let s = 0;
  const c = String(code || "").toUpperCase();
  for (let i = 0; i < c.length; i++) s = (s * 33 + c.charCodeAt(i)) >>> 0;
  return s || 12345;
}

export function makeCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 5; i++) s += letters[Math.floor(Math.random() * letters.length)];
  return s;
}

/* Direct play: two browsers talk to each other. A small public matchmaking
   service only swaps the connection details; the world data goes straight
   between the players, so there is no server to run and no localhost. */
const DIRECT_ID = "terrafall-d1-";
/* Several places host the helper. A school or work network that blocks one
   CDN still lets the game start. The last copy ships with the game itself,
   so the site alone is enough. */
const PEER_SOURCES = [
  "https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js",
  "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js",
  "vendor/peerjs.min.js",
];
let peerLibPromise = null;

function loadPeerLib() {
  if (typeof window !== "undefined" && window.Peer) return Promise.resolve(window.Peer);
  if (peerLibPromise) return peerLibPromise;
  peerLibPromise = new Promise((resolve, reject) => {
    let next = 0;
    let done = false;
    const finish = (err) => {
      if (done) return;
      done = true;
      if (err) { peerLibPromise = null; reject(err); return; }
      resolve(window.Peer);
    };
    const tryNext = () => {
      if (done) return;
      if (next >= PEER_SOURCES.length) {
        finish(new Error("The direct-play helper did not load. Check the internet connection, or use a room server."));
        return;
      }
      let src = PEER_SOURCES[next++];
      if (!/^https?:/i.test(src)) { try { src = new URL(src, document.baseURI).href; } catch (e) {} }
      const s = document.createElement("script");
      let over = false;
      const timer = setTimeout(() => {
        if (over) return;
        over = true;
        try { s.remove(); } catch (e) {}
        tryNext();
      }, 5000);
      s.src = src;
      s.async = true;
      s.onload = () => {
        clearTimeout(timer);
        if (window.Peer) finish();
        else if (!over) { over = true; tryNext(); }
      };
      s.onerror = () => {
        clearTimeout(timer);
        if (over) return;
        over = true;
        try { s.remove(); } catch (e) {}
        tryNext();
      };
      document.head.appendChild(s);
    };
    tryNext();
  });
  return peerLibPromise;
}

export function cleanServer(url) {
  let u = String(url || "").trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u) && !/^wss?:\/\//i.test(u)) u = "http://" + u;
  u = u.replace(/\/+$/, "");
  u = u.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:");
  return u;
}

function httpBase(wsUrl) {
  return wsUrl.replace(/^ws:/i, "http:").replace(/^wss:/i, "https:");
}

function colorFromName(name) {
  const h = roomFromCode(name || "wanderer") % 360;
  return `hsl(${h}, 45%, 55%)`;
}

export class Net {
  constructor(game) {
    this.game = game;
    this.mode = null;
    this.channel = null;
    this.ws = null;
    this.id = "p" + Math.random().toString(36).slice(2, 8);
    this.code = "";
    this.server = "";
    this.token = "";
    this.owner = false;
    this.connected = false;
    this.players = new Map();
    this.owners = [];
    this.time = 0.3;
    this.roomName = "";
    this.remote = new Map();
    this.lastPlayer = 0;
    this.lastTime = 0;
    this.pingTimer = null;
    this.retry = 0;
    this.leaving = false;
    this.localLogKey = "";
    /* direct (peer to peer) mode */
    this.peer = null;
    this.conns = new Map();
    this.hostConn = null;
    this.directOpening = false;
  }

  get isHost() {
    if (!this.connected) return false;
    if (this.mode === "direct") return this.owner;
    const ids = [...this.players.keys()];
    return ids.length === 0 || ids[0] === this.id;
  }

  localTime() { return this.game.dayTime; }

  /* ---------- local, same browser ---------- */
  startLocal(code, name) {
    this.stop();
    const c = String(code || makeCode()).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5) || makeCode();
    this.mode = "local";
    this.code = c;
    this.roomName = "Same-device world";
    this.id = "p" + Math.random().toString(36).slice(2, 8);
    this.connected = true;
    this.owner = true;
    this.owners = [name];
    this.players.clear();
    this.players.set(this.id, { id: this.id, name, owner: true });
    this.localLogKey = "terrafall.coop." + c + ".tiles";
    this.seed = roomFromCode(c);
    this.game.startMultiplayerWorld(this.seed, this.loadLocalLog(), null, c);

    try {
      this.channel = new BroadcastChannel("terrafall-" + c);
      this.channel.onmessage = (ev) => this.onLocal(ev.data);
    } catch (e) {
      this.game.toast("This browser cannot do local co-op. Use an online server.");
      this.connected = false;
      return;
    }
    this.sendLocal({ t: "hello", id: this.id, name, seed: this.seed });
    this.game.toast("Co-op room " + c + ". Open this page in a second tab to join.");
  }

  loadLocalLog() {
    try {
      const raw = localStorage.getItem(this.localLogKey);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  logLocalTile(x, y, tile, wall) {
    try {
      const arr = this.loadLocalLog();
      const key = x + "," + y;
      const rest = arr.filter((e) => e[0] + "," + e[1] !== key);
      rest.push([x, y, tile, wall]);
      localStorage.setItem(this.localLogKey, JSON.stringify(rest.slice(-3000)));
    } catch (e) {}
  }

  sendLocal(data) {
    if (!this.channel) return;
    try { this.channel.postMessage(data); } catch (e) {}
  }

  onLocal(d) {
    if (!d || !d.t) return;
    if (d.t === "hello" && d.id !== this.id) {
      this.players.set(d.id, { id: d.id, name: d.name, owner: false });
      this.sendLocal({ t: "welcome", id: this.id, name: this.game.local ? this.game.local.name : "Wanderer", seed: this.seed });
      this.game.ui.addChat("…", d.name + " joined the world.", true);
    } else if (d.t === "welcome" && d.id !== this.id) {
      if (!this.players.has(d.id)) this.players.set(d.id, { id: d.id, name: d.name, owner: false });
    } else if (d.t === "player" && d.id !== this.id) {
      this.updateRemote(d.id, d.name, d);
    } else if (d.t === "tile") {
      this.game.applyNetTile(d.x, d.y, d.tile, d.wall);
    } else if (d.t === "chest") {
      this.game.setNetChest(d.key, d.items);
    } else if (d.t === "chat" && d.id !== this.id) {
      this.game.ui.addChat(d.name, d.text);
    } else if (d.t === "time") {
      this.game.setNetTime(d.value);
    } else if (d.t === "leave" && d.id !== this.id) {
      this.removeRemote(d.id);
    } else if (d.t === "reset") {
      this.game.onNetReset();
    }
  }

  /* ---------- direct: no server, two devices ---------- */

  directError(err) {
    const t = err && err.type;
    if (t === "unavailable-id") return "That room code is busy. Try again.";
    if (t === "peer-unavailable") return "No open room with that code. Check the code, and ask the host to open the room first.";
    if (t === "network" || t === "server-error" || t === "socket-error") return "The matchmaking service did not answer. Check the internet connection.";
    if (t === "browser-incompatible") return "This browser cannot do direct play. Try Chrome, Edge or Firefox.";
    if (t === "webrtc") return "This network blocks direct connections. Use a room server instead.";
    return (err && err.message) || "Direct play failed.";
  }

  makeDirectCode() {
    return makeCode();
  }

  inviteLink(code = this.code) {
    let base = "";
    try {
      base = location.origin + location.pathname;
    } catch (e) { return ""; }
    return base + "?join=" + encodeURIComponent(code || "") + "&mode=direct";
  }

  /* Host a world. Shares the world you are in, or builds a new shared one. */
  async hostDirect(name) {
    this.stop();
    const Peer = await loadPeerLib();
    const g = this.game;
    this.mode = "direct";
    this.owner = true;
    this.leaving = false;
    this.id = "host-" + Math.random().toString(36).slice(2, 7);
    this.players.clear();
    this.players.set(this.id, { id: this.id, name, owner: true });
    this.owners = [name];
    this.conns.clear();
    this.hostConn = null;
    const sharing = !!(g.world && g.local && g.screen === "play");
    if (sharing) {
      this.seed = g.world.seed >>> 0;
      this.roomName = "Your world";
      g.multiplayer = true;
      g.sharedHostSave = true;
    } else {
      this.roomName = "Shared world";
      this.seed = roomFromCode(makeCode());
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      const code = this.makeDirectCode();
      const ok = await this.openDirectHost(Peer, code, name);
      if (!ok) continue;
      this.code = code;
      this.connected = true;
      if (!sharing) g.startMultiplayerWorld(this.seed, [], 0.38, code, true);
      this.roomName = sharing ? "Your world" : "Shared world";
      this.pingTimer = setInterval(() => this.send({ t: "ping" }), 20000);
      g.ui.updateNetBadge();
      g.ui.addChat("…", "Room " + code + " is open. Share the code or the invite link.", true);
      g.ui.toast(sharing ? "Sharing your world. Code " + code + "." : "New shared world. Code " + code + ".", "good");
      return code;
    }
    this.stop(false);
    throw new Error("Could not open a room. Check the internet connection and try again.");
  }

  openDirectHost(Peer, code, name) {
    return new Promise((resolve, reject) => {
      let peer;
      try { peer = new Peer(DIRECT_ID + code, { debug: 0 }); } catch (e) { reject(new Error("This browser cannot start the room.")); return; }
      this.peer = peer;
      this.directOpening = true;
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        this.directOpening = false;
        try { peer.destroy(); } catch (e) {}
        reject(new Error("The matchmaking service is slow. Try again."));
      }, 20000);
      peer.on("open", () => {
        if (settled) return;
        settled = true;
        this.directOpening = false;
        clearTimeout(timer);
        resolve(true);
      });
      peer.on("connection", (conn) => this.acceptDirect(conn));
      peer.on("error", (err) => {
        if (!settled) {
          settled = true;
          this.directOpening = false;
          clearTimeout(timer);
          try { peer.destroy(); } catch (e) {}
          if (this.peer === peer) this.peer = null;
          if (err && err.type === "unavailable-id") { resolve(false); return; }
          reject(new Error(this.directError(err)));
          return;
        }
        if (this.peer !== peer) return;
        this.game.toast(this.directError(err), "bad");
      });
      peer.on("disconnected", () => { if (this.peer === peer) { try { peer.reconnect(); } catch (e) {} } });
    });
  }

  acceptDirect(conn) {
    conn.on("open", () => {
      if (!this.owner || this.mode !== "direct") { try { conn.close(); } catch (e) {} return; }
      const id = conn.peer;
      this.conns.set(id, conn);
      const p = { id, name: (conn.metadata && conn.metadata.name) || "Friend", owner: false };
      this.players.set(id, p);
      const g = this.game;
      try {
        conn.send(JSON.stringify({
          t: "welcome",
          id,
          owner: false,
          room: {
            code: this.code,
            name: this.roomName,
            seed: this.seed,
            owners: this.owners.slice(),
            players: [...this.players.values()],
          },
          world: { diffs: [] },
          time: g.dayTime,
        }));
      } catch (e) {}
      this.sendDirectTiles(conn);
      this.sendDirectChests(conn);
      this.broadcastDirect({ t: "join", player: p }, id);
      g.ui.addChat("…", p.name + " joined the world.", true);
      g.toast(p.name + " joined the room.", "good");
      g.ui.updateNetBadge();
      g.ui.refreshPanel();
    });
    conn.on("data", (raw) => this.onDirect(raw, conn));
    conn.on("close", () => this.dropDirect(conn.peer));
    conn.on("error", () => this.dropDirect(conn.peer));
  }

  /* send the host's block edits to the new player, in small groups */
  sendDirectTiles(conn) {
    const list = this.game.world ? this.game.world.editList() : [];
    for (let i = 0; i < list.length; i += 300) {
      try { conn.send(JSON.stringify({ t: "tiles", list: list.slice(i, i + 300) })); } catch (e) { return; }
    }
  }

  /* every chest and what is in it, so a guest does not open an empty box */
  sendDirectChests(conn) {
    const list = this.game.world ? this.game.world.saveChests() : [];
    for (let i = 0; i < list.length; i += 25) {
      try { conn.send(JSON.stringify({ t: "chests", list: list.slice(i, i + 25) })); } catch (e) { return; }
    }
  }

  broadcastDirect(msg, exceptId) {
    let str;
    try { str = JSON.stringify(msg); } catch (e) { return; }
    for (const [id, c] of this.conns) {
      if (id === exceptId) continue;
      try { if (c.open) c.send(str); } catch (e) {}
    }
  }

  dropDirect(id) {
    if (!this.conns.has(id)) return;
    this.conns.delete(id);
    const p = this.players.get(id);
    this.players.delete(id);
    this.remote.delete(id);
    if (this.owner) this.broadcastDirect({ t: "leave", id });
    if (p) this.game.ui.addChat("…", p.name + " left.", true);
    this.game.ui.updateNetBadge();
    this.game.ui.refreshPanel();
  }

  /* Join a friend's world. No server, no localhost. */
  async joinDirect(rawCode, name) {
    this.stop();
    const code = String(rawCode || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
    if (code.length < 4) throw new Error("Type the 5-letter room code.");
    const Peer = await loadPeerLib();
    const g = this.game;
    this.mode = "direct";
    this.owner = false;
    this.leaving = false;
    this.code = code;
    this.conns.clear();
    this.players.clear();
    this.id = "p" + Math.random().toString(36).slice(2, 7);
    this.players.set(this.id, { id: this.id, name, owner: false });

    await new Promise((resolve, reject) => {
      let peer;
      try { peer = new Peer({ debug: 0 }); } catch (e) { reject(new Error("This browser cannot join a room.")); return; }
      this.peer = peer;
      this.directOpening = true;
      let settled = false;
      const finish = (err) => {
        if (settled) return;
        settled = true;
        this.directOpening = false;
        clearTimeout(timer);
        if (err) { this.stop(false); reject(err); } else resolve();
      };
      const timer = setTimeout(() => finish(new Error("No answer from the room. Check the code, and ask the host to keep the game open.")), 25000);
      peer.on("open", () => {
        if (settled) return;
        let conn;
        try { conn = peer.connect(DIRECT_ID + code, { reliable: true, metadata: { name } }); } catch (e) { finish(new Error("Could not open the link to the host.")); return; }
        this.hostConn = conn;
        this.conns.set(conn.peer, conn);
        conn.on("open", () => finish());
        conn.on("data", (raw) => this.onDirect(raw, conn));
        conn.on("close", () => this.onDirectClosed());
        conn.on("error", () => finish(new Error("The link to the host failed. Try again.")));
      });
      peer.on("error", (err) => finish(new Error(this.directError(err))));
      peer.on("disconnected", () => { if (this.peer === peer) { try { peer.reconnect(); } catch (e) {} } });
    });
    this.connected = true;
    g.ui.updateNetBadge();
  }

  onDirect(raw, conn) {
    let d;
    try { d = typeof raw === "string" ? JSON.parse(raw) : raw; } catch (e) { return; }
    if (!d || typeof d.t !== "string") return;
    const host = this.owner && this.mode === "direct";
    const sender = this.players.get(conn.peer);
    const g = this.game;

    if (d.t === "welcome") {
      if (host) return;
      if (d.id) {
        this.players.delete(this.id);
        this.id = d.id;
      }
      this.owner = !!d.owner;
      this.roomName = (d.room && d.room.name) || "Shared world";
      this.owners = (d.room && d.room.owners) || [];
      this.players.clear();
      this.players.set(this.id, { id: this.id, name: g.playerName || "Wanderer", owner: this.owner });
      for (const p of (d.room && d.room.players) || []) if (p.id !== this.id) this.players.set(p.id, p);
      const diffs = (d.world && d.world.diffs) || [];
      g.startMultiplayerWorld((d.room && d.room.seed) || roomFromCode(this.code), diffs, d.time, this.code, true);
      this.connected = true;
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => this.send({ t: "ping" }), 20000);
      g.ui.updateNetBadge();
      g.ui.addChat("…", "Joined room " + this.code + ".", true);
      return;
    }

    if (d.t === "tiles") {
      for (const e of d.list || []) g.applyNetTile(e[0], e[1], e[2], e[3]);
      return;
    }
    if (d.t === "chests") {
      if (!host) for (const row of d.list || []) if (Array.isArray(row)) g.setNetChest(row[0], row[1]);
      return;
    }
    if (d.t === "chest") {
      g.setNetChest(d.key, d.items);
      if (host) this.broadcastDirect(d, conn.peer);
      return;
    }
    if (d.t === "tile") {
      g.applyNetTile(d.x, d.y, d.tile, d.wall);
      if (host) this.broadcastDirect(d, conn.peer);
      return;
    }
    if (d.t === "player") {
      const name = (sender && sender.name) || d.name || "Friend";
      this.updateRemote(host ? conn.peer : d.id || conn.peer, name, d);
      if (host) this.broadcastDirect({ ...d, id: conn.peer, name }, conn.peer);
      return;
    }
    if (d.t === "chat") {
      const name = (sender && sender.name) || d.name || "Friend";
      g.ui.addChat(name, d.text);
      if (host) this.broadcastDirect({ t: "chat", name, text: d.text }, conn.peer);
      return;
    }
    if (d.t === "time") {
      if (host) this.broadcastDirect(d, conn.peer);
      else g.setNetTime(d.value);
      return;
    }
    if (d.t === "join") {
      if (d.player && !host) {
        this.players.set(d.player.id, d.player);
        g.ui.addChat("…", d.player.name + " joined.", true);
        g.ui.updateNetBadge();
        g.ui.refreshPanel();
      }
      return;
    }
    if (d.t === "leave") {
      if (d.id) {
        const p = this.players.get(d.id);
        this.players.delete(d.id);
        this.remote.delete(d.id);
        if (p && !host) g.ui.addChat("…", p.name + " left.", true);
        g.ui.updateNetBadge();
        g.ui.refreshPanel();
      }
      return;
    }
    if (d.t === "room") {
      this.owners = d.owners || this.owners;
      if (d.players) {
        this.players.clear();
        for (const p of d.players) this.players.set(p.id, p);
        for (const id of [...this.remote.keys()]) if (!this.players.has(id)) this.remote.delete(id);
      }
      g.ui.updateNetBadge();
      g.ui.refreshPanel();
      return;
    }
    if (d.t === "reset") {
      g.onNetReset();
      g.toast("The host reset the world.");
      return;
    }
  }

  onDirectClosed() {
    if (!this.connected && !this.mode) return;
    this.connected = false;
    this.remote.clear();
    this.game.toast("The room closed. The host left the game.", "bad");
    this.game.ui.updateNetBadge();
    this.game.ui.refreshPanel();
  }

  /* ---------- online ---------- */
  async createRoom(server, roomName, player, seed) {
    const base = httpBase(cleanServer(server));
    if (!base) throw new Error("Enter the server address first.");
    const res = await fetch(base + "/api/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: roomName || "Terrafall world", player, seed: seed || Math.floor(Math.random() * 1e9) }),
    });
    if (!res.ok) throw new Error("The server said no (" + res.status + "). Is the address right?");
    const data = await res.json();
    this.server = cleanServer(server);
    this.token = data.token;
    await this.connect(this.server, data.code, data.token, player);
    return data;
  }

  async joinRoom(server, code, player, token = "") {
    this.server = cleanServer(server);
    this.token = token;
    await this.connect(this.server, code.toUpperCase().trim(), token, player);
  }

  async claimOwner(server, code, claimCode, player) {
    const base = httpBase(cleanServer(server));
    const res = await fetch(base + "/api/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code.toUpperCase().trim(), claimCode: claimCode.toUpperCase().trim(), player }),
    });
    if (!res.ok) throw new Error(res.status === 409 ? "This room already has two owners." : "That invite code is not valid.");
    const data = await res.json();
    await this.joinRoom(server, code, player, data.token);
    return data;
  }

  async roomInfo(server, code) {
    const base = httpBase(cleanServer(server));
    const res = await fetch(base + "/api/room?code=" + encodeURIComponent(code.toUpperCase().trim()));
    if (!res.ok) throw new Error("Room not found on that server.");
    return res.json();
  }

  connect(server, code, token, name) {
    this.stop(false);
    this.mode = "online";
    this.code = code;
    this.server = server;
    this.token = token || "";
    this.leaving = false;
    return new Promise((resolve, reject) => {
      let url;
      try {
        url = cleanServer(server) + "/ws?room=" + encodeURIComponent(code) +
          "&name=" + encodeURIComponent(name.slice(0, 20)) +
          (token ? "&token=" + encodeURIComponent(token) : "");
      } catch (e) { reject(e); return; }
      let ws;
      try { ws = new WebSocket(url); } catch (e) { reject(e); return; }
      this.ws = ws;
      this.id = "?" + Math.random().toString(36).slice(2, 7);
      const timeout = setTimeout(() => { try { ws.close(); } catch (e) {} reject(new Error("The server did not answer.")); }, 8000);
      ws.onopen = () => { this.connected = true; this.retry = 0; };
      ws.onmessage = (ev) => {
        clearTimeout(timeout);
        let d;
        try { d = JSON.parse(ev.data); } catch (e) { return; }
        this.onOnline(d);
        if (d.t === "welcome") resolve(d);
      };
      ws.onerror = () => { clearTimeout(timeout); reject(new Error("Could not reach the server. Check the address and that it is running.")); };
      ws.onclose = (e) => {
        clearTimeout(timeout);
        this.connected = false;
        if (!this.leaving) {
          this.game.toast(e.code === 4001 ? "You were removed from the room." : "Connection lost.");
          this.game.ui.updateNetBadge();
          this.game.ui.refreshPanel();
        }
        reject(new Error(e.code === 4002 ? "The room is full." : "Connection closed."));
      };
    });
  }

  onOnline(d) {
    if (!d || !d.t) return;
    if (d.t === "welcome") {
      this.id = d.id;
      this.owner = !!d.owner;
      this.roomName = d.room ? d.room.name : "Terrafall world";
      this.owners = (d.room && d.room.owners) || [];
      this.players.clear();
      for (const p of (d.room && d.room.players) || []) this.players.set(p.id, p);
      const diffs = (d.world && d.world.diffs) || [];
      this.game.startMultiplayerWorld(d.room.seed, diffs, d.time, this.code, true);
      this.game.toast(this.owner ? "Room " + this.code + " · you are an owner." : "Joined room " + this.code + ".");
      this.game.ui.updateNetBadge();
      this.game.ui.addChat("…", "Connected to room " + this.code + ".", true);
      this.pingTimer = setInterval(() => this.send({ t: "ping" }), 20000);
    } else if (d.t === "join") {
      this.players.set(d.player.id, d.player);
      this.game.ui.addChat("…", d.player.name + " joined.", true);
      this.game.ui.updateNetBadge();
      this.game.ui.refreshPanel();
    } else if (d.t === "leave") {
      this.players.delete(d.id);
      this.removeRemote(d.id);
      this.game.ui.updateNetBadge();
      this.game.ui.refreshPanel();
    } else if (d.t === "room") {
      this.owners = d.owners || [];
      if (d.players) {
        this.players.clear();
        for (const p of d.players) this.players.set(p.id, p);
        for (const [id, r] of this.remote) if (!this.players.has(id)) this.remote.delete(id);
      }
      this.game.ui.updateNetBadge();
      this.game.ui.refreshPanel();
    } else if (d.t === "player" && d.id !== this.id) {
      this.updateRemote(d.id, d.name, d);
    } else if (d.t === "tile") {
      this.game.applyNetTile(d.x, d.y, d.tile, d.wall);
    } else if (d.t === "chest") {
      this.game.setNetChest(d.key, d.items);
    } else if (d.t === "chat") {
      this.game.ui.addChat(d.name, d.text);
    } else if (d.t === "time") {
      this.game.setNetTime(d.value);
    } else if (d.t === "reset") {
      this.game.onNetReset();
      this.game.ui.closePanel();
      this.game.toast("The owners reset the world.");
    } else if (d.t === "claimCode") {
      this.game.ui.onClaimCode(d.code, d.expires);
    } else if (d.t === "error") {
      this.game.toast(d.message || "Server error.");
    }
  }

  updateRemote(id, name, d) {
    const p = this.remote.get(id) || {
      id, name: name || "Wanderer", x: d.x, y: d.y, w: 13, h: 28,
      facing: 1, hp: 100, maxHp: 100, moving: false, isRemote: true,
      skin: "#d8a878", hair: "#4a2e1a", shirt: colorFromName(name),
      pants: "#3a4a5a", walkTime: 0, attackAnim: 0, onGround: true,
    };
    p.name = d.name || name || p.name;
    p.tx = Number(d.x) || 0;
    p.ty = Number(d.y) || 0;
    p.facing = d.dir || 1;
    p.hp = Number(d.hp) || p.hp;
    p.maxHp = Number(d.maxHp) || p.maxHp;
    p.moving = !!d.anim && d.moving !== false;
    p.heldIcon = d.item ? itemIcon(d.item) : null;
    p.shirt = colorFromName(p.name);
    if (p.x === undefined) { p.x = p.tx; p.y = p.ty; }
    this.remote.set(id, p);
  }

  removeRemote(id) {
    this.remote.delete(id);
  }

  send(data) {
    if (this.mode === "local") { this.sendLocal(data); return; }
    if (this.mode === "direct") {
      if (this.owner && data && data.t === "chat" && !data.name) data = { ...data, name: this.game.playerName || "Host" };
      let str;
      try { str = JSON.stringify(data); } catch (e) { return; }
      if (this.owner) {
        for (const c of this.conns.values()) { try { if (c.open) c.send(str); } catch (e) {} }
      } else if (this.hostConn && this.hostConn.open) {
        try { this.hostConn.send(str); } catch (e) {}
      }
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try { this.ws.send(JSON.stringify(data)); } catch (e) {}
    }
  }

  sendTile(x, y, tile, wall) {
    if (!this.connected) return;
    if (this.mode === "local") this.logLocalTile(x, y, tile, wall);
    this.send({ t: "tile", x, y, tile, wall });
  }

  /* one chest changed: tell the others so every player sees the same box */
  sendChest(key, items) {
    if (!this.connected || typeof key !== "string" || !Array.isArray(items)) return;
    const clean = items.map((s) => (s && s.n > 0 ? { id: s.id, n: s.n } : null));
    this.send({ t: "chest", key, items: clean });
  }

  tick(dt) {
    for (const p of this.remote.values()) {
      if (p.tx === undefined) continue;
      p.x = p.x === undefined ? p.tx : p.x + (p.tx - p.x) * Math.min(1, dt * 12);
      p.y = p.y === undefined ? p.ty : p.y + (p.ty - p.y) * Math.min(1, dt * 12);
      if (p.moving) p.walkTime = (p.walkTime || 0) + dt;
    }
  }

  sendPlayer(p, now) {
    if (!this.connected || !p) return;
    if (now - this.lastPlayer < 90) return;
    this.lastPlayer = now;
    this.send({ t: "player", ...p.netState() });
  }

  sendTime(value, now) {
    if (!this.connected) return;
    if (now - this.lastTime < 5000) return;
    this.lastTime = now;
    this.send({ t: "time", value });
  }

  sendChat(text) {
    if (!this.connected) return;
    this.send({ t: "chat", text });
  }

  claimCode() { this.send({ t: "claimCode" }); }
  kick(id) {
    if (this.mode === "direct") {
      const c = this.conns.get(id);
      if (c) { try { c.close(); } catch (e) {} }
      return;
    }
    this.send({ t: "kick", id });
  }
  rename(name) { this.send({ t: "rename", name }); }
  resetWorld() {
    if (this.mode === "direct" && this.owner) {
      this.game.onNetReset();
      this.broadcastDirect({ t: "reset" });
      return;
    }
    this.send({ t: "reset" });
  }

  stop(notify = true) {
    this.leaving = true;
    if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; }
    for (const c of this.conns.values()) {
      try { c.removeAllListeners && c.removeAllListeners(); } catch (e) {}
      try { c.close(); } catch (e) {}
    }
    this.conns.clear();
    this.hostConn = null;
    if (this.peer) {
      const old = this.peer;
      this.peer = null;
      try { old.removeAllListeners && old.removeAllListeners(); } catch (e) {}
      try { old.destroy(); } catch (e) {}
    }
    if (this.channel) {
      if (notify) this.sendLocal({ t: "leave", id: this.id });
      try { this.channel.close(); } catch (e) {}
      this.channel = null;
    }
    if (this.ws) {
      /* detach first: a reconnect must not report the old socket as a lost connection */
      const old = this.ws;
      old.onopen = null;
      old.onmessage = null;
      old.onerror = null;
      old.onclose = null;
      try { old.close(); } catch (e) {}
      this.ws = null;
    }
    this.remote.clear();
    this.players.clear();
    this.owners = [];
    this.connected = false;
    this.owner = false;
    this.leaving = false;
    this.mode = null;
  }
}

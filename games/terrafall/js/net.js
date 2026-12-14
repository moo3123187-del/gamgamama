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
  }

  get isHost() {
    if (!this.connected) return false;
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
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try { this.ws.send(JSON.stringify(data)); } catch (e) {}
    }
  }

  sendTile(x, y, tile, wall) {
    if (!this.connected) return;
    if (this.mode === "local") this.logLocalTile(x, y, tile, wall);
    this.send({ t: "tile", x, y, tile, wall });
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
  kick(id) { this.send({ t: "kick", id }); }
  rename(name) { this.send({ t: "rename", name }); }
  resetWorld() { this.send({ t: "reset" }); }

  stop(notify = true) {
    this.leaving = true;
    if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; }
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

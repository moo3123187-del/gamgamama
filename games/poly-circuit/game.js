/* Poly Circuit — low-poly 3D time trial. Written for this site, no third-party code or art. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var cv = $('c'), ctx = cv.getContext('2d');
  var mmCv = $('mm'), mmCtx = mmCv.getContext('2d');
  var hud = $('hud'), lapEl = $('lap'), timeEl = $('time'), bestEl = $('best'), spdEl = $('spd');
  var menuEl = $('menu'), resultEl = $('result'), tracksEl = $('tracks');
  var countEl = $('count'), toastEl = $('toast'), hintEl = $('hintbar'), mmWrap = $('mm');

  var cw = 1180, ch = 737, dpr = 1;
  function resize() {
    var r = cv.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = Math.max(320, r.width); ch = Math.max(240, r.height);
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);

  /* ---------------- track data ---------------- */
  var TRACKS = [
    {
      id: 'ridge', name: 'Sunset Ridge', width: 16, seg: 14,
      sky: ['#2a1f4d', '#7c3f63', '#f0916c'], fog: [240, 150, 120], ground: ['#6b4a4f', '#3b2a36'],
      kerb: ['#f4f1ea', '#e04f4f'], road: [58, 60, 72], accent: '#f4a261',
      pts: [[0, -100, 0], [70, -105, 0], [125, -70, 2], [140, -10, 4], [115, 50, 5], [60, 70, 4], [20, 105, 2], [-40, 115, 0], [-95, 85, -2], [-125, 25, -4], [-120, -45, -2], [-80, -95, 0]]
    },
    {
      id: 'canyon', name: 'Canyon Loop', width: 14, seg: 14,
      sky: ['#101b33', '#204a63', '#f0b45c'], fog: [240, 190, 130], ground: ['#8a6a45', '#4a3524'],
      kerb: ['#f7f2e4', '#f08b2e'], road: [52, 52, 62], accent: '#f59e0b',
      pts: [[0, -80, 0], [55, -85, 3], [95, -55, 6], [100, -5, 8], [70, 20, 6], [95, 55, 2], [70, 90, -2], [10, 95, -4], [-30, 70, -2], [-15, 30, 0], [-55, 10, 2], [-95, 30, 0], [-105, -20, -3], [-80, -65, -1]]
    },
    {
      id: 'bay', name: 'Neon Bay', width: 19, seg: 15,
      sky: ['#050a1c', '#131a44', '#4c2c83'], fog: [70, 70, 150], ground: ['#1a2244', '#0a0f22'],
      kerb: ['#d9f2ff', '#38bdf8'], road: [40, 42, 56], accent: '#22d3ee',
      pts: [[0, -120, 0], [90, -125, 0], [160, -90, 0], [185, -20, 0], [160, 60, 0], [95, 95, 0], [95, 150, 0], [20, 175, 0], [-60, 155, 0], [-105, 100, 0], [-90, 40, 0], [-150, 0, 0], [-165, -70, 0], [-110, -120, 0]]
    }
  ];

  function catmull(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }

  function buildTrack(def) {
    var pts = def.pts, n = pts.length, S = [], i, k;
    for (i = 0; i < n; i++) {
      var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (k = 0; k < def.seg; k++) {
        var t = k / def.seg;
        S.push({ x: catmull(p0[0], p1[0], p2[0], p3[0], t), y: catmull(p0[2], p1[2], p2[2], p3[2], t), z: catmull(p0[1], p1[1], p2[1], p3[1], t) });
      }
    }
    var m = S.length, total = 0;
    for (i = 0; i < m; i++) {
      var a = S[i], b = S[(i + 1) % m];
      var tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1;
      a.tx = tx / tl; a.tz = tz / tl;
      a.nx = a.tz; a.nz = -a.tx;            /* right-hand normal in XZ */
      a.d = total; total += tl;
      a.i = i;
    }
    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (i = 0; i < m; i++) { minX = Math.min(minX, S[i].x); maxX = Math.max(maxX, S[i].x); minZ = Math.min(minZ, S[i].z); maxZ = Math.max(maxZ, S[i].z); }
    return {
      def: def, S: S, N: m, length: total, hw: def.width / 2,
      bounds: { minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ },
      best: readBest(def.id),
      scenery: makeScenery(def, S, m),
      gate: 0
    };
  }

  function makeScenery(def, S, m) {
    var out = [], seed = def.id.length * 977 + 13;
    function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
    for (var i = 0; i < m; i += 2) {
      for (var side = -1; side <= 1; side += 2) {
        if (rnd() > 0.55) continue;
        var off = (def.width / 2) + 7 + rnd() * 42;
        var s = S[i];
        var type = rnd();
        out.push({
          x: s.x + s.nx * off * side, z: s.z + s.nz * off * side, y: s.y - 0.2,
          t: type < 0.62 ? 'tree' : (type < 0.85 ? 'rock' : 'post'),
          h: 4 + rnd() * 6, r: 1.2 + rnd() * 1.6, i: i
        });
      }
    }
    return out;
  }

  function fmt(ms) {
    if (!ms || ms < 0) return '--';
    var s = ms / 1000, m = Math.floor(s / 60), r = s - m * 60;
    return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1);
  }
  function readBest(id) {
    try { var raw = localStorage.getItem('polyCircuit.' + id); return raw ? JSON.parse(raw) : { lap: 0, race: 0, speed: 0 }; }
    catch (e) { return { lap: 0, race: 0, speed: 0 }; }
  }
  function saveBest(id, obj) { try { localStorage.setItem('polyCircuit.' + id, JSON.stringify(obj)); } catch (e) {} }

  /* ---------------- rival racers (CPU bots) ---------------- */
  function trackPointAt(dist, lat, out) {
    var S = track.S, N = track.N, L = track.length;
    var pos = ((dist % L) + L) % L;
    var lo = 0, hi = N - 1, idx = 0;
    while (lo <= hi) { var mid = (lo + hi) >> 1; if (S[mid].d <= pos) { idx = mid; lo = mid + 1; } else hi = mid - 1; }
    var a = S[idx], b = S[(idx + 1) % N];
    var segLen = (idx === N - 1 ? L - a.d : b.d - a.d) || 1;
    var t = Math.max(0, Math.min(1, (pos - a.d) / segLen));
    var tx = a.tx + (b.tx - a.tx) * t, tz = a.tz + (b.tz - a.tz) * t;
    var tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    var nx = tz, nz = -tx;
    out = out || {};
    out.x = a.x + (b.x - a.x) * t + nx * lat;
    out.y = a.y + (b.y - a.y) * t;
    out.z = a.z + (b.z - a.z) * t + nz * lat;
    out.ang = Math.atan2(tx, tz);
    out.idx = idx;
    return out;
  }
  function cornerSlow(idx, look) {
    var S = track.S, N = track.N;
    var a = S[idx], b = S[(idx + (look || 10)) % N];
    var dot = Math.max(-1, Math.min(1, a.tx * b.tx + a.tz * b.tz));
    return Math.min(0.3, Math.acos(dot) * 0.5);
  }
  function playerProgress() {
    var S = track.S, N = track.N, L = track.length, a = S[car.idx], b = S[(car.idx + 1) % N];
    var segx = b.x - a.x, segz = b.z - a.z, segl = segx * segx + segz * segz || 1;
    var t = Math.max(0, Math.min(1, ((car.x - a.x) * segx + (car.z - a.z) * segz) / segl));
    var segLen = car.idx === N - 1 ? L - a.d : b.d - a.d;
    return Math.max(0, car.crossings) * L + a.d + t * segLen;
  }
  function placeRivals() {
    rivals = [];
    if (!track) return;
    var S = track.S, hw = track.hw;
    var d0 = S[2].d + (S[3].d - S[2].d) * 0.5;
    for (var i = 0; i < rivalsCount; i++) {
      var lane = (i % 2 === 0 ? -1 : 1) * hw * 0.42;
      var r = {
        name: RIVAL_NAMES[i], col: RIVAL_COLS[i], dark: RIVAL_DARK[i],
        total: d0 - 1.4 - i * 2.3, speed: 0, lat: lane, lane: lane,
        lineBias: (i - 1) * hw * 0.12, base: MAXV * (0.72 + 0.05 * i),
        phase: i * 2.1 + 0.7, idx: 2, x: 0, y: 0, z: 0, ang: 0,
        finished: false, time: 0
      };
      trackPointAt(r.total, r.lat, r);
      rivals.push(r);
    }
    if (posPill) posPill.style.display = rivals.length ? '' : 'none';
  }
  function updateRivals(dt) {
    if (!rivals.length) return;
    var L = track.length, hw = track.hw, raceNow = performance.now() - raceT0;
    var pTotal = playerProgress();
    for (var i = 0; i < rivals.length; i++) {
      var r = rivals[i];
      if (r.finished) {
        r.speed = Math.max(0, r.speed - 12 * dt);
        r.total += r.speed * dt * 0.3;
        r.lane += ((hw * 0.6 * (i % 2 === 0 ? -1 : 1)) - r.lane) * Math.min(1, dt * 2);
        r.lat += (r.lane - r.lat) * Math.min(1, dt * 2);
        trackPointAt(r.total, r.lat, r);
        continue;
      }
      var S = track.S, N = track.N;
      var pos = ((r.total % L) + L) % L;
      var idx = r.idx || 0;
      if (pos < S[idx].d - 0.001) idx = 0;
      for (var k = 0; k < 4; k++) {
        var nd = (idx + 1) % N, ndD = nd === 0 ? L : S[nd].d;
        if (pos >= ndD - 0.0001) idx = nd; else break;
      }
      r.idx = idx;
      var slow = cornerSlow(idx, 10);
      var rubber = Math.max(-0.1, Math.min(0.16, (pTotal - r.total) / 90));
      for (var j = 0; j < rivals.length; j++) {
        if (j === i) continue;
        var o = rivals[j];
        if (o.total > r.total && o.total - r.total < 4.5 && Math.abs(o.lat - r.lat) < 1.7) { rubber -= 0.08; break; }
      }
      var target = r.base * (1 - slow) * (1 + rubber);
      if (target > r.speed) r.speed = Math.min(target, r.speed + ACCEL * 0.85 * dt);
      else r.speed = Math.max(target, r.speed - BRAKE * 0.5 * dt);
      r.total += r.speed * dt;
      if (r.total >= RACE_LAPS * L) {
        r.total = RACE_LAPS * L; r.finished = true; r.time = raceNow; r.speed = Math.max(0, r.speed * 0.5);
      }
      var want = r.lineBias + Math.sin(r.total * 0.045 + r.phase) * hw * 0.22;
      var dxp = car.x - r.x, dzp = car.z - r.z, dp = Math.sqrt(dxp * dxp + dzp * dzp);
      if (dp < 6 && dp > 0.01) want += (r.lat >= 0 ? -1 : 1) * hw * 0.3 * (1 - dp / 6);
      want = Math.max(-(hw - 1.7), Math.min(hw - 1.7, want));
      r.lane += (want - r.lane) * Math.min(1, dt * 1.6);
      r.lat += (r.lane - r.lat) * Math.min(1, dt * 2.4);
      trackPointAt(r.total, r.lat, r);
    }
    /* soft contact between the player and a rival */
    for (var q = 0; q < rivals.length; q++) {
      var rv = rivals[q];
      var dx = car.x - rv.x, dz = car.z - rv.z, d2 = dx * dx + dz * dz;
      if (d2 < 4.41 && d2 > 0.0001) {
        var d = Math.sqrt(d2), nx = dx / d, nz = dz / d, push = 2.1 - d;
        car.x += nx * push * 0.8; car.z += nz * push * 0.8;
        var rel = (car.vx - Math.sin(rv.ang) * rv.speed) * nx + (car.vz - Math.cos(rv.ang) * rv.speed) * nz;
        if (rel < 0) {
          car.vx -= nx * rel * 0.55; car.vz -= nz * rel * 0.55;
          if (!rv.finished) rv.speed = Math.max(0, rv.speed - Math.min(4, -rel * 0.25));
          shake = Math.min(1, shake + 0.18);
        }
      }
    }
  }
  function standings() {
    var list = [{ name: 'You', you: true, col: '#ef3b52', finished: playerFinished, time: playerTime, prog: playerProgress() }];
    if (playerFinished) list[0].prog = Infinity;
    for (var i = 0; i < rivals.length; i++) {
      var r = rivals[i];
      list.push({ name: r.name, you: false, col: '#' + ('000000' + r.col.toString(16)).slice(-6), finished: r.finished, time: r.time, prog: r.finished ? Infinity : r.total });
    }
    list.sort(function (a, b) {
      if (a.finished && b.finished) return a.time - b.time;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.prog - a.prog;
    });
    for (var k = 0; k < list.length; k++) list[k].place = k + 1;
    return list;
  }
  function playerPlace() {
    var st = standings();
    for (var i = 0; i < st.length; i++) if (st[i].you) return st[i].place;
    return 1;
  }
  function ordinal(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }

  /* ---------------- state ---------------- */
  var track = null, sel = 0;
  var cam = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 1, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0 };
  var car = { x: 0, y: 0, z: 0, ang: 0, vx: 0, vz: 0, speed: 0, lat: 0, idx: 0, lap: 1, crossings: 0, offroad: false, drift: 0 };
  var mode = 'menu';             /* menu | countdown | race | done */
  var raceT0 = 0, lapT0 = 0, bestLap = 0, topSpeed = 0, lastLap = 0;
  var countStart = 0, shake = 0, particles = [], dustT = 0, msgT = 0;
  var input = { gas: false, brake: false, left: false, right: false, drift: false };
  var muted = false;
  try { muted = localStorage.getItem('polyCircuit.mute') === '1'; } catch (e) {}

  var MAXV = 35, ACCEL = 24, BRAKE = 42, RACE_LAPS = 3;
  var RIVAL_NAMES = ['Vega', 'Rook', 'Juno', 'Kite'];
  var RIVAL_COLS = [0x35d6ff, 0xffd166, 0xb388ff, 0x5fe08a];
  var RIVAL_DARK = [0xdff7ff, 0xfff1c2, 0xe8dcff, 0xd8ffe4];
  var rivals = [], rivalsCount = 3, playerFinished = false, playerTime = 0;
  var posEl = $('pos'), posPill = $('posPill');
  try {
    var rvRaw = localStorage.getItem('polyCircuit.rivals');
    if (rvRaw != null && isFinite(parseInt(rvRaw, 10))) rivalsCount = Math.max(0, Math.min(3, parseInt(rvRaw, 10)));
  } catch (e) {}

  /* ---------------- audio ---------------- */
  var actx = null, engine = null, engGain = null;
  function initSound() {
    if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { actx = new AC(); } catch (e) { return; }
    engine = actx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 60;
    var lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 780;
    engGain = actx.createGain(); engGain.gain.value = 0;
    engine.connect(lp); lp.connect(engGain); engGain.connect(actx.destination);
    engine.start();
  }
  function sound(speed, on) {
    if (!actx || !engGain) return;
    var t = actx.currentTime;
    var level = (on && !muted) ? 0.018 + 0.045 * Math.min(1, speed / MAXV) : 0;
    engGain.gain.setTargetAtTime(level, t, 0.08);
    engine.frequency.setTargetAtTime(58 + speed * 5.2, t, 0.07);
  }
  function beep(freq, dur, vol, type) {
    if (!actx || muted) return;
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'square'; o.frequency.value = freq;
    g.gain.value = vol || 0.05;
    o.connect(g); g.connect(actx.destination);
    var t = actx.currentTime;
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /* ---------------- rendering helpers ---------------- */
  var pools = [{ a: [], n: 0 }, { a: [], n: 0 }, { a: [], n: 0 }], pool = 0;
  function face(a, b, c, d, col) {
    var P = pools[pool];
    var f = P.a[P.n];
    if (!f) { f = P.a[P.n] = { p: [null, null, null, null], z: 0, col: '' }; }
    var pts = f.p;
    pts[0] = project(a); if (!pts[0]) return;
    pts[1] = project(b); if (!pts[1]) return;
    pts[2] = project(c); if (!pts[2]) return;
    pts[3] = d ? project(d) : null; if (d && !pts[3]) return;
    var z = pts[0].z;
    if (pts[1].z < z) z = pts[1].z;
    if (pts[2].z < z) z = pts[2].z;
    if (pts[3] && pts[3].z < z) z = pts[3].z;
    f.z = z;
    f.col = shade(col, z);
    f.count = d ? 4 : 3;
    P.n++;
  }

  function drawPool(index) {
    var P = pools[index];
    var list = P.a.slice(0, P.n);
    list.sort(function (a, b) { return b.z - a.z; });
    for (var f = 0; f < list.length; f++) {
      var fc = list[f], p = fc.p;
      ctx.fillStyle = fc.col;
      ctx.beginPath();
      ctx.moveTo(p[0].x, p[0].y);
      for (var k = 1; k < fc.count; k++) ctx.lineTo(p[k].x, p[k].y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = fc.col; ctx.lineWidth = 0.7; ctx.stroke();
    }
  }

  var near = 0.9, focal = 600;
  var projectScratch = { x: 0, y: 0, z: 0 };
  function project(p) {
    var dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
    var cz = dx * cam.fx + dy * cam.fy + dz * cam.fz;
    if (cz < near) return null;
    var cx = dx * cam.rx + dy * cam.ry + dz * cam.rz;
    var cy = dx * cam.ux + dy * cam.uy + dz * cam.uz;
    var o = { x: cw / 2 + cx * focal / cz, y: ch / 2 - cy * focal / cz, z: cz };
    return o;
  }

  var colorCache = Object.create(null);
  function shade(base, z) {
    var fog = Math.min(1, Math.max(0, (z - 40) / 220));
    var key = base + '|' + Math.round(fog * 12);
    var hit = colorCache[key];
    if (hit) return hit;
    var c = base, r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    var fc = track ? track.def.fog : [200, 200, 220];
    var q = Math.round(fog * 12) / 12;
    r = Math.round(r + (fc[0] - r) * q); g = Math.round(g + (fc[1] - g) * q); b = Math.round(b + (fc[2] - b) * q);
    return (colorCache[key] = 'rgb(' + r + ',' + g + ',' + b + ')');
  }

  function setCamera(pos, target) {
    var fx = target.x - pos.x, fy = target.y - pos.y, fz = target.z - pos.z;
    var fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    var rx = fz, ry = 0, rz = -fx;
    var rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    var ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx;
    cam.x = pos.x; cam.y = pos.y; cam.z = pos.z;
    cam.fx = fx; cam.fy = fy; cam.fz = fz;
    cam.rx = rx; cam.ry = ry; cam.rz = rz;
    cam.ux = ux; cam.uy = uy; cam.uz = uz;
    focal = (ch * 0.5) / Math.tan((50 + 14 * Math.min(1, Math.abs(car.speed) / MAXV)) * Math.PI / 360);
  }

  function box(cx, cy, cz, sx, sy, sz, col, ang, ox, oz) {
    /* axis-aligned box, rotated by ang around its own centre, offset by ox/oz (world) */
    var ca = Math.cos(ang), sa = Math.sin(ang);
    var hx = sx / 2, hy = sy / 2, hz = sz / 2;
    var v = [];
    for (var k = 0; k < 8; k++) {
      var lx = (k & 1) ? hx : -hx, ly = (k & 2) ? hy : -hy, lz = (k & 4) ? hz : -hz;
      v.push({ x: ox + cx + lx * ca + lz * sa, y: cy + ly, z: oz + cz - lx * sa + lz * ca });
    }
    var dark = mul(col, 0.72), side = mul(col, 0.86), top = col;
    face(v[0], v[1], v[3], v[2], dark);           /* back  (-z) */
    face(v[4], v[6], v[7], v[5], side);           /* front (+z) */
    face(v[0], v[4], v[5], v[1], side);           /* left  (-x) */
    face(v[2], v[3], v[7], v[6], side);           /* right (+x) */
    face(v[1], v[5], v[7], v[3], top);            /* top */
    face(v[0], v[2], v[6], v[4], dark);           /* bottom */
  }
  function mul(c, k) {
    var r = Math.min(255, Math.round(((c >> 16) & 255) * k));
    var g = Math.min(255, Math.round(((c >> 8) & 255) * k));
    var b = Math.min(255, Math.round((c & 255) * k));
    return (r << 16) | (g << 8) | b;
  }
  function drawCarShadow(px, py, pz, ang) {
    var s1 = 1.2, s2 = 2.35;
    var shx = Math.cos(ang) * s1, shz = -Math.sin(ang) * s1;
    var sp = [
      project({ x: px - shx, y: py + 0.02, z: pz - shz }),
      project({ x: px + Math.sin(ang) * s2, y: py + 0.02, z: pz + Math.cos(ang) * s2 }),
      project({ x: px + shx, y: py + 0.02, z: pz + shz }),
      project({ x: px - Math.sin(ang) * s2, y: py + 0.02, z: pz - Math.cos(ang) * s2 })
    ];
    if (sp[0] && sp[1] && sp[2] && sp[3]) {
      ctx.fillStyle = 'rgba(6,8,16,.45)';
      ctx.beginPath(); ctx.moveTo(sp[0].x, sp[0].y);
      for (var si = 1; si < 4; si++) ctx.lineTo(sp[si].x, sp[si].y);
      ctx.closePath(); ctx.fill();
    }
  }
  function drawCarModel(px, py, pz, ang, body, accent) {
    var fx = Math.sin(ang), fz = Math.cos(ang), rx = Math.cos(ang), rz = -Math.sin(ang);
    var dark = 0x0b0e16;
    function part(lx, ly, lz, sx, sy, sz, col) {
      box(0, py + ly, 0, sx, sy, sz, col, ang, px + rx * lx + fx * lz, pz + rz * lx + fz * lz);
    }
    /* tyres */
    part(-0.86, 0.34, 1.06, 0.32, 0.62, 0.84, dark);
    part(0.86, 0.34, 1.06, 0.32, 0.62, 0.84, dark);
    part(-0.86, 0.34, -1.06, 0.32, 0.66, 0.86, dark);
    part(0.86, 0.34, -1.06, 0.32, 0.66, 0.86, dark);
    /* body, nose, cabin, roof, rear wing */
    part(0, 0.5, 0, 1.72, 0.34, 3.45, body);
    part(0, 0.62, 1.5, 1.5, 0.18, 0.5, body);
    part(0, 0.82, -0.18, 1.36, 0.38, 1.5, 0x16203a);
    part(0, 1.02, -0.18, 1.12, 0.05, 1.15, 0x2b3a5e);
    part(0, 1.06, -1.62, 1.72, 0.09, 0.4, 0x101726);
    part(-0.58, 0.9, -1.6, 0.07, 0.28, 0.3, 0x101726);
    part(0.58, 0.9, -1.6, 0.07, 0.28, 0.3, 0x101726);
    /* racing stripe over bonnet and roof */
    part(0, 0.8, 1.25, 0.34, 0.04, 0.95, accent);
    part(0, 1.05, -0.2, 0.3, 0.03, 1.05, accent);
    /* lights */
    part(-0.5, 0.56, 1.76, 0.36, 0.11, 0.05, 0xfff3c4);
    part(0.5, 0.56, 1.76, 0.36, 0.11, 0.05, 0xfff3c4);
    part(-0.55, 0.58, -1.74, 0.38, 0.1, 0.05, 0xff3b30);
    part(0.55, 0.58, -1.74, 0.38, 0.1, 0.05, 0xff3b30);
  }

  /* ---------------- drawing the world ---------------- */
  function drawSky() {
    var g = ctx.createLinearGradient(0, 0, 0, ch);
    g.addColorStop(0, track.def.sky[0]);
    g.addColorStop(0.55, track.def.sky[1]);
    g.addColorStop(1, track.def.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
    /* sun */
    var sx = cw * 0.68, sy = ch * 0.34;
    var sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, ch * 0.42);
    sg.addColorStop(0, 'rgba(255,244,214,.95)');
    sg.addColorStop(0.12, 'rgba(255,206,150,.55)');
    sg.addColorStop(1, 'rgba(255,206,150,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, cw, ch);

    /* horizon from a far point at camera height */
    var far = project({ x: cam.x + cam.rx * 0 + (cam.fx / (Math.hypot(cam.fx, cam.fz) || 1)) * 4000, y: cam.y, z: cam.z + (cam.fz / (Math.hypot(cam.fx, cam.fz) || 1)) * 4000 });
    var horizon = far ? far.y : ch * 0.42;
    horizon = Math.max(ch * 0.18, Math.min(ch * 0.8, horizon));

    /* distant mountain silhouettes */
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, cw, Math.max(0, horizon)); ctx.clip();
    var ml = cw * 3.2, base = horizon + 4;
    var off = ((cam.x * 0.6 + cam.z * 0.35) % ml + ml) % ml;
    ctx.fillStyle = 'rgba(30,24,46,.55)';
    ctx.beginPath(); ctx.moveTo(-ml - off, base);
    for (var x = -ml - off; x <= cw + ml; x += 90) {
      var h = 30 + ((Math.sin(x * 0.013 + 1.7) + 1) * 46) + ((Math.sin(x * 0.031) + 1) * 16);
      ctx.lineTo(x + 45, base - h); ctx.lineTo(x + 90, base);
    }
    ctx.lineTo(cw + ml, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(18,16,32,.6)';
    ctx.beginPath(); ctx.moveTo(-ml - off * 1.6, base);
    for (var x2 = -ml - off * 1.6; x2 <= cw + ml; x2 += 70) {
      var h2 = 16 + ((Math.sin(x2 * 0.021 + 0.6) + 1) * 34);
      ctx.lineTo(x2 + 35, base - h2); ctx.lineTo(x2 + 70, base);
    }
    ctx.lineTo(cw + ml, base); ctx.closePath(); ctx.fill();
    ctx.restore();

    /* ground */
    var gg = ctx.createLinearGradient(0, horizon, 0, ch);
    gg.addColorStop(0, track.def.ground[0]);
    gg.addColorStop(1, track.def.ground[1]);
    ctx.fillStyle = gg; ctx.fillRect(0, horizon - 1, cw, ch - horizon + 1);
    ctx.fillStyle = 'rgba(255,255,255,.045)';
    ctx.fillRect(0, horizon - 1, cw, 2);
    return horizon;
  }

  function drawWorld() {
    var S = track.S, N = track.N, hw = track.hw;
    pool = 0; pools[0].n = 0; pools[2].n = 0;
    var baseY = car.y;
    /* road + kerbs */
    for (var i = 0; i < N; i++) {
      var a = S[i], b = S[(i + 1) % N];
      var dcx = a.x - cam.x, dcz = a.z - cam.z;
      if (dcx * dcx + dcz * dcz > 200 * 200) continue;      /* draw distance */
      var l1 = { x: a.x + a.nx * hw, y: a.y, z: a.z + a.nz * hw };
      var r1 = { x: a.x - a.nx * hw, y: a.y, z: a.z - a.nz * hw };
      var l2 = { x: b.x + b.nx * hw, y: b.y, z: b.z + b.nz * hw };
      var r2 = { x: b.x - b.nx * hw, y: b.y, z: b.z - b.nz * hw };
      var rd = track.def.road;
      var roadBase = (rd[0] << 16) | (rd[1] << 8) | rd[2];
      var col = (i % 8 < 4) ? roadBase : mul(roadBase, 0.9);
      /* dirt shoulder either side of the tarmac */
      var sh = track.hw + 5.5, sc2 = mul(parseInt(track.def.ground[1].slice(1), 16), 1.25);
      pool = 2;
      face(
        { x: a.x + a.nx * sh, y: a.y - 0.07, z: a.z + a.nz * sh },
        { x: b.x + b.nx * sh, y: b.y - 0.07, z: b.z + b.nz * sh },
        l2, l1, sc2
      );
      face(
        r1, r2,
        { x: b.x - b.nx * sh, y: b.y - 0.07, z: b.z - b.nz * sh },
        { x: a.x - a.nx * sh, y: a.y - 0.07, z: a.z - a.nz * sh },
        sc2
      );
      pool = 0;
      face(l1, l2, r2, r1, col);

      /* start / finish checkers */
      if (i === 0) {
        var blocks = 8, cw2 = (hw * 2) / blocks;
        for (var bq = 0; bq < blocks; bq++) {
          var t0 = bq / blocks, t1 = (bq + 1) / blocks;
          var p0 = { x: a.x + a.nx * (hw - bq * cw2), y: a.y + 0.02, z: a.z + a.nz * (hw - bq * cw2) };
          var p1 = { x: a.x + a.nx * (hw - (bq + 1) * cw2), y: a.y + 0.02, z: a.z + a.nz * (hw - (bq + 1) * cw2) };
          var p2 = { x: b.x + b.nx * (hw - (bq + 1) * cw2), y: b.y + 0.02, z: b.z + b.nz * (hw - (bq + 1) * cw2) };
          var p3 = { x: b.x + b.nx * (hw - bq * cw2), y: b.y + 0.02, z: b.z + b.nz * (hw - bq * cw2) };
          face(p0, p3, p2, p1, (bq % 2) ? 0x11131c : 0xf2f4ff);
        }
      }

      /* kerb walls with alternating colours */
      var kh = 1.0;
      var kc = (i % 4 < 2) ? track.def.kerb[0] : track.def.kerb[1];
      var kcNum = parseInt(kc.slice(1), 16);
      var wl1 = { x: l1.x, y: a.y, z: l1.z }, wl2 = { x: l2.x, y: b.y, z: l2.z };
      var wl1t = { x: l1.x, y: a.y + kh, z: l1.z }, wl2t = { x: l2.x, y: b.y + kh, z: l2.z };
      var wr1 = { x: r1.x, y: a.y, z: r1.z }, wr2 = { x: r2.x, y: b.y, z: r2.z };
      var wr1t = { x: r1.x, y: a.y + kh, z: r1.z }, wr2t = { x: r2.x, y: b.y + kh, z: r2.z };
      face(wl1, wl2, wl2t, wl1t, kcNum);
      face(wl1t, wl2t, wl2, wl1, kcNum);
      face(wr2, wr1, wr1t, wr2t, kcNum);
      face(wr1, wr2, wr2t, wr1t, kcNum);
    }

    /* scenery */
    var sc = track.scenery, maxD = 190 * 190;
    for (var s = 0; s < sc.length; s++) {
      var o = sc[s];
      var dx2 = o.x - cam.x, dz2 = o.z - cam.z;
      if (dx2 * dx2 + dz2 * dz2 > maxD) continue;
      if (o.t === 'tree') {
        var trunk = 0x4a3526, leaf = 0x2f7a4f;
        box(0, o.y + o.h * 0.18, 0, 0.9, o.h * 0.36, 0.9, trunk, 0, o.x, o.z);
        var y0 = o.y + o.h * 0.3, y1 = o.y + o.h, r = o.r;
        for (var q = 0; q < 5; q++) {
          var a1 = q / 5 * Math.PI * 2, a2 = (q + 1) / 5 * Math.PI * 2;
          face(
            { x: o.x + Math.cos(a1) * r, y: y0, z: o.z + Math.sin(a1) * r },
            { x: o.x, y: y1, z: o.z },
            { x: o.x + Math.cos(a2) * r, y: y0, z: o.z + Math.sin(a2) * r },
            null, mul(leaf, 0.75 + q * 0.06));
        }
      } else if (o.t === 'rock') {
        box(0, o.y + o.r * 0.6, 0, o.r * 2, o.r * 1.2, o.r * 1.7, 0x6b6470, 0.4, o.x, o.z);
      } else {
        box(0, o.y + 3.2, 0, 1.1, 6.4, 1.1, 0x2a3450, 0, o.x, o.z);
        box(0, o.y + 6.6, 0, 2.2, 0.5, 0.6, 0x9ad7ff, 0, o.x, o.z);
      }
    }

    /* start gate */
    var g0 = S[0], g1 = S[1];
    var gx = g0.x, gz = g0.z;
    box(0, g0.y + 3.2, 0, 1.1, 6.4, 1.1, 0x1b2440, 0, gx + g0.nx * (hw + 0.9), gz + g0.nz * (hw + 0.9));
    box(0, g0.y + 3.2, 0, 1.1, 6.4, 1.1, 0x1b2440, 0, gx - g0.nx * (hw + 0.9), gz - g0.nz * (hw + 0.9));
    var topA = { x: gx + g0.nx * (hw + 1.4), y: g0.y + 6.4, z: gz + g0.nz * (hw + 1.4) };
    var topB = { x: gx - g0.nx * (hw + 1.4), y: g0.y + 6.4, z: gz - g0.nz * (hw + 1.4) };
    var topA2 = { x: gx + g0.nx * (hw + 1.4), y: g0.y + 7.6, z: gz + g0.nz * (hw + 1.4) };
    var topB2 = { x: gx - g0.nx * (hw + 1.4), y: g0.y + 7.6, z: gz - g0.nz * (hw + 1.4) };
    face(topA, topB, topB2, topA2, parseInt(track.def.accent.slice(1), 16));
    face(topA2, topB2, topB, topA, parseInt(track.def.accent.slice(1), 16));

    /* shoulders first, then the track and scenery far to near */
    drawPool(2);
    drawPool(0);

    /* the cars always sit closest to the camera, so they get their own layer */
    pool = 1; pools[1].n = 0;
    drawCarShadow(car.x, car.y, car.z, car.ang);
    for (var rs = 0; rs < rivals.length; rs++) drawCarShadow(rivals[rs].x, rivals[rs].y, rivals[rs].z, rivals[rs].ang);
    for (var rc = 0; rc < rivals.length; rc++) {
      var rv = rivals[rc];
      drawCarModel(rv.x, rv.y, rv.z, rv.ang, rv.col, rv.dark);
    }
    drawCarModel(car.x, car.y, car.z, car.ang, 0xef3b52, 0xffd7de);
    drawPool(1);
    pool = 0;
  }

  function drawParticles() {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= 0.016;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * 0.016; p.y += p.vy * 0.016; p.z += p.vz * 0.016; p.vy += 0.4;
      var s = project(p);
      if (!s) continue;
      var r = Math.max(1, (p.size * focal) / (s.z * 40));
      ctx.globalAlpha = Math.min(0.5, p.life * 0.5);
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSpeedLines() {
    var t = Math.min(1, Math.max(0, (car.speed - 18) / (MAXV - 18)));
    if (t <= 0.02) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.09 * t) + ')';
    ctx.lineWidth = 1.6;
    for (var i = 0; i < 26; i++) {
      var a = (i / 26) * Math.PI * 2 + performance.now() * 0.0004;
      var r0 = Math.min(cw, ch) * (0.44 + (i % 3) * 0.05);
      var r1 = r0 + 40 + 90 * t;
      ctx.beginPath();
      ctx.moveTo(cw / 2 + Math.cos(a) * r0, ch / 2 + Math.sin(a) * r0);
      ctx.lineTo(cw / 2 + Math.cos(a) * r1, ch / 2 + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMinimap() {
    if (!track) return;
    var b = track.bounds, pad = 26, w = mmCv.width, h = mmCv.height;
    var sx = (w - pad * 2) / Math.max(1, b.maxX - b.minX), sz = (h - pad * 2) / Math.max(1, b.maxZ - b.minZ);
    var k = Math.min(sx, sz);
    var ox = pad + ((w - pad * 2) - (b.maxX - b.minX) * k) / 2 - b.minX * k;
    var oz = pad + ((h - pad * 2) - (b.maxZ - b.minZ) * k) / 2 - b.minZ * k;
    function mx(x) { return ox + x * k; }
    function mz(z) { return oz + z * k; }
    mmCtx.clearRect(0, 0, w, h);
    mmCtx.lineWidth = 12; mmCtx.strokeStyle = 'rgba(255,255,255,.14)'; mmCtx.lineJoin = 'round';
    mmCtx.beginPath();
    for (var i = 0; i < track.N; i++) {
      var s = track.S[i];
      if (i === 0) mmCtx.moveTo(mx(s.x), mz(s.z)); else mmCtx.lineTo(mx(s.x), mz(s.z));
    }
    mmCtx.closePath(); mmCtx.stroke();
    mmCtx.lineWidth = 3; mmCtx.strokeStyle = track.def.accent; mmCtx.stroke();
    var st = track.S[0];
    mmCtx.fillStyle = '#fff';
    mmCtx.fillRect(mx(st.x) - 3, mz(st.z) - 3, 6, 6);
    for (var ri = 0; ri < rivals.length; ri++) {
      var rv = rivals[ri];
      mmCtx.fillStyle = '#' + ('000000' + rv.col.toString(16)).slice(-6);
      mmCtx.beginPath(); mmCtx.arc(mx(rv.x), mz(rv.z), 4.4, 0, 6.283); mmCtx.fill();
      mmCtx.strokeStyle = 'rgba(255,255,255,.7)'; mmCtx.lineWidth = 1; mmCtx.stroke();
    }
    mmCtx.fillStyle = '#f04f6a';
    mmCtx.beginPath(); mmCtx.arc(mx(car.x), mz(car.z), 5.5, 0, 6.283); mmCtx.fill();
    mmCtx.strokeStyle = '#fff'; mmCtx.lineWidth = 1.5; mmCtx.stroke();
  }

  /* ---------------- physics ---------------- */
  function nearestIndex() {
    var best = car.idx, bd = Infinity, N = track.N, S = track.S;
    for (var k = -26; k <= 26; k++) {
      var i = (car.idx + k + N) % N;
      var dx = car.x - S[i].x, dz = car.z - S[i].z;
      var d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function update(dt) {
    if (mode !== 'race') { sound(car.speed, false); return; }
    var gas = input.gas, brake = input.brake, steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    var drifting = input.drift;

    /* heading */
    var speedAbs = Math.abs(car.speed);
    var turn = 1.45 * Math.min(1, speedAbs / 9) * (1 - 0.25 * Math.min(1, speedAbs / MAXV));
    car.ang += steer * turn * dt * (car.speed < -0.4 ? -1 : 1);

    /* basis after the turn */
    var fx = Math.sin(car.ang), fz = Math.cos(car.ang);
    var rx = Math.cos(car.ang), rz = -Math.sin(car.ang);
    var vf = car.vx * fx + car.vz * fz;
    var vl = car.vx * rx + car.vz * rz;

    var boost = 1;
    if (car.offroad) boost = 0.62;
    if (gas) vf += ACCEL * boost * dt;
    if (brake) vf -= (vf > 0 ? BRAKE : ACCEL * 0.7) * dt;
    if (drifting && vf > 0) vf -= 6 * dt;

    var drag = car.offroad ? 1.5 : 0.55;
    vf -= vf * drag * dt;
    var maxv = MAXV * (car.offroad ? 0.62 : 1);
    if (vf > maxv) vf -= (vf - maxv) * 3 * dt;
    if (vf < -MAXV * 0.35) vf = -MAXV * 0.35;

    /* lateral grip: low grip while drifting */
    var grip = drifting ? 1.6 : (car.offroad ? 3.2 : 7.5);
    vl -= vl * grip * dt;
    vl += steer * speedAbs * 0.42 * dt * (drifting ? 1.7 : 1);

    car.vx = fx * vf + rx * vl;
    car.vz = fz * vf + rz * vl;
    car.speed = vf;

    car.x += car.vx * dt;
    car.z += car.vz * dt;

    /* track position */
    var idx = nearestIndex();
    var prevIdx = car.idx;
    car.idx = idx;
    var S = track.S, a = S[idx], b = S[(idx + 1) % track.N];
    var segx = b.x - a.x, segz = b.z - a.z;
    var segl = segx * segx + segz * segz || 1;
    var t = ((car.x - a.x) * segx + (car.z - a.z) * segz) / segl;
    t = Math.max(0, Math.min(1, t));
    var py = a.y + (b.y - a.y) * t;
    car.y += (py - car.y) * Math.min(1, dt * 14);

    /* lateral offset from the centre line */
    var nx = a.nx, nz = a.nz;
    var lat = (car.x - a.x) * nx + (car.z - a.z) * nz;
    car.lat = lat;
    var limit = track.hw - 0.85;
    car.offroad = Math.abs(lat) > track.hw - 0.35;
    if (Math.abs(lat) > limit) {
      /* wall hit: push back and scrub speed */
      var over = Math.abs(lat) - limit;
      car.x -= nx * Math.sign(lat) * over;
      car.z -= nz * Math.sign(lat) * over;
      var vn = car.vx * nx + car.vz * nz;
      car.vx -= nx * vn * 1.6; car.vz -= nz * vn * 1.6;
      car.speed *= 0.82;
      shake = Math.min(1, shake + 0.35);
      car.lat = limit * Math.sign(lat);
    }

    updateRivals(dt);
    if (posEl) {
      var ptxt = rivals.length ? playerPlace() + '/' + (rivals.length + 1) : '—';
      if (posEl.textContent !== ptxt) posEl.textContent = ptxt;
    }

    /* lap crossings */
    if (prevIdx > track.N * 0.7 && idx < track.N * 0.3) {
      car.crossings++;
      var lapMs = performance.now() - lapT0;
      if (lapMs > 3000) {
        lastLap = lapMs;
        if (!bestLap || lapMs < bestLap) { bestLap = lapMs; }
      }
      lapT0 = performance.now();
      car.lap = car.crossings + 1;
      if (lapMs > 3000 && bestLap === lapMs) {
        bestEl.textContent = fmt(lapMs);
        toast('Best lap ' + fmt(lapMs));
      } else if (car.crossings < 3) {
        toast('Lap ' + (car.crossings + 1) + ' / 3');
      }
      if (car.crossings >= 3) { finishRace(); return; }
      beep(660, 0.12, 0.05, 'sine');
    } else if (prevIdx < track.N * 0.3 && idx > track.N * 0.7) {
      car.crossings = Math.max(0, car.crossings - 1);
      car.lap = car.crossings + 1;
    }

    /* dust */
    if ((car.offroad || drifting) && Math.abs(vf) > 8) {
      dustT -= dt;
      if (dustT <= 0) {
        dustT = 0.03;
        for (var p = 0; p < 2; p++) {
          particles.push({
            x: car.x - fx * 1.4 + (Math.random() - 0.5) * 1.6,
            y: car.y + 0.2,
            z: car.z - fz * 1.4 + (Math.random() - 0.5) * 1.6,
            vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 2,
            life: 0.5 + Math.random() * 0.4, size: 0.8 + Math.random(),
            col: car.offroad ? '#c9a97a' : '#cfd6e6'
          });
        }
      }
    }

    if (Math.abs(vf) > topSpeed) topSpeed = Math.abs(vf);
    spdEl.textContent = Math.round(Math.abs(vf) * 3.6);
    timeEl.textContent = fmt(performance.now() - raceT0);
    lapEl.textContent = Math.min(car.lap, 3) + '/3';
    sound(Math.abs(vf), true);
    shake = Math.max(0, shake - dt * 2.2);
  }

  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); msgT = 1.6; }

  /* ---------------- camera + main loop ---------------- */
  function updateCamera(dt) {
    var fwdX = Math.sin(car.ang), fwdZ = Math.cos(car.ang);
    var back = 9.8 + Math.min(2.4, Math.abs(car.speed) * 0.055);
    var h = 5.1;
    var tx = car.x - fwdX * back, tz = car.z - fwdZ * back, ty = car.y + h;
    var k = 1 - Math.exp(-dt * 7);
    if (mode === 'menu') k = 1;
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * k;
    var lookX = car.x + fwdX * 6, lookZ = car.z + fwdZ * 6, lookY = car.y + 1.5;
    if (shake > 0.01) {
      cam.x += (Math.random() - 0.5) * shake * 0.5;
      cam.y += (Math.random() - 0.5) * shake * 0.35;
    }
    var cp = { x: cam.x, y: cam.y, z: cam.z };
    setCamera(cp, { x: lookX, y: lookY, z: lookZ });
  }

  var last = 0, menuAngle = 0;
  function frame(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    if (mode === 'menu') {
      menuAngle += dt * 0.16;
      var st = track.S[0];
      setCamera(
        { x: st.x + Math.cos(menuAngle) * 36, y: st.y + 15, z: st.z + Math.sin(menuAngle) * 36 },
        { x: st.x, y: st.y + 1.5, z: st.z }
      );
    } else if (mode === 'countdown') {
      updateCamera(dt);
      var left = 3 - (performance.now() - countStart) / 1000;
      var label = left > 0 ? String(Math.ceil(left)) : 'GO';
      if (countEl.textContent !== label) {
        countEl.textContent = label;
        countEl.classList.remove('show'); void countEl.offsetWidth; countEl.classList.add('show');
      }
      if (left <= 0) {
        mode = 'race'; raceT0 = lapT0 = performance.now(); countEl.classList.remove('show');
        hintEl.classList.remove('on');
        setTimeout(function () { if (mode === 'race') hintEl.classList.remove('on'); }, 2600);
        beep(880, 0.18, 0.06, 'sine');
      }
      cam.x = car.x - Math.sin(car.ang) * 9.8; cam.z = car.z - Math.cos(car.ang) * 9.8; cam.y = car.y + 5.1;
    } else if (mode === 'race') {
      update(dt); updateCamera(dt);
    } else if (mode === 'done') {
      updateCamera(dt);
    }
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) toastEl.classList.remove('on'); }

    drawSky();
    drawWorld();
    drawParticles();
    drawSpeedLines();
    if (mode !== 'menu') drawMinimap();
    if (mode === 'race' || mode === 'countdown') { hud.classList.add('on'); mmWrap.classList.add('on'); }
    requestAnimationFrame(frame);
  }

  /* ---------------- race flow ---------------- */
  function placeCar() {
    var s = track.S[2];
    car.x = s.x; car.z = s.z; car.y = s.y;
    car.ang = Math.atan2(s.tx, s.tz);
    car.vx = 0; car.vz = 0; car.speed = 0;
    car.idx = 2; car.lap = 1; car.crossings = 0; car.lat = 0; car.offroad = false;
    bestLap = 0; topSpeed = 0; lastLap = 0; particles.length = 0;
    playerFinished = false; playerTime = 0;
    placeRivals();
    if (posEl) posEl.textContent = rivals.length ? '1/' + (rivals.length + 1) : '—';
    cam.x = car.x - Math.sin(car.ang) * 9.8; cam.y = car.y + 5.1; cam.z = car.z - Math.cos(car.ang) * 9.8;
  }

  function startRace() {
    initSound();
    menuEl.classList.add('hide'); resultEl.classList.add('hide');
    placeCar();
    mode = 'countdown'; countStart = performance.now(); countEl.classList.add('show');
    hud.classList.add('on'); mmWrap.classList.add('on');
    hintEl.classList.add('on');
    lapEl.textContent = '1/3'; timeEl.textContent = '0:00.0'; spdEl.textContent = '0';
    bestEl.textContent = track.best.lap ? fmt(track.best.lap) : '--';
    sound(0, true);
  }

  function finishRace() {
    mode = 'done';
    var time = performance.now() - raceT0;
    playerFinished = true; playerTime = time;
    var b = track.best;
    var newRecord = !b.race || time < b.race;
    if (newRecord) b.race = time;
    if (!b.lap || bestLap < b.lap) b.lap = bestLap;
    if (Math.abs(topSpeed) > b.speed) b.speed = Math.abs(topSpeed);
    saveBest(track.def.id, b);
    sound(0, false);

    var st = standings(), place = 1;
    for (var si = 0; si < st.length; si++) if (st[si].you) place = st[si].place;
    var medal, title;
    if (rivals.length) {
      medal = place === 1 ? '🥇' : place === 2 ? '🥈' : place === 3 ? '🥉' : '🏁';
      title = place === 1 ? 'Race winner' : place === 2 ? 'Runner-up' : place === 3 ? 'On the podium' : 'Finished';
    } else {
      /* solo time trial: medals by average speed style thresholds */
      var par = track.length * 3;
      var gold = par / 30, silver = par / 25;
      medal = time <= gold ? '🥇' : time <= silver ? '🥈' : '🥉';
      title = time <= gold ? 'Track master' : time <= silver ? 'Clean race' : 'Finished';
    }
    $('medalBig').textContent = medal;
    $('resKicker').textContent = newRecord ? 'New track record' : 'Race finished';
    $('resTitle').textContent = title;
    $('resTime').textContent = fmt(time);
    $('resPos').textContent = rivals.length ? ordinal(place) + ' of ' + (rivals.length + 1) : 'Solo run';
    $('resLap').textContent = fmt(bestLap || lastLap);
    $('resTop').textContent = Math.round(Math.abs(topSpeed) * 3.6) + ' km/h';
    $('resRecord').textContent = fmt(b.race);
    var sb = $('standings');
    if (sb) {
      sb.innerHTML = '';
      if (rivals.length) {
        st.forEach(function (s) {
          var row = document.createElement('div');
          row.className = 'strow' + (s.you ? ' you' : '');
          var dot = document.createElement('i'); dot.style.background = s.col; row.appendChild(dot);
          var pl = document.createElement('b'); pl.textContent = s.place; row.appendChild(pl);
          var nm = document.createElement('span'); nm.textContent = s.name; row.appendChild(nm);
          var tm = document.createElement('em'); tm.textContent = s.finished ? fmt(s.time) : 'still out'; row.appendChild(tm);
          sb.appendChild(row);
        });
        sb.classList.add('on');
      } else sb.classList.remove('on');
    }
    resultEl.classList.remove('hide');
    renderTracks();
  }

  function renderTracks() {
    tracksEl.innerHTML = '';
    TRACKS.forEach(function (t, i) {
      var best = readBest(t.id);
      var d = document.createElement('button');
      d.className = 'tcard' + (i === sel ? ' sel' : '');
      d.setAttribute('data-t', i);
      d.innerHTML = '<div class="bar"></div><div class="nm">' + t.name + '</div>' +
        '<div class="meta">' + Math.round(t.width) + ' m wide<br>' + (best.race ? 'Record ' + fmt(best.race) : 'No record yet') + '</div>' +
        '<div class="medal">' + (best.race ? '🏁' : '') + '</div>';
      d.onclick = function () { sel = i; renderTracks(); };
      tracksEl.appendChild(d);
    });
  }

  function selectTrack(i) {
    sel = i;
    track = buildTrack(TRACKS[i]);
    colorCache = Object.create(null);
    placeCar();
    mode = 'menu';
    renderTracks();
  }

  /* ---------------- input ---------------- */
  function key(e, down) {
    var k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') input.gas = down;
    else if (k === 'arrowdown' || k === 's') input.brake = down;
    else if (k === 'arrowleft' || k === 'a') input.left = down;
    else if (k === 'arrowright' || k === 'd') input.right = down;
    else if (k === ' ') { input.drift = down; e.preventDefault(); }
    else if (k === 'r' && down && mode !== 'menu') { startRace(); return; }
    else return;
    if (k.indexOf('arrow') === 0) e.preventDefault();
  }
  window.addEventListener('keydown', function (e) { key(e, true); });
  window.addEventListener('keyup', function (e) { key(e, false); });

  function hold(id, prop) {
    var el = $(id);
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); input[prop] = true; initSound(); });
    el.addEventListener('pointerup', function (e) { e.preventDefault(); input[prop] = false; });
    el.addEventListener('pointerleave', function () { input[prop] = false; });
    el.addEventListener('pointercancel', function () { input[prop] = false; });
  }
  hold('tl', 'left'); hold('tr', 'right'); hold('tg', 'gas'); hold('tb', 'drift');

  $('startBtn').onclick = startRace;
  $('againBtn').onclick = startRace;
  $('menuBtn').onclick = function () {
    resultEl.classList.add('hide'); menuEl.classList.remove('hide');
    mode = 'menu'; hud.classList.remove('on'); mmWrap.classList.remove('on');
    renderTracks();
  };
  var muteBtn = $('mute');
  function syncMute() { muteBtn.textContent = muted ? '🔇' : '♪'; }
  muteBtn.onclick = function () {
    muted = !muted; syncMute();
    try { localStorage.setItem('polyCircuit.mute', muted ? '1' : '0'); } catch (e) {}
    initSound(); sound(0, mode === 'race');
  };
  syncMute();

  document.addEventListener('visibilitychange', function () { if (document.hidden) sound(0, false); });

  /* ---------------- rivals menu ---------------- */
  var rivalBtns = $('rivalBtns');
  function renderRivalBtns() {
    if (!rivalBtns) return;
    var btns = rivalBtns.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('sel', +btns[i].getAttribute('data-n') === rivalsCount);
  }
  if (rivalBtns) {
    rivalBtns.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-n]') : null;
      if (!b) return;
      rivalsCount = Math.max(0, Math.min(3, parseInt(b.getAttribute('data-n'), 10) || 0));
      try { localStorage.setItem('polyCircuit.rivals', String(rivalsCount)); } catch (err) {}
      if (mode === 'menu') { placeCar(); placeRivals(); }
      renderRivalBtns();
    });
  }

  /* ---------------- boot ---------------- */
  resize();
  selectTrack(0);
  renderTracks();
  renderRivalBtns();
  window.__polyCircuit = {
    car: car,
    get track() { return track; },
    get mode() { return mode; },
    get rivals() { return rivals; },
    get place() { return playerPlace(); },
    get playerFinished() { return playerFinished; },
    setRivals: function (n) {
      rivalsCount = Math.max(0, Math.min(3, parseInt(n, 10) || 0));
      if (mode === 'menu') { placeCar(); placeRivals(); }
      renderRivalBtns();
    },
    restart: startRace,
    start: startRace,
    input: input
  };
  requestAnimationFrame(frame);
})();

/* Poly Circuit — low-poly 3D time trial. Written for this site, no third-party code or art. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var cv = $('c'), ctx = cv.getContext('2d');
  var mmCv = $('mm'), mmCtx = mmCv.getContext('2d');
  var hud = $('hud'), lapEl = $('lap'), timeEl = $('time'), bestEl = $('best'), spdEl = $('spd');
  var menuEl = $('menu'), resultEl = $('result'), tracksEl = $('tracks');
  var countEl = $('count'), toastEl = $('toast'), hintEl = $('hintbar'), mmWrap = $('mm'), skipEl = $('skipHint');
  var pauseEl = $('pause');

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
      sky: ['#1b1642', '#703360', '#f5946a'], fog: [244, 150, 118], ground: ['#6b4a4f', '#38283a'],
      kerb: ['#f6f2e8', '#e04f4f'], road: [58, 60, 74], accent: '#f4a261',
      sun: '#fff2cc', sunX: 0.7, sunY: 0.3, clouds: [255, 190, 160], night: false, ridge: ['#2a2148', '#191530'], lang: 'SUNSET RIDGE',
      pts: [[0, -100, 0], [70, -105, 0], [125, -70, 2], [140, -10, 4], [115, 50, 5], [60, 70, 4], [20, 105, 2], [-40, 115, 0], [-95, 85, -2], [-125, 25, -4], [-120, -45, -2], [-80, -95, 0]]
    },
    {
      id: 'canyon', name: 'Canyon Loop', width: 14, seg: 14,
      sky: ['#0f1c34', '#22506a', '#f2b45e'], fog: [240, 190, 130], ground: ['#8a6a45', '#472f26'],
      kerb: ['#f7f2e4', '#f08b2e'], road: [50, 52, 64], accent: '#f59e0b',
      sun: '#ffe3a8', sunX: 0.62, sunY: 0.36, clouds: [255, 214, 170], night: false, ridge: ['#3a3340', '#1c1a28'], lang: 'CANYON LOOP',
      pts: [[0, -80, 0], [55, -85, 3], [95, -55, 6], [100, -5, 8], [70, 20, 6], [95, 55, 2], [70, 90, -2], [10, 95, -4], [-30, 70, -2], [-15, 30, 0], [-55, 10, 2], [-95, 30, 0], [-105, -20, -3], [-80, -65, -1]]
    },
    {
      id: 'bay', name: 'Neon Bay', width: 19, seg: 15,
      sky: ['#040817', '#121a44', '#4b2b86'], fog: [80, 80, 160], ground: ['#161d3c', '#090d1f'],
      kerb: ['#d9f2ff', '#38bdf8'], road: [38, 40, 58], accent: '#22d3ee',
      sun: '#cfe9ff', sunX: 0.77, sunY: 0.23, clouds: [140, 150, 230], night: true, ridge: ['#1a2350', '#0b1030'], lang: 'NEON BAY',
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
    var tr = {
      def: def, S: S, N: m, length: total, hw: def.width / 2,
      bounds: { minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ },
      best: readBest(def.id),
      scenery: null, pads: []
    };
    /* boost pads on the straighter stretches */
    var pads = [], lastD = -1e9;
    for (i = 7; i < m - 8; i += 2) {
      var ok = true;
      for (k = 1; k <= 8; k++) {
        var sa = S[i], sb = S[(i + k) % m];
        if (sa.tx * sb.tx + sa.tz * sb.tz < 0.945) { ok = false; break; }
      }
      if (!ok) continue;
      if (S[i].d - lastD < total * 0.15) continue;
      var lat = (pads.length % 2 === 0 ? 0 : (pads.length % 4 === 1 ? -1 : 1) * def.width * 0.2);
      pads.push({
        i: i, x: S[i].x + S[i].nx * lat, y: S[i].y, z: S[i].z + S[i].nz * lat,
        tx: S[i].tx, tz: S[i].tz, nx: S[i].nx, nz: S[i].nz, hw: def.width / 2, cd: 0, flash: 0
      });
      lastD = S[i].d;
    }
    if (!pads.length) pads.push({ i: 4, x: S[4].x, y: S[4].y, z: S[4].z, tx: S[4].tx, tz: S[4].tz, nx: S[4].nx, nz: S[4].nz, hw: def.width / 2, cd: 0, flash: 0 });
    tr.pads = pads;
    tr.scenery = makeScenery(def, S, m);
    return tr;
  }

  function makeScenery(def, S, m) {
    var out = [], seed = def.id.length * 977 + 13;
    function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
    var hw = def.width / 2;
    for (var i = 0; i < m; i++) {
      var s = S[i];
      /* corner chevron boards on the outside of bends */
      if (i % 3 === 0 && i > 2 && i < m - 2) {
        var b = S[(i + 7) % m];
        var dot = Math.max(-1, Math.min(1, s.tx * b.tx + s.tz * b.tz));
        if (dot < 0.955) {
          var turn = s.tx * b.tz - s.tz * b.tx;
          var side = turn > 0 ? -1 : 1;
          out.push({ t: 'chevron', x: s.x + s.nx * (hw + 2.3) * side, z: s.z + s.nz * (hw + 2.3) * side, y: s.y, ang: Math.atan2(s.tx, s.tz), dir: turn > 0 ? 1 : -1 });
        }
      }
      if (i % 2 === 0) {
        for (var sd = -1; sd <= 1; sd += 2) {
          if (rnd() > 0.88) continue;
          var far = rnd() < 0.52;
          var off = hw + (far ? 12 + rnd() * 34 : 2.8 + rnd() * 6.5);
          var px = s.x + s.nx * off * sd, pz = s.z + s.nz * off * sd;
          var pick = rnd(), type;
          if (far) type = pick < 0.48 ? 'pine' : pick < 0.74 ? 'round' : pick < 0.9 ? 'rock' : 'lamp';
          else type = pick < 0.22 ? 'pine' : pick < 0.4 ? 'round' : pick < 0.55 ? 'rock' : pick < 0.69 ? 'flag' : pick < 0.81 ? 'tire' : pick < 0.91 ? 'lamp' : 'rock';
          out.push({
            t: type, x: px, z: pz, y: s.y - 0.05,
            h: (far ? 6.5 : 4.2) + rnd() * (far ? 7 : 3), r: (far ? 1.5 : 1.05) + rnd() * 1.15,
            ph: rnd() * 6.28, ang: rnd() * 6.28, sd: rnd() < 0.5 ? 0 : 3.14
          });
        }
      }
    }
    /* flags & grandstands near the start/finish straight */
    var st = S[0], se = S[m - 2];
    var standLat = hw + 9.5;
    out.push({ t: 'stand', x: st.x + st.nx * standLat, z: st.z + st.nz * standLat, y: st.y, ang: Math.atan2(st.tx, st.tz), side: 1 });
    out.push({ t: 'stand', x: se.x - se.nx * standLat, z: se.z - se.nz * standLat, y: se.y, ang: Math.atan2(se.tx, se.tz), side: -1 });
    /* billboards on long straights */
    var boards = 0;
    for (var j = 6; j < m - 6 && boards < 3; j += 6) {
      var a = S[j], c2 = S[(j + 8) % m];
      if (a.tx * c2.tx + a.tz * c2.tz > 0.985) {
        var bside = boards % 2 === 0 ? -1 : 1;
        out.push({ t: 'board', x: a.x + a.nx * (hw + 7.4) * bside, z: a.z + a.nz * (hw + 7.4) * bside, y: a.y, ang: Math.atan2(a.tx, a.tz), dir: bside, idx: boards });
        boards++;
        j += 13;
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
    var d0 = S[2].d;
    for (var i = 0; i < rivalsCount; i++) {
      var lane = (i % 2 === 0 ? 1 : -1) * hw * 0.44;
      var r = {
        name: RIVAL_NAMES[i], col: RIVAL_COLS[i], dark: RIVAL_DARK[i],
        total: d0 + 2.4 + i * 2.8, speed: 0, lat: lane, lane: lane,
        lineBias: (i - 1) * hw * 0.12, base: MAXV * (0.74 + 0.045 * i),
        phase: i * 2.1 + 0.7, idx: 2, x: 0, y: 0, z: 0, ang: 0,
        finished: false, time: 0, spin: i * 1.7, steer: 0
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
      var prevLat = r.lat;
      if (r.finished) {
        r.speed = Math.max(0, r.speed - 12 * dt);
        r.total += r.speed * dt * 0.3;
        r.lane += ((hw * 0.6 * (i % 2 === 0 ? -1 : 1)) - r.lane) * Math.min(1, dt * 2);
        r.lat += (r.lane - r.lat) * Math.min(1, dt * 2);
        trackPointAt(r.total, r.lat, r);
        r.spin += r.speed * dt * 0.9;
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
      r.steer = Math.max(-0.35, Math.min(0.35, (r.lat - prevLat) * 2.2));
      r.spin += r.speed * dt * 0.92;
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
          if (car.hitCd <= 0) { car.hitCd = 0.2; sparks(car.x + nx * 0.8, car.y + 0.5, car.z + nz * 0.8, 5, '#ffd166'); }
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
  var cam = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 1, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fov: 50 };
  var car = { x: 0, y: 0, z: 0, ang: 0, vx: 0, vz: 0, speed: 0, lat: 0, idx: 0, lap: 1, crossings: 0, offroad: false, drift: 0, drifting: false, driftT: 0, boost: 0, hitCd: 0, wallCd: 0, spin: 0, steer: 0, skidL: null, skidR: null };
  var mode = 'menu';             /* menu | countdown | race | done | pause */
  var prevMode = 'race';
  var raceT0 = 0, lapT0 = 0, bestLap = 0, topSpeed = 0, lastLap = 0;
  var countStart = 0, pauseT = 0, lastCount = '', goShow = 0, fovKick = 0;
  var shake = 0, particles = [], skids = [], dustT = 0, msgT = 0, exT = 0, lastPlace = 0;
  var padHits = 0, drifts = 0;
  var gateLights = 0, gateT = 0;
  var input = { gas: false, brake: false, left: false, right: false, drift: false };
  var muted = false;
  try { muted = localStorage.getItem('polyCircuit.mute') === '1'; } catch (e) {}

  var MAXV = 36, ACCEL = 26, BRAKE = 44, RACE_LAPS = 3;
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
  var actx = null, engine = null, engine2 = null, engGain = null, engGain2 = null, skidGain = null, musicGain = null;
  var musicNext = 0, musicStep = 0;
  function initSound() {
    if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { actx = new AC(); } catch (e) { return; }
    engine = actx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 60;
    var lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 820;
    engGain = actx.createGain(); engGain.gain.value = 0;
    engine.connect(lp); lp.connect(engGain); engGain.connect(actx.destination);
    engine.start();
    engine2 = actx.createOscillator(); engine2.type = 'square'; engine2.frequency.value = 61; engine2.detune.value = -9;
    var lp2 = actx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 380;
    engGain2 = actx.createGain(); engGain2.gain.value = 0;
    engine2.connect(lp2); lp2.connect(engGain2); engGain2.connect(actx.destination);
    engine2.start();
    /* tyre screech: looped noise through a band-pass */
    try {
      var len = Math.floor(actx.sampleRate * 1.2);
      var buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
      var bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1650; bp.Q.value = 1.4;
      skidGain = actx.createGain(); skidGain.gain.value = 0;
      src.connect(bp); bp.connect(skidGain); skidGain.connect(actx.destination);
      src.start();
    } catch (e) { skidGain = null; }
    try {
      musicGain = actx.createGain(); musicGain.gain.value = 0; musicGain.connect(actx.destination);
    } catch (e) { musicGain = null; }
  }
  function sound(speed, on, skid, boost) {
    if (!actx || !engGain) return;
    var t = actx.currentTime;
    var level = (on && !muted) ? 0.016 + 0.042 * Math.min(1, speed / MAXV) : 0;
    engGain.gain.setTargetAtTime(level, t, 0.08);
    engine.frequency.setTargetAtTime(56 + speed * 5.6 + (boost ? 26 : 0), t, 0.06);
    if (engGain2) {
      engGain2.gain.setTargetAtTime(level * 0.5, t, 0.09);
      engine2.frequency.setTargetAtTime(28 + speed * 2.7 + (boost ? 12 : 0), t, 0.07);
    }
    if (skidGain) skidGain.gain.setTargetAtTime((on && !muted && skid) ? 0.035 : 0, t, 0.05);
  }
  function tone(freq, dur, vol, type, dest, when) {
    if (!actx || muted) return;
    try {
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'square'; o.frequency.value = freq;
      var t = when || actx.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(dest || actx.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  }
  function beep(freq, dur, vol, type) { tone(freq, dur, vol, type || 'square'); }
  var BASS = [0, 0, 7, 0, 5, 5, 12, 5, 3, 3, 10, 3, 7, 7, 12, 10];
  var ARP = [0, 7, 12, 15, 12, 7, 10, 12, 15, 19, 15, 12, 7, 10, 12, 15];
  function updateMusic() {
    if (!actx || !musicGain) return;
    var want = (mode === 'countdown' || mode === 'race') && !muted;
    musicGain.gain.setTargetAtTime(want ? 0.55 : 0, actx.currentTime, 0.12);
    if (!want) { musicNext = 0; return; }
    var now = actx.currentTime;
    if (!musicNext || musicNext < now - 0.3) { musicNext = now + 0.04; musicStep = 0; }
    var step = 0.135;
    while (musicNext < now + 0.14) {
      var s = musicStep % 16, bar = Math.floor(musicStep / 16) % 4;
      var root = [55, 55, 65.4, 49][bar];
      var boost = car.boost > 0 ? 1.5 : 1;
      tone(root * Math.pow(2, BASS[s] / 12), 0.15, 0.07 * boost, 'triangle', musicGain, musicNext);
      if (s % 2 === 0) tone(220 * Math.pow(2, ARP[s] / 12) * (bar === 2 ? 1.5 : 1), 0.09, 0.022 * boost, 'square', musicGain, musicNext);
      musicNext += step;
      musicStep++;
    }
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
  function project(p) {
    var dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
    var cz = dx * cam.fx + dy * cam.fy + dz * cam.fz;
    if (cz < near) return null;
    var cx = dx * cam.rx + dy * cam.ry + dz * cam.rz;
    var cy = dx * cam.ux + dy * cam.uy + dz * cam.uz;
    return { x: cw / 2 + cx * focal / cz, y: ch / 2 - cy * focal / cz, z: cz };
  }

  var colorCache = Object.create(null);
  function shade(base, z) {
    var fog = Math.min(1, Math.max(0, (z - 45) / 190));
    var key = base + '|' + Math.round(fog * 14);
    var hit = colorCache[key];
    if (hit) return hit;
    var c = base, r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    var fc = track ? track.def.fog : [200, 200, 220];
    var q = Math.round(fog * 14) / 14;
    r = Math.round(r + (fc[0] - r) * q); g = Math.round(g + (fc[1] - g) * q); b = Math.round(b + (fc[2] - b) * q);
    return (colorCache[key] = 'rgb(' + r + ',' + g + ',' + b + ')');
  }

  function setCamera(pos, target, fovAdd) {
    var fx = target.x - pos.x, fy = target.y - pos.y, fz = target.z - pos.z;
    var fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    var rx = fz, ry = 0, rz = -fx;
    var rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    var ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx;
    cam.x = pos.x; cam.y = pos.y; cam.z = pos.z;
    cam.fx = fx; cam.fy = fy; cam.fz = fz;
    cam.rx = rx; cam.ry = ry; cam.rz = rz;
    cam.ux = ux; cam.uy = uy; cam.uz = uz;
    var speedFrac = Math.min(1, Math.abs(car.speed) / MAXV);
    var fov = 50 + 15 * speedFrac + (car.boost > 0 ? 7 : 0) - fovKick * 9 + (fovAdd || 0);
    cam.fov += (fov - cam.fov) * 0.25;
    focal = (ch * 0.5) / Math.tan(cam.fov * Math.PI / 360);
  }

  function mul(c, k) {
    var r = Math.min(255, Math.round(((c >> 16) & 255) * k));
    var g = Math.min(255, Math.round(((c >> 8) & 255) * k));
    var b = Math.min(255, Math.round((c & 255) * k));
    return (r << 16) | (g << 8) | b;
  }
  function hexNum(hex) { return parseInt(hex.slice(1), 16); }
  function lerpCol(a, b, k) {
    var ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    var br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return (Math.round(ar + (br - ar) * k) << 16) | (Math.round(ag + (bg - ag) * k) << 8) | Math.round(ab + (bb - ab) * k);
  }

  /* shaded box: top catches the light, sides mid, bottom dark */
  function box(cx, cy, cz, sx, sy, sz, col, ang, ox, oz) {
    var ca = Math.cos(ang), sa = Math.sin(ang);
    var hx = sx / 2, hy = sy / 2, hz = sz / 2;
    var v = [];
    for (var k = 0; k < 8; k++) {
      var lx = (k & 1) ? hx : -hx, ly = (k & 2) ? hy : -hy, lz = (k & 4) ? hz : -hz;
      v.push({ x: ox + cx + lx * ca + lz * sa, y: cy + ly, z: oz + cz - lx * sa + lz * ca });
    }
    face(v[0], v[1], v[3], v[2], mul(col, 0.68));   /* back  (-z) */
    face(v[4], v[6], v[7], v[5], mul(col, 0.93));   /* front (+z) */
    face(v[0], v[4], v[5], v[1], mul(col, 0.78));   /* left  (-x) */
    face(v[2], v[3], v[7], v[6], mul(col, 0.86));   /* right (+x) */
    face(v[1], v[5], v[7], v[3], mul(col, 1.1));    /* top */
    face(v[0], v[2], v[6], v[4], mul(col, 0.5));    /* bottom */
  }

  /* tapered box (frustum) in a car-local frame; bottom at ly, top at ly+h */
  function traceCar(px, py, pz, ang) {
    var fx = Math.sin(ang), fz = Math.cos(ang), rx = Math.cos(ang), rz = -Math.sin(ang);
    function W(lx, ly, lz) { return { x: px + rx * lx + fx * lz, y: py + ly, z: pz + rz * lx + fz * lz }; }
    return { px: px, py: py, pz: pz, ang: ang, fx: fx, fz: fz, rx: rx, rz: rz, W: W };
  }
  function lbox(c, lx, ly, lz, sx, sy, sz, col, yaw) {
    var w = c.W(lx, ly, lz);
    box(0, w.y, 0, sx, sy, sz, col, c.ang + (yaw || 0), w.x, w.z);
  }
  function ltaper(c, lx, ly, lz, bw, bd, tw, td, h, col, topOffZ) {
    topOffZ = topOffZ || 0;
    var bw2 = bw / 2, bd2 = bd / 2, tw2 = tw / 2, td2 = td / 2;
    var b0 = c.W(lx - bw2, ly, lz - bd2), b1 = c.W(lx + bw2, ly, lz - bd2), b2 = c.W(lx + bw2, ly, lz + bd2), b3 = c.W(lx - bw2, ly, lz + bd2);
    var ty = ly + h, tz = lz + topOffZ;
    var t0 = c.W(lx - tw2, ty, tz - td2), t1 = c.W(lx + tw2, ty, tz - td2), t2 = c.W(lx + tw2, ty, tz + td2), t3 = c.W(lx - tw2, ty, tz + td2);
    face(b0, b1, b2, b3, mul(col, 0.5));
    face(t0, t1, t2, t3, mul(col, 1.1));
    face(b0, b1, t1, t0, mul(col, 0.68));
    face(b3, b2, t2, t3, mul(col, 0.93));
    face(b0, b3, t3, t0, mul(col, 0.78));
    face(b1, b2, t2, t1, mul(col, 0.86));
  }
  /* faceted wheel: tyre ring + spinning hub cap */
  function wheelAt(c, lx, ly, lz, r, w, steer, spin, outer, rimCol) {
    var cs = Math.cos(steer), sn = Math.sin(steer);
    var N = 6, i;
    var A = [], B = [];
    for (i = 0; i < N; i++) {
      var a = (i / N) * Math.PI * 2;
      var roll = Math.cos(a) * r, up = Math.sin(a) * r;
      A.push(c.W(lx - cs * w / 2 + sn * roll, ly + up, lz + sn * w / 2 + cs * roll));
      B.push(c.W(lx + cs * w / 2 + sn * roll, ly + up, lz - sn * w / 2 + cs * roll));
    }
    var tyre = 0x0e1119;
    for (i = 0; i < N; i++) {
      var j = (i + 1) % N;
      face(A[i], A[j], B[j], B[i], mul(tyre, i % 2 ? 0.9 : 1.18));
    }
    /* outer cap: tyre wall */
    var cap = outer > 0 ? B : A;
    var cc = c.W(lx + cs * outer * (w / 2 + 0.015), ly, lz - sn * outer * (w / 2 + 0.015));
    for (i = 0; i < N; i++) face(cap[i], cap[(i + 1) % N], cc, null, tyre);
    /* hub: alternating wedges spin with the wheel */
    var hc = c.W(lx + cs * outer * (w / 2 + 0.035), ly, lz - sn * outer * (w / 2 + 0.035));
    var hr = r * 0.6;
    var hub = [];
    for (i = 0; i < N; i++) {
      var ha = (i / N) * Math.PI * 2 + spin;
      var hroll = Math.cos(ha) * hr, hup = Math.sin(ha) * hr;
      hub.push(c.W(lx + cs * outer * (w / 2 + 0.035) + sn * hroll, ly + hup, lz - sn * outer * (w / 2 + 0.035) + cs * hroll));
    }
    for (i = 0; i < N; i++) face(hub[i], hub[(i + 1) % N], hc, null, i % 2 ? rimCol : mul(rimCol, 0.62));
    face(hub[0], hub[2], hc, null, mul(rimCol, 0.5));
    face(hub[2], hub[4], hc, null, mul(rimCol, 0.5));
  }

  function drawCarShadow(px, py, pz, ang) {
    var s1 = 1.28, s2 = 2.4;
    var shx = Math.cos(ang) * s1, shz = -Math.sin(ang) * s1;
    var fwx = Math.sin(ang) * s2, fwz = Math.cos(ang) * s2;
    var sp = [
      project({ x: px - shx - fwx, y: py + 0.025, z: pz - shz - fwz }),
      project({ x: px + shx - fwx, y: py + 0.025, z: pz + shz - fwz }),
      project({ x: px + shx + fwx, y: py + 0.025, z: pz + shz + fwz }),
      project({ x: px - shx + fwx, y: py + 0.025, z: pz - shz + fwz })
    ];
    if (sp[0] && sp[1] && sp[2] && sp[3]) {
      ctx.fillStyle = 'rgba(4,6,14,.5)';
      ctx.beginPath(); ctx.moveTo(sp[0].x, sp[0].y);
      for (var si = 1; si < 4; si++) ctx.lineTo(sp[si].x, sp[si].y);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawCarModel(px, py, pz, ang, body, accent, opts) {
    opts = opts || {};
    var c = traceCar(px, py, pz, ang);
    var dark = 0x0d1018, glass = 0x1a2846, steel = 0xaab4c8;
    var steer = opts.steer || 0, spin = opts.spin || 0;
    /* wheels first so the body overlaps them cleanly */
    wheelAt(c, -0.9, 0.36, 1.08, 0.37, 0.34, steer, spin, -1, accent);
    wheelAt(c, 0.9, 0.36, 1.08, 0.37, 0.34, steer, spin, 1, accent);
    wheelAt(c, -0.9, 0.39, -1.06, 0.4, 0.38, 0, spin, -1, accent);
    wheelAt(c, 0.9, 0.39, -1.06, 0.4, 0.38, 0, spin, 1, accent);
    /* floor pan, skirts, main tub */
    lbox(c, 0, 0.33, 0.02, 1.62, 0.18, 3.44, dark);
    lbox(c, -0.91, 0.31, 0, 0.1, 0.14, 2.1, dark);
    lbox(c, 0.91, 0.31, 0, 0.1, 0.14, 2.1, dark);
    lbox(c, 0, 0.56, 0, 1.76, 0.34, 3.3, body);
    /* nose wedge + splitter + canards */
    ltaper(c, 0, 0.4, 1.86, 1.7, 0.56, 1.3, 0.28, 0.24, body, 0.06);
    lbox(c, 0, 0.3, 2.1, 1.86, 0.06, 0.34, dark);
    lbox(c, -0.93, 0.44, 1.9, 0.18, 0.05, 0.22, accent);
    lbox(c, 0.93, 0.44, 1.9, 0.18, 0.05, 0.22, accent);
    /* engine cover + hood scoop */
    lbox(c, 0, 0.755, 1.38, 1.34, 0.05, 0.86, mul(body, 0.92));
    lbox(c, 0, 0.83, 1.38, 0.42, 0.11, 0.4, dark);
    /* cabin: glass frustum + roof + pillars */
    ltaper(c, 0, 0.73, -0.24, 1.46, 1.66, 1.06, 1.04, 0.42, glass, -0.16);
    lbox(c, 0, 1.17, -0.44, 1.02, 0.055, 0.94, body);
    lbox(c, -0.68, 1.0, 0.2, 0.07, 0.32, 0.07, mul(body, 0.86));
    lbox(c, 0.68, 1.0, 0.2, 0.07, 0.32, 0.07, mul(body, 0.86));
    lbox(c, 0, 1.12, 0.06, 0.92, 0.05, 0.08, accent);
    /* mirrors */
    lbox(c, -0.96, 0.86, 0.5, 0.2, 0.09, 0.13, accent);
    lbox(c, 0.96, 0.86, 0.5, 0.2, 0.09, 0.13, accent);
    /* rear deck + spoiler */
    lbox(c, 0, 0.755, -1.38, 1.66, 0.06, 0.62, mul(body, 0.92));
    lbox(c, -0.58, 0.92, -1.52, 0.08, 0.3, 0.22, dark);
    lbox(c, 0.58, 0.92, -1.52, 0.08, 0.3, 0.22, dark);
    lbox(c, 0, 1.1, -1.58, 1.84, 0.075, 0.46, mul(body, 0.84));
    lbox(c, -0.93, 1.1, -1.58, 0.06, 0.22, 0.5, accent);
    lbox(c, 0.93, 1.1, -1.58, 0.06, 0.22, 0.5, accent);
    lbox(c, 0, 1.1, -1.83, 1.5, 0.05, 0.05, opts.brake ? 0xff3b30 : 0x8a1218);
    /* diffuser + exhausts */
    lbox(c, 0, 0.33, -1.76, 1.58, 0.13, 0.24, dark);
    lbox(c, -0.3, 0.44, -1.84, 0.13, 0.1, 0.12, steel);
    lbox(c, 0.3, 0.44, -1.84, 0.13, 0.1, 0.12, steel);
    /* racing stripes: twin over bonnet and roof */
    lbox(c, -0.17, 0.788, 1.32, 0.13, 0.025, 0.86, accent);
    lbox(c, 0.17, 0.788, 1.32, 0.13, 0.025, 0.86, accent);
    lbox(c, -0.17, 1.204, -0.44, 0.12, 0.025, 0.9, accent);
    lbox(c, 0.17, 1.204, -0.44, 0.12, 0.025, 0.9, accent);
    /* side accent blade */
    lbox(c, -0.895, 0.62, -0.1, 0.035, 0.08, 2.3, accent);
    lbox(c, 0.895, 0.62, -0.1, 0.035, 0.08, 2.3, accent);
    /* lights */
    lbox(c, -0.5, 0.57, 2.14, 0.4, 0.1, 0.06, 0xfff3c4);
    lbox(c, 0.5, 0.57, 2.14, 0.4, 0.1, 0.06, 0xfff3c4);
    lbox(c, -0.58, 0.68, -1.66, 0.44, 0.09, 0.05, opts.brake ? 0xff3b30 : 0xb3181c);
    lbox(c, 0.58, 0.68, -1.66, 0.44, 0.09, 0.05, opts.brake ? 0xff3b30 : 0xb3181c);
  }
  /* ---------------- drawing the world ---------------- */
  function drawSky(now) {
    var def = track.def;
    var g = ctx.createLinearGradient(0, 0, 0, ch);
    g.addColorStop(0, def.sky[0]);
    g.addColorStop(0.52, def.sky[1]);
    g.addColorStop(1, def.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
    var head = Math.atan2(cam.fx, cam.fz);
    /* stars for the night track */
    if (def.night) {
      for (var si = 0; si < 46; si++) {
        var sx0 = (((si * 137.5 - head * 70) % cw) + cw) % cw;
        var sy0 = (si * 53 % Math.floor(ch * 0.34)) + 8;
        var tw = 0.5 + 0.5 * Math.sin(now * 0.0018 + si * 1.7);
        ctx.fillStyle = 'rgba(210,230,255,' + (0.3 + 0.55 * tw) + ')';
        var ss = si % 3 === 0 ? 2.2 : 1.4;
        ctx.fillRect(sx0, sy0, ss, ss);
      }
    }
    /* sun / moon glow and disc */
    var sx = cw * def.sunX, sy = ch * def.sunY, sr = Math.min(cw, ch) * 0.3;
    var sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    sg.addColorStop(0, 'rgba(255,250,230,.98)');
    sg.addColorStop(0.1, def.night ? 'rgba(200,230,255,.7)' : 'rgba(255,220,170,.68)');
    sg.addColorStop(0.42, def.night ? 'rgba(120,140,255,.2)' : 'rgba(255,190,140,.2)');
    sg.addColorStop(1, 'rgba(255,180,130,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.beginPath(); ctx.arc(sx, sy, sr * 0.31, 0, 6.283); ctx.clip();
    var dg = ctx.createLinearGradient(0, sy - sr * 0.31, 0, sy + sr * 0.31);
    if (def.night) { dg.addColorStop(0, '#f4fbff'); dg.addColorStop(1, '#9fc6ff'); }
    else { dg.addColorStop(0, '#fff7d6'); dg.addColorStop(0.55, '#ffd08a'); dg.addColorStop(1, '#ff8a6a'); }
    ctx.fillStyle = dg; ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
    if (!def.night) {
      ctx.fillStyle = def.sky[1];
      for (var b = 0; b < 4; b++) {
        ctx.globalAlpha = 0.55 - b * 0.09;
        ctx.fillRect(sx - sr, sy + sr * 0.05 + b * sr * 0.08, sr * 2, 2 + b * 1.5);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    /* drifting clouds */
    var cl = def.clouds, ct = now * 0.00002;
    for (var ci = 0; ci < 7; ci++) {
      var cx0 = ((((ci * 0.173 + ct * (0.6 + ci * 0.07) - head * 0.11) % 1) + 1) % 1);
      var px = cx0 * (cw + 360) - 180;
      var py = ch * (0.08 + (ci % 4) * 0.07) + Math.sin(now * 0.0002 + ci) * 4;
      var cw0 = 96 + (ci * 53 % 90), ch0 = cw0 * 0.25;
      ctx.fillStyle = 'rgba(' + cl[0] + ',' + cl[1] + ',' + cl[2] + ',' + (def.night ? 0.09 : 0.18) + ')';
      ctx.beginPath();
      ctx.ellipse(px, py, cw0 * 0.6, ch0, 0, 0, 6.283);
      ctx.ellipse(px + cw0 * 0.32, py - ch0 * 0.32, cw0 * 0.34, ch0 * 0.9, 0, 0, 6.283);
      ctx.ellipse(px - cw0 * 0.34, py + ch0 * 0.12, cw0 * 0.3, ch0 * 0.65, 0, 0, 6.283);
      ctx.fill();
    }
    /* horizon */
    var far = project({ x: cam.x + (cam.fx / (Math.hypot(cam.fx, cam.fz) || 1)) * 4000, y: cam.y, z: cam.z + (cam.fz / (Math.hypot(cam.fx, cam.fz) || 1)) * 4000 });
    var horizon = far ? far.y : ch * 0.42;
    horizon = Math.max(ch * 0.14, Math.min(ch * 0.8, horizon));
    /* layered ridge silhouettes with heading parallax */
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, cw, Math.max(0, horizon)); ctx.clip();
    var rc = def.ridge;
    for (var layer = 0; layer < 2; layer++) {
      var step = layer ? 80 : 126, amp = layer ? 36 : 66;
      var off = (((head * (layer ? 190 : 110)) % step) + step) % step;
      ctx.fillStyle = layer ? rc[1] : rc[0];
      ctx.beginPath(); ctx.moveTo(-step, horizon + 4);
      for (var mx = -step - off; mx <= cw + step; mx += step) {
        var hh = amp * (0.44 + 0.32 * Math.sin((mx + off) * 0.011 + layer * 2.1) + 0.2 * Math.sin((mx + off) * 0.031 + layer));
        ctx.lineTo(mx + step * 0.5, horizon - hh);
        ctx.lineTo(mx + step, horizon + 4);
      }
      ctx.lineTo(cw + step, horizon + 4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    /* ground */
    var gg = ctx.createLinearGradient(0, horizon, 0, ch);
    gg.addColorStop(0, def.ground[0]);
    gg.addColorStop(1, def.ground[1]);
    ctx.fillStyle = gg; ctx.fillRect(0, horizon - 1, cw, ch - horizon + 1);
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    ctx.fillRect(0, horizon - 1, cw, 2);
    return horizon;
  }

  function coneY(x, y0, z, r, h, sides, col) {
    for (var k = 0; k < sides; k++) {
      var a1 = k / sides * Math.PI * 2, a2 = (k + 1) / sides * Math.PI * 2;
      face(
        { x: x + Math.cos(a1) * r, y: y0, z: z + Math.sin(a1) * r },
        { x: x, y: y0 + h, z: z },
        { x: x + Math.cos(a2) * r, y: y0, z: z + Math.sin(a2) * r },
        null, mul(col, k % 2 ? 0.86 : 1.02)
      );
    }
  }
  function coneDown(x, y0, z, r, h, sides, col) {
    for (var k = 0; k < sides; k++) {
      var a1 = k / sides * Math.PI * 2, a2 = (k + 1) / sides * Math.PI * 2;
      face(
        { x: x + Math.cos(a1) * r, y: y0, z: z + Math.sin(a1) * r },
        { x: x + Math.cos(a2) * r, y: y0, z: z + Math.sin(a2) * r },
        { x: x, y: y0 - h, z: z },
        null, mul(col, k % 2 ? 0.66 : 0.8)
      );
    }
  }

  var boardLabels = [];
  function drawSceneryItem(o, now) {
    var t = now * 0.001;
    if (o.t === 'pine') {
      var trunk = 0x4a3526;
      box(0, o.y + o.h * 0.2, 0, 0.5 + o.r * 0.12, o.h * 0.4, 0.5 + o.r * 0.12, trunk, 0, o.x, o.z);
      var leaf = track.def.night ? 0x1c5f5e : 0x2c7a4d;
      for (var q = 0; q < 3; q++) {
        var f = q / 3;
        coneY(o.x, o.y + o.h * 0.26 + f * o.h * 0.52, o.z, o.r * (1.05 - f * 0.68), o.h * 0.32, 6, mul(leaf, 0.86 + q * 0.11));
      }
    } else if (o.t === 'round') {
      box(0, o.y + o.h * 0.22, 0, 0.62, o.h * 0.44, 0.62, 0x5a3f2c, 0, o.x, o.z);
      var g1 = track.def.night ? 0x1f6b70 : 0x3a8f4f;
      coneY(o.x, o.y + o.h * 0.44, o.z, o.r * 1.15, o.h * 0.42, 6, g1);
      coneDown(o.x, o.y + o.h * 0.44, o.z, o.r * 1.15, o.h * 0.2, 6, g1);
      coneY(o.x + o.r * 0.42, o.y + o.h * 0.54, o.z - o.r * 0.2, o.r * 0.8, o.h * 0.36, 5, mul(g1, 1.12));
      coneDown(o.x + o.r * 0.42, o.y + o.h * 0.54, o.z - o.r * 0.2, o.r * 0.8, o.h * 0.18, 5, mul(g1, 0.9));
    } else if (o.t === 'rock') {
      var rk = track.def.night ? 0x3a4066 : 0x7d7788;
      box(0, o.y + o.r * 0.42, 0, o.r * 2.1, o.r * 0.85, o.r * 1.7, rk, o.ang, o.x, o.z);
      box(0, o.y + o.r * 0.9, 0, o.r * 1.15, o.r * 0.6, o.r * 1.0, mul(rk, 1.14), o.ang + 0.6, o.x + o.r * 0.25, o.z - o.r * 0.2);
    } else if (o.t === 'lamp') {
      box(0, o.y + 2.7, 0, 0.18, 5.4, 0.18, 0x232b40, 0, o.x, o.z);
      var lc = track.def.night ? 0x6ff2ff : 0xffe9a8;
      box(0, o.y + 5.45, 0, 0.62, 0.2, 0.62, lc, 0, o.x, o.z);
      box(0, o.y + 5.64, 0, 0.3, 0.1, 0.3, mul(lc, 0.7), 0, o.x, o.z);
    } else if (o.t === 'tire') {
      box(0, o.y + 0.3, 0, 1.15, 0.6, 1.15, 0x14161f, 0, o.x, o.z);
      box(0, o.y + 0.68, 0, 0.95, 0.26, 0.95, 0x191c27, 0, o.x, o.z);
      box(0, o.y + 0.84, 0, 0.86, 0.08, 0.86, hexNum(track.def.kerb[1]), 0, o.x, o.z);
    } else if (o.t === 'flag') {
      var fh = 4.2;
      box(0, o.y + fh / 2, 0, 0.1, fh, 0.1, 0xc8d2e6, 0, o.x, o.z);
      var dx = Math.cos(o.sd), dz = Math.sin(o.sd);
      var fx = -dz, fz = dx;
      var cols = [hexNum(track.def.accent), 0xf4f7ff];
      for (var s = 0; s < 4; s++) {
        var u0 = s * 0.55, u1 = u0 + 0.55;
        var w0 = Math.sin(t * 5 + o.ph + s * 1.15) * 0.22, w1 = Math.sin(t * 5 + o.ph + (s + 1) * 1.15) * 0.22;
        face(
          { x: o.x + dx * u0 + fx * w0, y: o.y + fh - 0.1, z: o.z + dz * u0 + fz * w0 },
          { x: o.x + dx * u1 + fx * w1, y: o.y + fh - 0.1, z: o.z + dz * u1 + fz * w1 },
          { x: o.x + dx * u1 + fx * w1, y: o.y + fh - 1.05, z: o.z + dz * u1 + fz * w1 },
          { x: o.x + dx * u0 + fx * w0, y: o.y + fh - 1.05, z: o.z + dz * u0 + fz * w0 },
          cols[s % 2]
        );
      }
    } else if (o.t === 'chevron') {
      var ang = o.ang, fx2 = Math.sin(ang), fz2 = Math.cos(ang), nx2 = fz2, nz2 = -fx2;
      box(0, o.y + 0.7, 0, 0.14, 1.4, 0.14, 0x2a3147, ang, o.x + nx2 * 0.95, o.z + nz2 * 0.95);
      box(0, o.y + 0.7, 0, 0.14, 1.4, 0.14, 0x2a3147, ang, o.x - nx2 * 0.95, o.z - nz2 * 0.95);
      box(0, o.y + 1.65, 0, 2.6, 1.3, 0.16, 0x111726, ang, o.x, o.z);
      var by = o.y + 1.65, bcx = o.x - fx2 * 0.12, bcz = o.z - fz2 * 0.12;
      for (var ch = 0; ch < 2; ch++) {
        var off = (ch * 0.62 - 0.34) * o.dir;
        var ccx = bcx + nx2 * off, ccz = bcz + nz2 * off;
        face(
          { x: ccx + nx2 * o.dir * 0.36, y: by, z: ccz + nz2 * o.dir * 0.36 },
          { x: ccx - nx2 * o.dir * 0.12, y: by + 0.4, z: ccz - nz2 * o.dir * 0.12 },
          { x: ccx - nx2 * o.dir * 0.12, y: by - 0.4, z: ccz - nz2 * o.dir * 0.12 },
          null, 0xffd166
        );
      }
    } else if (o.t === 'board') {
      var ba = o.ang, bfx = Math.sin(ba), bfz = Math.cos(ba), bnx = bfz, bnz = -bfx;
      box(0, o.y + 1.5, 0, 0.2, 3.0, 0.2, 0x1c2438, ba, o.x + bnx * 2.0, o.z + bnz * 2.0);
      box(0, o.y + 1.5, 0, 0.2, 3.0, 0.2, 0x1c2438, ba, o.x - bnx * 2.0, o.z - bnz * 2.0);
      box(0, o.y + 3.4, 0, 5.2, 2.1, 0.22, o.idx === 1 ? 0x152c46 : 0x1a2140, ba, o.x, o.z);
      box(0, o.y + 2.42, 0, 5.2, 0.14, 0.26, hexNum(track.def.accent), ba, o.x, o.z);
      box(0, o.y + 4.38, 0, 5.2, 0.14, 0.26, hexNum(track.def.accent), ba, o.x, o.z);
      boardLabels.push({ x: o.x - bfx * 0.16, y: o.y + 3.36, z: o.z - bfz * 0.16, text: o.idx === 0 ? track.def.lang : o.idx === 1 ? 'DRIFT ZONE' : 'POLY CIRCUIT' });
    } else if (o.t === 'stand') {
      var sa = o.ang, sfx = Math.sin(sa), sfz = Math.cos(sa), snx = sfz, snz = -sfx;
      box(0, o.y + 1.7, 0, 4.0, 0.5, 13.0, 0x2a3350, sa, o.x, o.z);
      for (var row = 0; row < 4; row++) {
        var boff = o.side * (0.3 + row * 1.0);
        var bx = o.x + snx * boff, bz = o.z + snz * boff;
        var ry = o.y + 2.45 + row * 0.85;
        box(0, ry - 0.3, 0, 1.0, 0.6 + row * 0.2, 12.4, [0x39456a, 0x424f78, 0x3a4669, 0x46537e][row], sa, bx, bz);
        for (var cr = 0; cr < 4; cr++) {
          var co = (cr - 1.5) * 2.6 + ((row * 7 + cr * 3) % 5) * 0.12;
          var ccol = [0xffd166, 0x35d6ff, 0xef3b52, 0x8dffc0, 0xb388ff, 0xfff3c4][(cr + row * 2) % 6];
          box(0, ry + 0.3 + row * 0.1, 0, 0.5, 0.55, 0.62, ccol, sa, bx + sfx * co, bz + sfz * co);
        }
      }
      var cxo = o.x + snx * o.side * 1.9, czo = o.z + snz * o.side * 1.9;
      box(0, o.y + 7.1, 0, 4.8, 0.18, 13.6, hexNum(track.def.kerb[1]), sa, cxo, czo);
      box(0, o.y + 3.6, 0, 0.18, 6.8, 0.18, 0x1d253a, sa, cxo + sfx * 6.2, czo + sfz * 6.2);
      box(0, o.y + 3.6, 0, 0.18, 6.8, 0.18, 0x1d253a, sa, cxo - sfx * 6.2, czo - sfz * 6.2);
    }
  }

  function drawWorld(now, dt) {
    var S = track.S, N = track.N, hw = track.hw, def = track.def;
    pools[0].n = 0; pools[1].n = 0; pools[2].n = 0; boardLabels.length = 0;
    var rd = def.road, roadBase = (rd[0] << 16) | (rd[1] << 8) | rd[2];
    var sc2 = mul(hexNum(def.ground[1]), 1.25);
    var i, a, b;
    for (i = 0; i < N; i++) {
      a = S[i]; b = S[(i + 1) % N];
      var dcx = a.x - cam.x, dcz = a.z - cam.z;
      if (dcx * dcx + dcz * dcz > 185 * 185) continue;
      var l1 = { x: a.x + a.nx * hw, y: a.y, z: a.z + a.nz * hw };
      var r1 = { x: a.x - a.nx * hw, y: a.y, z: a.z - a.nz * hw };
      var l2 = { x: b.x + b.nx * hw, y: b.y, z: b.z + b.nz * hw };
      var r2 = { x: b.x - b.nx * hw, y: b.y, z: b.z - b.nz * hw };
      var sh = hw + 5.5;
      pool = 2;
      face({ x: a.x + a.nx * sh, y: a.y - 0.07, z: a.z + a.nz * sh }, { x: b.x + b.nx * sh, y: b.y - 0.07, z: b.z + b.nz * sh }, l2, l1, sc2);
      face(r1, r2, { x: b.x - b.nx * sh, y: b.y - 0.07, z: b.z - b.nz * sh }, { x: a.x - a.nx * sh, y: a.y - 0.07, z: a.z - a.nz * sh }, sc2);
      pool = 0;
      var col = (i % 8 < 4) ? roadBase : mul(roadBase, 0.9);
      face(l1, l2, r2, r1, col);
      /* white edge lines */
      var e0 = 0.42, yl = 0.015;
      face({ x: l1.x - a.nx * e0, y: a.y + yl, z: l1.z - a.nz * e0 }, { x: l2.x - b.nx * e0, y: b.y + yl, z: l2.z - b.nz * e0 },
           { x: l2.x - b.nx * (e0 + 0.22), y: b.y + yl, z: l2.z - b.nz * (e0 + 0.22) }, { x: l1.x - a.nx * (e0 + 0.22), y: a.y + yl, z: l1.z - a.nz * (e0 + 0.22) }, 0xcfd8ee);
      face({ x: r1.x + a.nx * e0, y: a.y + yl, z: r1.z + a.nz * e0 }, { x: r2.x + b.nx * e0, y: b.y + yl, z: r2.z + b.nz * e0 },
           { x: r2.x + b.nx * (e0 + 0.22), y: b.y + yl, z: r2.z + b.nz * (e0 + 0.22) }, { x: r1.x + a.nx * (e0 + 0.22), y: a.y + yl, z: r1.z + a.nz * (e0 + 0.22) }, 0xcfd8ee);
      /* centre dashes */
      if (i % 4 < 2) {
        face({ x: a.x + a.nx * 0.1, y: a.y + yl, z: a.z + a.nz * 0.1 }, { x: b.x + b.nx * 0.1, y: b.y + yl, z: b.z + b.nz * 0.1 },
             { x: b.x - b.nx * 0.1, y: b.y + yl, z: b.z - b.nz * 0.1 }, { x: a.x - a.nx * 0.1, y: a.y + yl, z: a.z - a.nz * 0.1 }, 0xd8e0f4);
      }
      /* start / finish checkers */
      if (i === 0) {
        var blocks = 8, bw = (hw * 2) / blocks;
        for (var bq = 0; bq < blocks; bq++) {
          var q0 = hw - bq * bw, q1 = hw - (bq + 1) * bw;
          face(
            { x: a.x + a.nx * q0, y: a.y + 0.02, z: a.z + a.nz * q0 },
            { x: b.x + b.nx * q0, y: b.y + 0.02, z: b.z + b.nz * q0 },
            { x: b.x + b.nx * q1, y: b.y + 0.02, z: b.z + b.nz * q1 },
            { x: a.x + a.nx * q1, y: a.y + 0.02, z: a.z + a.nz * q1 },
            (bq % 2) ? 0x14161f : 0xf2f4ff
          );
        }
      }
      /* starting grid rows */
      if (i === N - 2 || i === N - 5) {
        for (var gq = -1; gq <= 1; gq++) {
          var glat = gq * hw * 0.46;
          face({ x: a.x + a.nx * (glat + 1.1), y: a.y + 0.02, z: a.z + a.nz * (glat + 1.1) }, { x: b.x + b.nx * (glat + 1.1), y: b.y + 0.02, z: b.z + b.nz * (glat + 1.1) },
               { x: b.x + b.nx * (glat - 1.1), y: b.y + 0.02, z: b.z + b.nz * (glat - 1.1) }, { x: a.x + a.nx * (glat - 1.1), y: a.y + 0.02, z: a.z + a.nz * (glat - 1.1) }, 0xdfe6f6);
        }
      }
      /* kerbs: inner wall + top, alternating colours */
      var kh = 0.5, ko = 0.55;
      var kcNum = hexNum((i % 4 < 2) ? def.kerb[0] : def.kerb[1]);
      var l1t = { x: l1.x, y: a.y + kh, z: l1.z }, l2t = { x: l2.x, y: b.y + kh, z: l2.z };
      var lo1 = { x: l1.x + a.nx * ko, y: a.y + kh, z: l1.z + a.nz * ko }, lo2 = { x: l2.x + b.nx * ko, y: b.y + kh, z: l2.z + b.nz * ko };
      face(l1, l2, l2t, l1t, kcNum);
      face(l1t, l2t, lo2, lo1, mul(kcNum, 1.06));
      var r1t = { x: r1.x, y: a.y + kh, z: r1.z }, r2t = { x: r2.x, y: b.y + kh, z: r2.z };
      var ro1 = { x: r1.x - a.nx * ko, y: a.y + kh, z: r1.z - a.nz * ko }, ro2 = { x: r2.x - b.nx * ko, y: b.y + kh, z: r2.z - b.nz * ko };
      face(r2, r1, r1t, r2t, kcNum);
      face(r1t, r2t, ro2, ro1, mul(kcNum, 1.06));
    }

    /* boost pads */
    pool = 0;
    var accentNum = hexNum(def.accent);
    for (var pi = 0; pi < track.pads.length; pi++) {
      var pad = track.pads[pi];
      var gl = pad.flash > 0 ? 1.3 : 0.72 + 0.28 * Math.sin(now * 0.008 + pi);
      var pcol = pad.cd > 0 ? 0x46506a : mul(accentNum, gl);
      var pw = Math.min(hw - 0.6, 3.3);
      for (var q = 0; q < 3; q++) {
        var pd = -1.35 + q * 1.15;
        var pcx = pad.x + pad.tx * pd, pcz = pad.z + pad.tz * pd;
        var tip = { x: pcx + pad.tx * 0.66, y: pad.y + 0.04, z: pcz + pad.tz * 0.66 };
        var bl = { x: pcx - pad.tx * 0.3 + pad.nx * pw, y: pad.y + 0.04, z: pcz - pad.tz * 0.3 + pad.nz * pw };
        var br = { x: pcx - pad.tx * 0.3 - pad.nx * pw, y: pad.y + 0.04, z: pcz - pad.tz * 0.3 - pad.nz * pw };
        face(tip, bl, br, null, pcol);
      }
    }
    /* skid marks */
    for (var ki = 0; ki < skids.length; ki++) {
      var sk = skids[ki];
      var kk = Math.max(0, sk.life / sk.max);
      var scol = lerpCol(mul(roadBase, 0.3), roadBase, 1 - kk);
      var sdx = sk.bx - sk.ax, sdz = sk.bz - sk.az, sdl = Math.hypot(sdx, sdz) || 1;
      var spx = -sdz / sdl * sk.w * 0.5, spz = sdx / sdl * sk.w * 0.5;
      face(
        { x: sk.ax - spx, y: sk.y, z: sk.az - spz },
        { x: sk.bx - spx, y: sk.y, z: sk.bz - spz },
        { x: sk.bx + spx, y: sk.y, z: sk.bz + spz },
        { x: sk.ax + spx, y: sk.y, z: sk.az + spz },
        scol
      );
    }

    /* scenery */
    pool = 0;
    var sc = track.scenery, maxD = 155 * 155;
    for (var s = 0; s < sc.length; s++) {
      var o = sc[s];
      var dx2 = o.x - cam.x, dz2 = o.z - cam.z;
      if (dx2 * dx2 + dz2 * dz2 > maxD) continue;
      drawSceneryItem(o, now);
    }

    /* start gantry with lights */
    var g0 = S[0];
    var gx = g0.x, gz = g0.z, gnx = g0.nx, gnz = g0.nz, gtx = g0.tx, gtz = g0.tz;
    var gang = Math.atan2(gtx, gtz);
    box(0, g0.y + 3.3, 0, 1.0, 6.6, 1.0, 0x1b2440, gang, gx + gnx * (hw + 0.9), gz + gnz * (hw + 0.9));
    box(0, g0.y + 3.3, 0, 1.0, 6.6, 1.0, 0x1b2440, gang, gx - gnx * (hw + 0.9), gz - gnz * (hw + 0.9));
    var beamY = g0.y + 7.0;
    box(0, beamY, 0, (hw + 1.5) * 2, 0.9, 0.7, 0x141b2e, gang, gx, gz);
    var colsN = Math.ceil((hw + 1.2) * 2 / 0.62);
    for (var cq = 0; cq < colsN; cq++) {
      var clx = -(hw + 1.2) + cq * 0.62 + 0.31;
      box(0, beamY - 0.52, 0, 0.62, 0.32, 0.12, (cq % 2) ? 0xf4f7ff : 0x11131c, gang, gx + gnx * clx - gtx * 0.38, gz + gnz * clx - gtz * 0.38);
    }
    for (var li = 0; li < 3; li++) {
      var lx2 = (li - 1) * 1.15;
      var lcol;
      if (gateLights === 4) lcol = 0x5dff9a;
      else if (gateLights > 0) lcol = li < gateLights ? 0xff3232 : 0x3a1a1e;
      else lcol = (Math.floor(now * 0.004 + li) % 3 === 0) ? 0xd98a28 : 0x3a2a1a;
      box(0, beamY + 0.2, 0, 0.72, 0.5, 0.5, lcol, gang, gx + gnx * lx2 - gtx * 0.42, gz + gnz * lx2 - gtz * 0.42);
    }

    drawPool(2);
    drawPool(0);

    /* billboard lettering */
    for (var bl = 0; bl < boardLabels.length; bl++) {
      var lb = boardLabels[bl];
      var pr = project({ x: lb.x, y: lb.y, z: lb.z });
      if (!pr || pr.z > 150) continue;
      var fs = Math.max(7, Math.min(64, (5.2 * focal / pr.z) * 0.17));
      var la = Math.max(0, 1 - (pr.z - 70) / 90);
      ctx.save();
      ctx.font = '900 ' + fs.toFixed(1) + 'px ui-sans-serif,system-ui,sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(240,248,255,' + (0.92 * la).toFixed(2) + ')';
      ctx.fillText(lb.text, pr.x, pr.y);
      ctx.restore();
    }

    /* cars sit closest to the camera, so they get their own layer */
    pool = 1; pools[1].n = 0;
    drawCarShadow(car.x, car.y, car.z, car.ang);
    for (var rs = 0; rs < rivals.length; rs++) drawCarShadow(rivals[rs].x, rivals[rs].y, rivals[rs].z, rivals[rs].ang);
    for (var rc = 0; rc < rivals.length; rc++) {
      var rv = rivals[rc];
      drawCarModel(rv.x, rv.y, rv.z, rv.ang, rv.col, hexNum(track.def.accent), { steer: rv.steer || 0, spin: rv.spin || 0, brake: false });
    }
    var pst = Math.max(-0.4, Math.min(0.4, car.steer || 0));
    drawCarModel(car.x, car.y, car.z, car.ang, 0xef3b52, 0xfff3c4, { steer: pst, spin: car.spin || 0, brake: !!input.brake && mode === 'race' });
    drawPool(1);
    pool = 0;
  }

  function drawParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy += (p.grav === undefined ? 2.2 : p.grav) * dt;
      var s = project(p);
      if (!s) continue;
      var r = Math.max(1, (p.size * focal) / (s.z * 34));
      ctx.globalAlpha = Math.max(0, Math.min(1, (p.life / p.max) * 0.75));
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSpeedLines(now) {
    var t = Math.min(1, Math.max(0, (car.speed - 18) / (MAXV - 18)));
    if (mode === 'menu' || t <= 0.02) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.09 * t + (car.boost > 0 ? 0.06 : 0)) + ')';
    ctx.lineWidth = 1.6;
    for (var i = 0; i < 26; i++) {
      var a = (i / 26) * Math.PI * 2 + now * 0.0004;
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
    mmCtx.lineWidth = 13; mmCtx.strokeStyle = 'rgba(255,255,255,.13)'; mmCtx.lineJoin = 'round';
    mmCtx.beginPath();
    for (var i = 0; i < track.N; i++) {
      var s = track.S[i];
      if (i === 0) mmCtx.moveTo(mx(s.x), mz(s.z)); else mmCtx.lineTo(mx(s.x), mz(s.z));
    }
    mmCtx.closePath(); mmCtx.stroke();
    mmCtx.lineWidth = 3.5; mmCtx.strokeStyle = track.def.accent; mmCtx.stroke();
    var st = track.S[0];
    mmCtx.fillStyle = '#fff';
    mmCtx.fillRect(mx(st.x) - 4, mz(st.z) - 4, 8, 8);
    /* boost pads */
    mmCtx.fillStyle = 'rgba(125,211,252,.9)';
    for (var pi = 0; pi < track.pads.length; pi++) {
      var pd = track.pads[pi];
      mmCtx.beginPath(); mmCtx.arc(mx(pd.x), mz(pd.z), 2.6, 0, 6.283); mmCtx.fill();
    }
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

  /* ---------------- particles + skids ---------------- */
  function addParticle(x, y, z, vx, vy, vz, life, size, col, grav) {
    if (particles.length > 150) particles.shift();
    particles.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, life: life, max: life, size: size, col: col, grav: grav });
  }
  function sparks(x, y, z, count, col) {
    for (var i = 0; i < count; i++) {
      addParticle(x, y, z, (Math.random() - 0.5) * 8, 1 + Math.random() * 4, (Math.random() - 0.5) * 8, 0.28 + Math.random() * 0.35, 0.45 + Math.random() * 0.4, col || '#ffd166', 10);
    }
  }
  function addSkid(ax, az, bx, bz, y) {
    var dx = bx - ax, dz = bz - az;
    if (dx * dx + dz * dz < 0.004) return;
    skids.push({ ax: ax, az: az, bx: bx, bz: bz, y: y, w: 0.3, life: 5, max: 5 });
    if (skids.length > 240) skids.shift();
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
    if (mode !== 'race') { sound(car.speed, false, false, false); return; }
    var gas = input.gas, brake = input.brake, steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    var speedAbs = Math.abs(car.speed);
    var drifting = input.drift && speedAbs > 7;
    if (drifting !== car.drifting) {
      if (!drifting && car.drifting && car.driftT > 0.55) {
        car.boost = Math.max(car.boost, 0.75);
        drifts++;
        fovKick = Math.max(fovKick, 0.7);
        toast('DRIFT BOOST', '#8dffc0');
        beep(760, 0.14, 0.05, 'sawtooth');
        var dfx = Math.sin(car.ang), dfz = Math.cos(car.ang);
        for (var b = 0; b < 12; b++) {
          addParticle(car.x - dfx * 1.8, car.y + 0.4, car.z - dfz * 1.8, (Math.random() - 0.5) * 3 - dfx * 4, 0.6 + Math.random() * 1.4, (Math.random() - 0.5) * 3 - dfz * 4, 0.45, 0.6 + Math.random() * 0.5, '#8dffc0', 0.5);
        }
      }
      if (drifting) car.driftT = 0;
      car.drifting = drifting;
    }
    if (drifting) car.driftT += dt; else if (car.driftT > 0) car.driftT = 0;

    /* heading */
    var turn = 1.55 * Math.min(1, speedAbs / 7) * (1 - 0.28 * Math.min(1, speedAbs / MAXV));
    if (drifting) turn *= 1.25;
    car.ang += steer * turn * dt * (car.speed < -0.4 ? -1 : 1);

    /* basis after the turn */
    var fx = Math.sin(car.ang), fz = Math.cos(car.ang);
    var rx = Math.cos(car.ang), rz = -Math.sin(car.ang);
    var vf = car.vx * fx + car.vz * fz;
    var vl = car.vx * rx + car.vz * rz;

    if (car.boost > 0) car.boost = Math.max(0, car.boost - dt);
    if (car.hitCd > 0) car.hitCd -= dt;
    if (car.wallCd > 0) car.wallCd -= dt;

    var accelMul = 1;
    if (car.offroad) accelMul = 0.62;
    if (gas) vf += ACCEL * accelMul * dt * (drifting ? 0.86 : 1);
    if (car.boost > 0) vf += 19 * dt;
    if (brake) vf -= (vf > 0 ? BRAKE : ACCEL * 0.7) * dt;
    if (drifting && vf > 0) vf -= 3.4 * dt;

    var drag = car.offroad ? 1.5 : 0.55;
    vf -= vf * drag * dt;
    var maxv = MAXV * (car.offroad ? 0.62 : 1) + (car.boost > 0 ? 9 : 0);
    if (vf > maxv) vf -= (vf - maxv) * 3 * dt;
    if (vf < -MAXV * 0.35) vf = -MAXV * 0.35;

    /* lateral grip: low grip while drifting */
    var grip = drifting ? 1.35 : (car.offroad ? 3.2 : 7.5);
    vl -= vl * grip * dt;
    vl += steer * speedAbs * 0.42 * dt * (drifting ? 1.9 : 1);

    car.vx = fx * vf + rx * vl;
    car.vz = fz * vf + rz * vl;
    car.speed = vf;
    car.x += car.vx * dt;
    car.z += car.vz * dt;
    car.spin += vf * dt * 0.92;
    car.steer += ((steer * 0.34) - car.steer) * Math.min(1, dt * 10);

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
      var over = Math.abs(lat) - limit;
      car.x -= nx * Math.sign(lat) * over;
      car.z -= nz * Math.sign(lat) * over;
      var vn = car.vx * nx + car.vz * nz;
      car.vx -= nx * vn * 1.6; car.vz -= nz * vn * 1.6;
      car.speed *= 0.8;
      if (car.wallCd <= 0) {
        car.wallCd = 0.16;
        shake = Math.min(1, shake + 0.32);
        sparks(car.x + nx * Math.sign(lat), car.y + 0.45, car.z + nz * Math.sign(lat), 7, '#ffd166');
        beep(120, 0.08, 0.05, 'sawtooth');
      }
      car.lat = limit * Math.sign(lat);
    }

    /* boost pads */
    for (var pi = 0; pi < track.pads.length; pi++) {
      var pad = track.pads[pi];
      if (pad.cd > 0) pad.cd -= dt;
      if (pad.flash > 0) pad.flash -= dt;
      if (pad.cd <= 0) {
        var rxp = car.x - pad.x, rzp = car.z - pad.z;
        var along = rxp * pad.tx + rzp * pad.tz, across = rxp * pad.nx + rzp * pad.nz;
        if (Math.abs(along) < 2.0 && Math.abs(across) < Math.min(track.hw - 0.5, 3.4) && vf > 3) {
          pad.cd = 1.1; pad.flash = 0.7; padHits++;
          car.boost = Math.max(car.boost, 1.35);
          car.vx += fx * 6; car.vz += fz * 6;
          fovKick = 1;
          shake = Math.min(1, shake + 0.25);
          toast('BOOST', '#7dd3fc');
          beep(520, 0.16, 0.055, 'sawtooth');
          beep(1040, 0.14, 0.04, 'sine');
          for (var b2 = 0; b2 < 10; b2++) addParticle(car.x + (Math.random() - 0.5), car.y + 0.4, car.z + (Math.random() - 0.5), fx * (2 + Math.random() * 4), 1 + Math.random() * 2, fz * (2 + Math.random() * 4), 0.4, 0.55 + Math.random() * 0.4, '#7dd3fc', 1);
        }
      }
    }

    updateRivals(dt);
    if (posEl) {
      var place = rivals.length ? playerPlace() : 0;
      var ptxt = rivals.length ? place + '/' + (rivals.length + 1) : '—';
      if (posEl.textContent !== ptxt) posEl.textContent = ptxt;
      if (rivals.length && lastPlace && place < lastPlace) {
        toast('POSITION ' + ordinal(place), '#8dffc0');
        beep(920, 0.1, 0.045, 'sine');
      }
      lastPlace = place;
    }

    /* lap crossings */
    if (prevIdx > track.N * 0.7 && idx < track.N * 0.3) {
      car.crossings++;
      var lapMs = performance.now() - lapT0;
      if (lapMs > 3000) {
        lastLap = lapMs;
        var savedLap = track.best.lap || 0;
        var isBest = !bestLap || lapMs < bestLap;
        if (isBest) bestLap = lapMs;
        lapT0 = performance.now();
        car.lap = car.crossings + 1;
        if (isBest) {
          bestEl.textContent = fmt(lapMs);
          toast((savedLap && lapMs < savedLap) ? 'NEW BEST LAP ' + fmt(lapMs) : 'BEST LAP ' + fmt(lapMs), '#8dffc0');
        } else if (car.crossings < RACE_LAPS) {
          toast('LAP ' + (car.crossings + 1) + ' / ' + RACE_LAPS);
        }
        if (car.crossings === RACE_LAPS - 1 && !isBest) toast('FINAL LAP', '#ffd166');
      } else {
        lapT0 = performance.now();
      }
      if (car.crossings >= RACE_LAPS) { finishRace(); return; }
      beep(660, 0.12, 0.05, 'sine');
    } else if (prevIdx < track.N * 0.3 && idx > track.N * 0.7) {
      car.crossings = Math.max(0, car.crossings - 1);
      car.lap = car.crossings + 1;
    }

    /* skid lifetimes */
    for (var ki = skids.length - 1; ki >= 0; ki--) {
      skids[ki].life -= dt;
      if (skids[ki].life <= 0) skids.splice(ki, 1);
    }

    /* dust */
    if ((car.offroad || drifting) && Math.abs(vf) > 8) {
      dustT -= dt;
      if (dustT <= 0) {
        dustT = 0.028;
        for (var p = 0; p < 2; p++) {
          addParticle(
            car.x - fx * 1.5 + (Math.random() - 0.5) * 1.7, car.y + 0.25, car.z - fz * 1.5 + (Math.random() - 0.5) * 1.7,
            -fx * 1.5 + (Math.random() - 0.5) * 2.2, 0.9 + Math.random() * 2.0, -fz * 1.5 + (Math.random() - 0.5) * 2.2,
            0.45 + Math.random() * 0.4, 1.0 + Math.random() * 1.1, car.offroad ? '#c9a97a' : '#cfd6e6', -0.4
          );
        }
      }
    }

    /* skid marks from the rear wheels */
    if (drifting && !car.offroad && Math.abs(vf) > 8) {
      var bx = car.x - fx * 1.06, bz = car.z - fz * 1.06;
      var wl = { x: bx - rx * 0.78, z: bz - rz * 0.78 }, wr = { x: bx + rx * 0.78, z: bz + rz * 0.78 };
      if (car.skidL) {
        addSkid(car.skidL.x, car.skidL.z, wl.x, wl.z, car.y + 0.032);
        addSkid(car.skidR.x, car.skidR.z, wr.x, wr.z, car.y + 0.032);
      }
      car.skidL = wl; car.skidR = wr;
    } else { car.skidL = null; car.skidR = null; }

    /* exhaust / boost flame puffs */
    exT -= dt;
    if ((car.boost > 0 || gas) && exT <= 0) {
      exT = car.boost > 0 ? 0.02 : 0.075;
      var exx = car.x - fx * 1.95, exz = car.z - fz * 1.95;
      addParticle(exx + (Math.random() - 0.5) * 0.5, car.y + 0.42, exz + (Math.random() - 0.5) * 0.5, -fx * 2 + (Math.random() - 0.5), 0.6 + Math.random() * 0.8, -fz * 2 + (Math.random() - 0.5), car.boost > 0 ? 0.26 : 0.4, car.boost > 0 ? 0.85 : 0.5, car.boost > 0 ? '#7dd3fc' : '#8a90a4', -0.3);
    }

    if (Math.abs(vf) > topSpeed) topSpeed = Math.abs(vf);
    spdEl.textContent = String(Math.round(Math.abs(vf) * 3.6));
    timeEl.textContent = fmt(performance.now() - raceT0);
    lapEl.textContent = Math.min(car.lap, RACE_LAPS) + '/' + RACE_LAPS;
    sound(Math.abs(vf), true, drifting || (car.offroad && Math.abs(vf) > 10), car.boost > 0);
    shake = Math.max(0, shake - dt * 2.2);
    fovKick = Math.max(0, fovKick - dt * 2.6);
  }

  function toast(msg, colour) {
    toastEl.textContent = msg;
    toastEl.style.color = colour || '#7dd3fc';
    toastEl.classList.add('on');
    msgT = 1.55;
  }

  /* ---------------- camera + main loop ---------------- */
  function chaseCam(dt, snap) {
    var fwdX = Math.sin(car.ang), fwdZ = Math.cos(car.ang);
    var back = 8.3 + Math.min(1.9, Math.abs(car.speed) * 0.05);
    var h = 4.35;
    var tx = car.x - fwdX * back, tz = car.z - fwdZ * back, ty = car.y + h;
    var k = snap ? 1 : 1 - Math.exp(-dt * 7);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * k;
    var lookX = car.x + fwdX * 6.2, lookZ = car.z + fwdZ * 6.2, lookY = car.y + 1.35;
    if (shake > 0.01) {
      cam.x += (Math.random() - 0.5) * shake * 0.5;
      cam.y += (Math.random() - 0.5) * shake * 0.35;
    }
    setCamera({ x: cam.x, y: cam.y, z: cam.z }, { x: lookX, y: lookY, z: lookZ });
  }
  var menuAngle = 0.6;
  function menuCamera(dt) {
    menuAngle += dt * 0.23;
    var a = menuAngle;
    var phone = cw < 700;
    var R = (phone ? 16.6 : 11.2) + Math.sin(menuAngle * 0.63) * (phone ? 2.0 : 1.8);
    var h = (phone ? 4.3 : 3.0) + Math.sin(menuAngle * 0.83 + 1.2) * 0.7;
    var orx = -Math.sin(a), orz = Math.cos(a);
    var off = phone ? 0 : (cw > 960 ? 4.3 : 2.5);
    var px = car.x - orx * off + Math.cos(a) * R;
    var pz = car.z - orz * off + Math.sin(a) * R;
    var ty = car.y + 0.8 + (phone ? -3.5 : 0);
    cam.x = px; cam.y = car.y + h + (phone ? 0.8 : 0); cam.z = pz;
    setCamera({ x: px, y: cam.y, z: pz }, { x: car.x - orx * off, y: ty, z: car.z - orz * off }, -3);
  }
  function countdownCam(el) {
    /* orbit sweep from a low front-quarter hero shot round to the chase camera */
    var k = Math.min(1, Math.max(0, el / 2.25));
    k = k * k * (3 - 2 * k);
    var fx = Math.sin(car.ang), fz = Math.cos(car.ang), rx = Math.cos(car.ang), rz = -Math.sin(car.ang);
    var th = 0.88 + (Math.PI - 0.88) * k;
    var rad = 8.3 + 1.35 * k;
    var px = car.x + fx * Math.cos(th) * rad + rx * Math.sin(th) * rad;
    var pz = car.z + fz * Math.cos(th) * rad + rz * Math.sin(th) * rad;
    var py = car.y + 1.85 + 3.05 * k;
    var la = k * k * (3 - 2 * k);
    var lx = car.x + fx * (5.8 * la), ly = car.y + 0.85 + 0.63 * la, lz = car.z + fz * (5.8 * la);
    setCamera({ x: px, y: py, z: pz }, { x: lx, y: ly, z: lz }, -4);
    cam.x = px; cam.y = py; cam.z = pz;
  }

  var last = 0, goShow = 0, doneT = 0;
  function frame(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) toastEl.classList.remove('on'); }
    if (mode === 'menu') {
      menuCamera(dt);
      gateLights = 0;
      car.spin += dt * 0.4;
    } else if (mode === 'countdown') {
      var el = (performance.now() - countStart) / 1000;
      var left = 3 - el;
      var label = left > 0 ? String(Math.ceil(left)) : 'GO';
      if (label !== lastCount) {
        lastCount = label;
        countEl.textContent = label;
        countEl.setAttribute('data-v', label);
        countEl.classList.remove('show'); void countEl.offsetWidth; countEl.classList.add('show');
        if (label === 'GO') { beep(880, 0.3, 0.07, 'sine'); beep(1320, 0.2, 0.04, 'triangle'); }
        else beep(label === '1' ? 660 : 440, 0.16, 0.06, 'square');
      }
      gateLights = left > 2 ? 1 : left > 1 ? 2 : left > 0 ? 3 : 4;
      countdownCam(el);
      if (left <= 0) {
        mode = 'race'; raceT0 = lapT0 = performance.now(); gateLights = 4;
        skipEl.classList.remove('on');
        hintEl.classList.add('on');
        goShow = 0.85;
        fovKick = 0.8;
      }
    } else if (mode === 'race') {
      if (goShow > 0) { goShow -= dt; if (goShow <= 0) countEl.classList.remove('show'); }
      if (goShow === 0 && hintEl.classList.contains('on') && performance.now() - raceT0 > 4200) hintEl.classList.remove('on');
      update(dt);
      chaseCam(dt);
    } else if (mode === 'pause') {
      /* frozen frame */
    } else if (mode === 'done') {
      doneT += dt;
      var od = 8.8 + Math.sin(doneT * 0.7) * 1.3, oh = 3.5 + Math.sin(doneT * 0.9) * 0.7;
      var ox = car.x + Math.cos(doneT * 0.5) * od, oz = car.z + Math.sin(doneT * 0.5) * od;
      setCamera({ x: ox, y: car.y + oh, z: oz }, { x: car.x, y: car.y + 0.75, z: car.z });
      drawParticles(dt);
    }
    updateMusic();
    drawSky(now);
    if (track) { drawWorld(now, dt); if (mode !== 'done') drawParticles(dt); drawSpeedLines(now); }
    if (mode === 'race' || mode === 'countdown' || mode === 'pause') drawMinimap();
    requestAnimationFrame(frame);
  }

  /* ---------------- race flow ---------------- */
  function placeCar() {
    var s = track.S[2];
    car.x = s.x; car.z = s.z; car.y = s.y;
    car.ang = Math.atan2(s.tx, s.tz);
    car.vx = 0; car.vz = 0; car.speed = 0; car.lat = 0; car.offroad = false;
    car.idx = 2; car.lap = 1; car.crossings = 0;
    car.drifting = false; car.driftT = 0; car.boost = 0; car.hitCd = 0; car.wallCd = 0; car.spin = 0; car.steer = 0; car.skidL = null; car.skidR = null;
    bestLap = 0; topSpeed = 0; lastLap = 0; particles.length = 0; skids.length = 0;
    playerFinished = false; playerTime = 0;
    padHits = 0; drifts = 0; lastPlace = 0; shake = 0; fovKick = 0;
    for (var i = 0; i < track.pads.length; i++) { track.pads[i].cd = 0; track.pads[i].flash = 0; }
    placeRivals();
    if (posEl) posEl.textContent = rivals.length ? '1/' + (rivals.length + 1) : '—';
    cam.x = car.x - Math.sin(car.ang) * 9.6; cam.y = car.y + 4.9; cam.z = car.z - Math.cos(car.ang) * 9.6;
    cam.ang = car.ang;
  }

  function skipIntro() {
    if (mode === 'countdown') {
      var el = (performance.now() - countStart) / 1000;
      if (el > 0.12 && el < 3) countStart = performance.now() - 3000;
    }
  }

  function startRace() {
    initSound();
    menuEl.classList.add('hide'); resultEl.classList.add('hide'); pauseEl.classList.add('hide');
    var wrapEl = $('wrap'); if (wrapEl) wrapEl.classList.remove('in-menu');
    placeCar();
    mode = 'countdown'; countStart = performance.now(); gateLights = 1; fovKick = 0; goShow = 0; doneT = 0;
    lastCount = '3';
    countEl.textContent = '3'; countEl.setAttribute('data-v', '3');
    countEl.classList.remove('show'); void countEl.offsetWidth; countEl.classList.add('show');
    hud.classList.add('on'); mmWrap.classList.add('on');
    hintEl.classList.remove('on'); skipEl.classList.add('on');
    lapEl.textContent = '1/' + RACE_LAPS; timeEl.textContent = '0:00.0'; spdEl.textContent = '0';
    bestEl.textContent = track.best.lap ? fmt(track.best.lap) : '--';
    sound(0, false, false, false);
    beep(440, 0.16, 0.06, 'square');
    countdownCam(0);
  }

  function finishRace() {
    mode = 'done'; doneT = 0;
    var time = performance.now() - raceT0;
    playerFinished = true; playerTime = time;
    var b = track.best;
    var newRecord = !b.race || time < b.race;
    if (newRecord) b.race = time;
    if (!b.lap || bestLap < b.lap) b.lap = bestLap;
    if (Math.abs(topSpeed) > b.speed) b.speed = Math.abs(topSpeed);
    saveBest(track.def.id, b);
    sound(0, false, false, false);
    countEl.classList.remove('show'); hintEl.classList.remove('on');
    for (var ci = 0; ci < 26; ci++) addParticle(car.x + (Math.random() - 0.5) * 3, car.y + 1 + Math.random() * 2, car.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5, 0.9 + Math.random() * 0.6, 0.7 + Math.random() * 0.6, ['#ffd166', '#7dd3fc', '#8dffc0', '#ff8fbf'][ci % 4], 4);

    var st = standings(), place = 1;
    for (var si = 0; si < st.length; si++) if (st[si].you) place = st[si].place;
    var medal, title;
    if (rivals.length) {
      medal = place === 1 ? '🥇' : place === 2 ? '🥈' : place === 3 ? '🥉' : '🏁';
      title = place === 1 ? 'Race winner' : place === 2 ? 'Runner-up' : place === 3 ? 'On the podium' : 'Finished';
    } else {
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
    var rb = $('resBoost'); if (rb) rb.textContent = padHits + ' / ' + drifts;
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

  function goMenu() {
    resultEl.classList.add('hide'); pauseEl.classList.add('hide'); menuEl.classList.remove('hide');
    var wrapEl0 = $('wrap'); if (wrapEl0) wrapEl0.classList.add('in-menu');
    mode = 'menu'; hud.classList.remove('on'); mmWrap.classList.remove('on');
    countEl.classList.remove('show'); skipEl.classList.remove('on'); hintEl.classList.remove('on');
    sound(0, false, false, false);
    placeCar(); renderTracks();
  }

  function togglePause() {
    if (mode === 'race' || mode === 'countdown') {
      prevMode = mode; pauseT = performance.now(); mode = 'pause';
      pauseEl.classList.remove('hide');
      sound(0, false, false, false);
    } else if (mode === 'pause') {
      pauseEl.classList.add('hide');
      if (prevMode === 'countdown') countStart += performance.now() - pauseT;
      mode = prevMode;
      hintEl.classList.remove('on');
    }
  }

  function renderTracks() {
    if (tracksEl.children.length === TRACKS.length) {
      for (var k = 0; k < TRACKS.length; k++) {
        var el = tracksEl.children[k];
        el.classList.toggle('sel', k === sel);
        var best0 = readBest(TRACKS[k].id);
        var meta = el.querySelector('.meta'); if (meta) meta.textContent = Math.round(TRACKS[k].width) + ' m wide · 3 laps · ' + (best0.race ? 'Record ' + fmt(best0.race) : 'No record yet');
        var med = el.querySelector('.medal'); if (med) med.textContent = best0.race ? '🏁' : '';
      }
      return;
    }
    tracksEl.innerHTML = '';
    TRACKS.forEach(function (t, i) {
      var best = readBest(t.id);
      var d = document.createElement('button');
      d.type = 'button';
      d.className = 'tcard' + (i === sel ? ' sel' : '');
      d.setAttribute('data-t', i);
      d.style.setProperty('--i', String(i));
      d.innerHTML = '<span class="bar"></span><span class="tx"><span class="nm">' + t.name + '</span>' +
        '<span class="meta">' + Math.round(t.width) + ' m wide · 3 laps · ' + (best.race ? 'Record ' + fmt(best.race) : 'No record yet') + '</span></span>' +
        '<span class="medal">' + (best.race ? '🏁' : '') + '</span>';
      d.onclick = function () { sel = i; selectTrack(i); };
      tracksEl.appendChild(d);
    });
  }

  function selectTrack(i) {
    sel = i;
    track = buildTrack(TRACKS[i]);
    colorCache = Object.create(null);
    placeCar();
    mode = 'menu';
    hud.classList.remove('on'); mmWrap.classList.remove('on'); countEl.classList.remove('show'); skipEl.classList.remove('on');
    menuEl.classList.remove('hide'); resultEl.classList.add('hide'); pauseEl.classList.add('hide');
    var wrapEl1 = $('wrap'); if (wrapEl1) wrapEl1.classList.add('in-menu');
    renderTracks();
  }

  /* ---------------- input ---------------- */
  function key(e, down) {
    var k = e.key.toLowerCase();
    if (k === 'escape' || k === 'p') {
      if (down) togglePause();
      return;
    }
    if (mode === 'countdown' && down && (k === ' ' || k === 'enter')) { skipIntro(); e.preventDefault(); return; }
    if (mode === 'menu' && down && k === 'enter') { startRace(); return; }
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
  cv.addEventListener('pointerdown', function () { skipIntro(); });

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
  $('menuBtn').onclick = goMenu;
  $('resumeBtn').onclick = function () { togglePause(); };
  $('pauseRestart').onclick = startRace;
  $('pauseMenu').onclick = goMenu;
  var pauseBtn = $('pauseBtn');
  if (pauseBtn) pauseBtn.onclick = function () { togglePause(); };
  var muteBtn = $('mute');
  function syncMute() { muteBtn.textContent = muted ? '🔇' : '♪'; }
  muteBtn.onclick = function () {
    muted = !muted; syncMute();
    try { localStorage.setItem('polyCircuit.mute', muted ? '1' : '0'); } catch (e) {}
    initSound(); sound(0, mode === 'race', false, false);
    updateMusic();
  };
  syncMute();

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      sound(0, false, false, false);
      if (mode === 'race' || mode === 'countdown') togglePause();
    }
  });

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
    pause: togglePause,
    skip: skipIntro,
    input: input
  };
  requestAnimationFrame(frame);
})();

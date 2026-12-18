/* Shared engine for the Papa-style restaurant games.

   One shift loop, copied in structure from the classic order-cooking games:
     build  -> put the base together (fills and toppings)
     cook   -> stop the machine in the green zone
     finish -> cut the food, or add the last toppings
     serve  -> hand it over, get stars and a tip

   A game is a config object: item bins, an order generator, drawing functions
   and a few labels. All art and code here is original. */
(function () {
  'use strict';

  var W = 1000, H = 640;
  var GRID = 22;              /* paint grid used by sauce-style fills */

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function shuffle(a) {
    var out = a.slice(), i, j, t;
    for (i = out.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function circle(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
    c.closePath();
  }
  function angDiff(a, b) {
    var d = (a - b + Math.PI) % (Math.PI * 2);
    if (d < 0) d += Math.PI * 2;
    return d - Math.PI;
  }
  var FONT = '"Baloo 2", ui-rounded, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  var HAND = '"Patrick Hand", "Baloo 2", ui-rounded, system-ui, sans-serif';
  var INK = '#3f2416';
  var SP = 2;                 /* food art is drawn at twice the size, then scaled down */

  function F(px, w, hand) {
    if (hand) return '400 ' + px + 'px ' + HAND;
    return (w || 600) + ' ' + px + 'px ' + FONT;
  }

  /* the two display faces live in games/fonts; canvas needs them loaded first */
  if (document.fonts && document.fonts.load) {
    try {
      document.fonts.load('800 20px "Baloo 2"');
      document.fonts.load('600 20px "Baloo 2"');
      document.fonts.load('400 20px "Patrick Hand"');
    } catch (e) { /* the system font still works */ }
  }

  function hash(s) {
    var h = 2166136261, i;
    s = String(s);
    for (i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967296;
  }

  function shade(hex, f) {
    var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
    if (!m) return hex || '#888';
    var r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
    function q(v) { return Math.max(0, Math.min(255, Math.round(v + 255 * f))); }
    return 'rgb(' + q(r) + ',' + q(g) + ',' + q(b) + ')';
  }

  function makeCanvas(w, h) {
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w));
    cv.height = Math.max(1, Math.ceil(h));
    return cv;
  }

  function silhouette(art, colour) {
    var cv = makeCanvas(art.width, art.height);
    var c = cv.getContext('2d');
    c.drawImage(art, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = colour;
    c.fillRect(0, 0, cv.width, cv.height);
    return cv;
  }

  /* a marker line around the art: stamp the shape in a ring, then put the art on top */
  function inked(art, width, colour, shadow, outlineOnly) {
    var solid = silhouette(art, colour);
    var pad = Math.ceil(width + (shadow || 0)) + 3;
    var out = makeCanvas(art.width + pad * 2, art.height + pad * 2);
    var oc = out.getContext('2d');
    var i, a, r;
    if (shadow) {
      var dark = silhouette(art, '#24120a');
      oc.globalAlpha = 0.15;
      oc.drawImage(dark, pad + 1, pad + shadow);
      oc.drawImage(dark, pad + 1, pad + shadow + 1);
      oc.globalAlpha = 1;
    }
    for (i = 0; i < 18; i++) {
      a = i / 18 * Math.PI * 2;
      r = width * (0.8 + 0.2 * Math.sin(i * 2.4 + 1.1));
      oc.drawImage(solid, pad + Math.cos(a) * r, pad + Math.sin(a) * r);
    }
    if (!outlineOnly) oc.drawImage(art, pad, pad);
    return out;
  }

  function create(cfg) {
    var canvas = document.getElementById('game');
    var ctx = canvas.getContext('2d');

    var pal = {
      bg: '#f3e3c9', bar: '#2b1a12', card: '#fffaf0', ink: '#33241a',
      muted: '#8a7563', accent: '#d9532b', accent2: '#2f8f4e',
      wood: '#b97a3f', woodDark: '#8a5526', line: 'rgba(0,0,0,.12)'
    };
    if (cfg.palette) for (var key in cfg.palette) pal[key] = cfg.palette[key];

    var labels = { build: 'Build', cook: 'Cook', finish: 'Finish', speed: 'Speed', serve: 'Serve' };
    if (cfg.labels) for (var lk in cfg.labels) labels[lk] = cfg.labels[lk];

    var finishKind = cfg.finishKind || (cfg.hasCut ? 'cut' : 'none');
    var slices = cfg.cutSlices || 8;
    var items = cfg.items || [];
    var finishing = cfg.finishingItems || [];
    var fills = cfg.fills || [];
    var paintItems = cfg.paintItems || [];
    var stackItems = cfg.stack || [];
    var stationNames = cfg.steps || (finishKind === 'cut'
      ? ['Build', 'Cook', 'Cut', 'Serve']
      : finishKind === 'top'
        ? ['Build', 'Cook', 'Top', 'Serve']
        : ['Build', 'Cook', 'Serve']);

    function stepIndex() {
      if (state.station === 'build') return 0;
      if (state.station === 'cook') return 1;
      if (state.station === 'finish') return 2;
      return stationNames.length - 1;
    }

    var FILL_COLORS = {
      sauce: '#b8402c', cheese: '#f6d67f', batter: '#f4dfae', dough: '#e6c084',
      crust: '#d9a662', rice: '#f3f1e6', nori: '#2f4a34', bun: '#d99b52',
      bread: '#e2b978', shell: '#e8c25a', patty: '#7a4a2a', sausage: '#a8552e',
      espresso: '#3a2418', milk: '#f2ece2', wings: '#d99b52', cookie: '#d9a662',
      base: '#ef9ab0', wrapper: '#cfc7dd'
    };

    var buttons = [];
    var itemCache = {}, baseCache = {}, wallCache = null, paperTex = null;
    var saveKey = 'ug.papa.' + cfg.slug;
    var saved = { day: 1, cash: 0, best: 0, stars: {} };
    try {
      var raw = localStorage.getItem(saveKey);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o.day === 'number') {
          saved = {
            day: Math.max(1, o.day | 0),
            cash: o.cash | 0,
            best: o.best | 0,
            stars: o.stars || {}
          };
        }
      }
    } catch (e) { /* private mode */ }

    function blankPaint() {
      var g = {};
      for (var i = 0; i < paintItems.length; i++) {
        var a = new Float32Array(GRID * GRID);
        g[paintItems[i]] = a;
      }
      return g;
    }

    var state = {
      mode: 'title',
      day: saved.day,
      cash: saved.cash,
      best: saved.best,
      stars: saved.stars,
      qi: 0,
      qCount: 3,
      customer: null,
      order: [],
      placed: [],
      station: 'build',
      patience: 1,
      patienceMax: 70,
      cook: 0,
      cooking: false,
      cookScore: 0,
      cutAngle: -Math.PI / 2,
      cuts: [],
      cutScore: 0,
      flash: 0,
      results: null,
      tipToday: 0,
      starToday: 0,
      streak: 0,
      paused: false,
      help: false,
      muted: false,
      paint: blankPaint(),
      paintV: 0,
      spread: null,
      dragging: false,
      pointer: { x: 0, y: 0, inside: false },
      toast: '',
      toastT: 0,
      t: 0,
      titleT: 0,
      intro: null,
      ticketT: 1,
      stationT: 1,
      serveT: 1,
      dayEndT: 0,
      dayStarsShown: 0,
      starsShown: 0,
      foodKick: 0,
      cutsFx: []
    };
    var fx = [];
    try { state.muted = localStorage.getItem(saveKey + '.muted') === '1'; } catch (e) { /* ignore */ }

    /* Kitchen bot: a helper that reads the ticket and runs the shift for you.
       Turn it on from the title screen or the header. It uses the same moves
       a player uses: place items, paint, pull at the right moment, finish and serve. */
    var botKey = saveKey + '.bot';
    var bot = { on: false, t: 0, next: 0 };
    try { bot.on = localStorage.getItem(botKey) === '1'; } catch (e) { /* ignore */ }
    function toggleBot() {
      bot.on = !bot.on;
      bot.t = 0; bot.next = 0;
      try { localStorage.setItem(botKey, bot.on ? '1' : '0'); } catch (e) { /* ignore */ }
      sfx('tap');
      toast(bot.on ? 'Kitchen bot on: it will cook for you' : 'Kitchen bot off');
    }
    function botPaintOrder() {
      for (var i = 0; i < state.order.length; i++) {
        var it = state.order[i];
        if (paintItems.indexOf(it.id) < 0) continue;
        var arr = state.paint[it.id];
        if (!arr) continue;
        for (var yy = 0; yy < GRID; yy++) {
          for (var xx = 0; xx < GRID; xx++) {
            var nx = (xx + 0.5) / GRID * 2 - 1, ny = (yy + 0.5) / GRID * 2 - 1;
            if (nx * nx + ny * ny < 0.95) arr[yy * GRID + xx] = 0.95;
          }
        }
      }
      state.paintV++;
    }
    function updateBot(dt) {
      if (!bot.on || state.mode !== 'play' || state.help || state.paused) return;
      bot.t += dt;
      if (bot.t < 0.6) return;
      if (state.station === 'build') {
        if (state.t < bot.next) return;
        var c = counts(), missing = null, paintLeft = false, i, it;
        for (i = 0; i < state.order.length; i++) {
          it = state.order[i];
          if (paintItems.indexOf(it.id) >= 0) { if (paintCoverage(it.id) < 0.72) paintLeft = true; continue; }
          var want = Math.max(1, it.n || 1);
          if (fills.indexOf(it.id) >= 0) want = 1;
          if ((c[it.id] || 0) < want) { missing = it.id; break; }
        }
        if (missing) { addItem(missing); bot.next = state.t + 0.24; return; }
        if (paintLeft) { botPaintOrder(); bot.next = state.t + 0.35; return; }
        toCook(); bot.next = state.t + 0.2;
        return;
      }
      if (state.station === 'cook') {
        if (state.cooking && state.cook >= 0.77) takeOut(false);
        return;
      }
      if (state.station === 'finish') {
        if (state.t < bot.next) return;
        if (finishKind === 'cut') {
          if (state.cuts.length < slices) {
            commitCut(-Math.PI / 2 + state.cuts.length * (Math.PI * 2 / slices));
            bot.next = state.t + 0.28;
          }
          return;
        }
        if (finishKind === 'top') {
          var cc = {}, q, j;
          for (q = 0; q < state.placed.length; q++) if (state.placed[q].top) cc[state.placed[q].id] = (cc[state.placed[q].id] || 0) + 1;
          var topId = null;
          for (j = 0; j < state.order.length; j++) {
            var oit = state.order[j];
            if (!finishing.some(function (f) { return f.id === oit.id; })) continue;
            var w = Math.max(1, oit.n || 1);
            if ((cc[oit.id] || 0) < w) { topId = oit.id; break; }
          }
          if (topId) { addFinish(topId); bot.next = state.t + 0.24; return; }
          finishCustomer(false);
        }
        return;
      }
      if (state.station === 'serve') {
        if (state.t < bot.next) return;
        nextAfterServe();
        bot.next = state.t + 0.9;
      }
    }

    function save() {
      saved.day = state.day;
      saved.cash = state.cash;
      saved.best = Math.max(state.best, saved.best);
      saved.stars = state.stars;
      try {
        localStorage.setItem(saveKey, JSON.stringify({
          day: state.day, cash: state.cash, best: saved.best, stars: state.stars
        }));
      } catch (e) { /* ignore */ }
    }

    /* ---------------- sound ---------------- */

    var actx = null;
    function tone(freq, dur, type, vol, delay) {
      if (state.muted) return;
      try {
        if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
        if (actx.state === 'suspended') actx.resume();
        var t0 = actx.currentTime + (delay || 0);
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g);
        g.connect(actx.destination);
        o.start(t0);
        o.stop(t0 + dur + 0.02);
      } catch (e) { /* sound is optional */ }
    }
    function sfx(name) {
      if (name === 'tap') tone(520, 0.06, 'triangle', 0.05);
      else if (name === 'undo') tone(300, 0.08, 'triangle', 0.05);
      else if (name === 'oven') { tone(320, 0.1, 'sine', 0.05); tone(430, 0.12, 'sine', 0.04, 0.07); }
      else if (name === 'out') tone(680, 0.12, 'sine', 0.06);
      else if (name === 'cut') tone(770, 0.05, 'square', 0.025);
      else if (name === 'good') { tone(660, 0.12, 'sine', 0.06); tone(880, 0.18, 'sine', 0.05, 0.1); }
      else if (name === 'bad') tone(180, 0.24, 'sawtooth', 0.04);
      else if (name === 'coin') { tone(988, 0.09, 'sine', 0.05); tone(1319, 0.14, 'sine', 0.045, 0.08); }
      else if (name === 'day') { tone(523, 0.12, 'triangle', 0.05); tone(659, 0.12, 'triangle', 0.05, 0.12); tone(784, 0.2, 'triangle', 0.05, 0.24); }
      else if (name === 'stamp') { tone(170, 0.09, 'square', 0.045); tone(90, 0.14, 'sine', 0.06, 0.02); }
      else if (name === 'bell') { tone(1320, 0.22, 'sine', 0.045); tone(1760, 0.3, 'sine', 0.03, 0.05); }
      else if (name === 'drop') tone(420, 0.05, 'triangle', 0.035);
      else if (name === 'sizzle') { tone(2400, 0.12, 'sawtooth', 0.012); tone(1800, 0.1, 'sawtooth', 0.01, 0.05); }
      else if (name === 'star') { var sn = arguments[1] || 1; tone(660 + sn * 110, 0.12, 'sine', 0.05); tone(990 + sn * 110, 0.16, 'sine', 0.035, 0.06); }
    }
    function toggleSound() {
      state.muted = !state.muted;
      try { localStorage.setItem(saveKey + '.muted', state.muted ? '1' : '0'); } catch (e) { /* ignore */ }
      sfx('tap');
    }
    function openHelp() { state.help = true; }
    function closeHelp() { state.help = false; }

    function toast(msg) { state.toast = msg; state.toastT = 2; }

    /* ---------------- animation helpers ---------------- */
    function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
    function easeOutBack(t) {
      t = clamp(t, 0, 1);
      var c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }
    function addFx(p) {
      if (fx.length > 120) fx.shift();
      fx.push(p);
    }
    function burstFx(x, y, n, o) {
      o = o || {};
      var cols = o.cols || [o.col || '#fff3d6'];
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2;
        var sp = (o.speed || 120) * (0.35 + Math.random() * 0.75);
        addFx({
          kind: o.kind || 'dot',
          x: x + (Math.random() - 0.5) * (o.spread || 10),
          y: y + (Math.random() - 0.5) * (o.spread || 10),
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - (o.up || 0),
          g: o.g || 0, drag: o.drag || 0,
          t: 0, life: (o.life || 0.5) * (0.7 + Math.random() * 0.6),
          size: (o.size || 3) * (0.7 + Math.random() * 0.6),
          col: cols[Math.floor(Math.random() * cols.length)],
          rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 10
        });
      }
    }
    function updateFx(dt) {
      for (var i = fx.length - 1; i >= 0; i--) {
        var p = fx[i];
        p.t += dt;
        if (p.t >= p.life) { fx.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vy += (p.g || 0) * dt;
        if (p.drag) { var d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; }
      }
      for (var c = state.cutsFx.length - 1; c >= 0; c--) {
        state.cutsFx[c].t += dt;
        if (state.cutsFx[c].t > 0.35) state.cutsFx.splice(c, 1);
      }
    }
    function drawFx() {
      for (var i = 0; i < fx.length; i++) {
        var p = fx[i];
        var k = clamp(p.t / p.life, 0, 1);
        ctx.save();
        ctx.globalAlpha = (1 - k) * (p.kind === 'steam' ? 0.75 : 1);
        if (p.kind === 'ring') {
          ctx.strokeStyle = p.col;
          ctx.lineWidth = 2.6;
          circle(ctx, p.x, p.y, p.size + (p.grow || 22) * k);
          ctx.stroke();
        } else if (p.kind === 'star') {
          star(p.x, p.y, p.size * (0.55 + 0.45 * (1 - k)));
          ctx.fillStyle = p.col;
          ctx.fill();
        } else if (p.kind === 'confetti') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot + p.t * p.spin);
          ctx.fillStyle = p.col;
          ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
        } else {
          circle(ctx, p.x, p.y, p.size * (p.kind === 'steam' ? 0.6 + k * 1.3 : 1));
          ctx.fillStyle = p.col;
          ctx.fill();
        }
        ctx.restore();
      }
    }
    function drawSteam(cx, cy, spread, n, tt, strength) {
      ctx.save();
      ctx.lineCap = 'round';
      for (var i = 0; i < n; i++) {
        var ph = (tt * 0.32 + i / n) % 1;
        var x = cx + (i - (n - 1) / 2) * spread + Math.sin(tt * 1.7 + i * 2.3) * 10 * ph;
        var y = cy - ph * 92;
        var a = Math.sin(ph * Math.PI) * (strength == null ? 0.3 : strength);
        ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
        ctx.lineWidth = 6 + ph * 5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x - 12, y - 14, x + 14, y - 26, x + Math.sin(tt * 2 + i) * 8, y - 40);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* ---------------- flow ---------------- */

    function startDay(day, skipIntro) {
      state.day = day;
      state.qi = 0;
      state.qCount = Math.min(7, 2 + day);
      state.tipToday = 0;
      state.starToday = 0;
      state.streak = 0;
      state.customer = null;
      state.order = [];
      state.placed = [];
      state.paint = blankPaint();
      state.paintV++;
      state.spread = null;
      state.station = 'build';
      state.patience = 1;
      state.results = null;
      state.ticketT = 0;
      state.stationT = 0;
      state.serveT = 1;
      state.starsShown = 0;
      state.foodKick = 0;
      state.cutsFx.length = 0;
      fx.length = 0;
      if (skipIntro) {
        state.mode = 'play';
        state.intro = null;
        spawnCustomer();
      } else {
        state.mode = 'intro';
        state.intro = { t: 0, dur: 1.9, day: day };
        sfx('bell');
      }
    }
    function finishIntro() {
      if (state.mode !== 'intro') return;
      state.mode = 'play';
      state.intro = null;
      spawnCustomer();
      sfx('day');
    }

    var NAMES = ['Mia', 'Leo', 'Sam', 'Nora', 'Kai', 'Ivy', 'Ben', 'Zoe', 'Rex', 'Ada',
      'Pip', 'Jo', 'Max', 'Lily', 'Omar', 'Tess', 'Ruth', 'Enzo', 'Cleo', 'Hugo',
      'Nina', 'Ravi', 'Tara', 'Finn', 'Gus', 'Maya', 'Otto', 'Sara'];

    function spawnCustomer() {
      if (state.qi >= state.qCount) {
        state.mode = 'dayEnd';
        state.dayEndT = 0;
        state.dayStarsShown = 0;
        burstFx(500, 60, 46, { kind: 'confetti', cols: ['#f2b322', '#2f8f4e', '#d9532b', '#3b82f6', '#ec4899', '#8b5cf6'], speed: 260, up: 60, spread: 520, life: 2.2, size: 5, g: 190, drag: 0.5 });
        sfx('day');
        save();
        return;
      }
      state.qi++;
      state.ticketT = 0;
      state.stationT = 0;
      state.serveT = 1;
      state.starsShown = 0;
      state.foodKick = 0;
      state.cutsFx.length = 0;
      sfx('stamp');
      var used = [];
      state.customer = {
        name: pick(NAMES),
        skin: pick(['#f2c9a0', '#e0a878', '#c68a5c', '#8d5524', '#f7d9b8', '#a9714b']),
        hair: pick(['#2b1b12', '#5a3825', '#a0522d', '#1f2937', '#7c3aed', '#b45309']),
        shirt: pick(['#e4572e', '#2f9e44', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#0ea5e9']),
        hat: pick(['#e4572e', '#2f9e44', '#3b82f6', '#f59e0b', '#111827'])
      };
      state.order = cfg.makeOrder(state.day).filter(function (it) { return used.indexOf(it.id) < 0 && used.push(it.id); });
      state.placed = [];
      state.paint = blankPaint();
      state.paintV++;
      state.spread = null;
      state.station = 'build';
      state.patience = 1;
      state.patienceMax = Math.max(46, 88 - state.day * 6);
      state.cook = 0;
      state.cooking = false;
      state.cookScore = 0;
      state.cutAngle = -Math.PI / 2;
      state.cuts = [];
      state.cutScore = 0;
      state.flash = 0;
      state.results = null;
    }

    function counts() {
      var c = {}, i, id;
      for (i = 0; i < state.placed.length; i++) {
        id = state.placed[i].id;
        c[id] = (c[id] || 0) + 1;
      }
      for (i = 0; i < paintItems.length; i++) {
        var k = paintItems[i];
        if (paintCoverage(k) > 0.18) c[k] = Math.max(c[k] || 0, 1);
      }
      return c;
    }

    function paintCoverage(id) {
      var g = state.paint[id];
      if (!g) return 0;
      var n = 0, i;
      for (i = 0; i < g.length; i++) if (g[i] > 0.35) n++;
      return n / g.length;
    }

    function itemById(id) {
      var i;
      for (i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
      for (i = 0; i < finishing.length; i++) if (finishing[i].id === id) return finishing[i];
      return null;
    }

    function addItem(id) {
      if (state.station !== 'build') return;
      var it = itemById(id);
      if (it && it.paint) { state.spread = state.spread === id ? null : id; sfx('tap'); return; }
      if (stackItems.indexOf(id) >= 0) {
        if ((counts()[id] || 0) >= 8) return;
        var sa = Math.random() * Math.PI * 2;
        var sr = Math.sqrt(Math.random()) * (cfg.spread || 0.56);
        state.placed.push({ id: id, x: Math.cos(sa) * sr, y: Math.sin(sa) * sr, rot: Math.random() * 6.28, t: 0 });
        dropFx(Math.cos(sa) * sr, Math.sin(sa) * sr);
        return;
      }
      if (fills.indexOf(id) >= 0) {
        if ((counts()[id] || 0) >= 1) return;
      }
      var a = Math.random() * Math.PI * 2;
      var r = Math.sqrt(Math.random()) * (cfg.spread || 0.56);
      state.placed.push({ id: id, x: Math.cos(a) * r, y: Math.sin(a) * r, rot: Math.random() * 6.28, t: 0 });
      dropFx(Math.cos(a) * r, Math.sin(a) * r);
    }
    function dropFx(nx, ny) {
      var spot = foodSpot();
      var px = spot.x + nx * spot.r, py = spot.y + ny * spot.r;
      state.foodKick = 0.22;
      sfx('drop');
      burstFx(px, py, 5, { kind: 'crumb', col: '#fff3d6', speed: 70, life: 0.32, size: 2.4, g: 190 });
      addFx({ kind: 'ring', x: px, y: py, vx: 0, vy: 0, t: 0, life: 0.26, size: 8, grow: 26, col: 'rgba(255,248,225,.85)' });
    }

    function addFinish(id) {
      if (state.station !== 'finish' || finishKind !== 'top') return;
      var a = Math.random() * Math.PI * 2;
      var r = Math.sqrt(Math.random()) * (cfg.spread || 0.5);
      state.placed.push({ id: id, x: Math.cos(a) * r, y: Math.sin(a) * r, rot: Math.random() * 6.28, top: true, t: 0 });
      dropFx(Math.cos(a) * r, Math.sin(a) * r);
    }

    function undo() {
      if (state.station !== 'build' && !(state.station === 'finish' && finishKind === 'top')) return;
      if (state.station === 'finish') {
        for (var i = state.placed.length - 1; i >= 0; i--) {
          if (state.placed[i].top) { state.placed.splice(i, 1); break; }
        }
      } else {
        var last = state.placed.length - 1;
        if (last >= 0 && paintItems.indexOf(state.placed[last].id) < 0) state.placed.pop();
        else if (state.spread) state.paint[state.spread] = new Float32Array(GRID * GRID);
        else state.placed.pop();
      }
      sfx('undo');
    }

    function clearPaint() {
      for (var i = 0; i < paintItems.length; i++) state.paint[paintItems[i]] = new Float32Array(GRID * GRID);
      state.paintV++;
      sfx('undo');
    }

    function toCook() {
      if (state.station !== 'build' || !state.placed.length) return;
      state.station = 'cook';
      state.stationT = 0;
      state.foodKick = 0.22;
      state.cooking = true;
      state.cook = 0;
      sfx('oven');
      sfx('sizzle');
    }

    function takeOut(auto) {
      if (state.station !== 'cook' || !state.cooking) return;
      state.cooking = false;
      var v = state.cook;
      var d = Math.abs(v - 0.77);
      state.cookScore = auto ? 0 : clamp(1 - d / 0.19, 0, 1);
      sfx(auto ? 'bad' : state.cookScore > 0.55 ? 'out' : 'bad');
      var spot = foodSpot();
      burstFx(spot.x, spot.y - 10, 10, { kind: 'steam', col: 'rgba(255,255,255,.55)', speed: 40, up: 50, spread: 90, life: 0.8, size: 7, g: -20 });
      if (!auto && state.cookScore > 0.55) burstFx(spot.x, spot.y, 10, { kind: 'star', cols: ['#ffe08a', '#8fe3a0'], speed: 120, life: 0.6, size: 5, g: 40 });
      state.stationT = 0;
      if (finishKind === 'cut' || finishKind === 'top') {
        state.station = 'finish';
        state.cutAngle = -Math.PI / 2;
      } else {
        finishCustomer(false);
      }
    }

    function commitCut(angle) {
      if (state.station !== 'finish' || finishKind !== 'cut' || state.cuts.length >= slices) return;
      var target = -Math.PI / 2 + state.cuts.length * (Math.PI * 2 / slices);
      var err = Math.abs(angDiff(angle, target));
      var piece = clamp(1 - err / 0.30, 0, 1);
      state.cuts.push({ a: angle, p: piece });
      state.flash = 0.3;
      state.cutsFx.push({ a: angle, t: 0 });
      var ccx = 660, ccy = 246, cR = cfg.radius || 124;
      for (var ci = 0; ci < 6; ci++) {
        var cr = cR * (0.25 + Math.random() * 0.75);
        addFx({ kind: 'crumb', x: ccx + Math.cos(angle) * cr, y: ccy + Math.sin(angle) * cr, vx: Math.cos(angle + 1.57) * (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 50, g: 220, t: 0, life: 0.4 + Math.random() * 0.2, size: 2.6, col: '#ffe9b8', rot: 0, spin: 0 });
      }
      sfx('cut');
      if (state.cuts.length === slices) {
        var sum = 0;
        for (var i = 0; i < state.cuts.length; i++) sum += state.cuts[i].p;
        state.cutScore = sum / slices;
        finishCustomer(false);
      }
    }

    function cutAtPointer() {
      var p = state.pointer;
      var cx = 660, cy = 250;
      commitCut(Math.atan2(p.y - cy, p.x - cx));
    }

    function buildScore() {
      var c = counts(), err = 0, total = 0, used = {}, i, it, id;
      for (i = 0; i < state.order.length; i++) {
        it = state.order[i];
        if (finishing.length && finishing.some(function (f) { return f.id === it.id; })) continue;
        if (paintItems.indexOf(it.id) >= 0) { used[it.id] = true; continue; }
        total += Math.max(1, it.n);
        err += Math.abs((c[it.id] || 0) - it.n);
        used[it.id] = true;
      }
      for (id in c) {
        if (!used[id] && paintItems.indexOf(id) < 0 && itemById(id) && finishing.indexOf(itemById(id)) < 0) err += c[id];
      }
      var countScore = clamp(1 - err / Math.max(1, total + 2), 0, 1);
      var pScore = 1, pn = 0;
      for (i = 0; i < paintItems.length; i++) {
        if (used[paintItems[i]]) {
          pScore = Math.min(pScore, clamp(paintCoverage(paintItems[i]) / 0.78, 0, 1));
          pn++;
        }
      }
      return pn ? countScore * 0.62 + pScore * 0.38 : countScore;
    }

    function finishScore() {
      if (finishKind === 'cut') return state.cutScore;
      if (finishKind !== 'top') return 1;
      var c = {}, i, it, id, err = 0, total = 0;
      for (i = 0; i < state.placed.length; i++) {
        if (!state.placed[i].top) continue;
        id = state.placed[i].id;
        c[id] = (c[id] || 0) + 1;
      }
      for (i = 0; i < state.order.length; i++) {
        it = state.order[i];
        if (!finishing.some(function (f) { return f.id === it.id; })) continue;
        total += Math.max(1, it.n);
        err += Math.abs((c[it.id] || 0) - it.n);
      }
      return clamp(1 - err / Math.max(1, total + 1), 0, 1);
    }

    function finishCustomer(left) {
      state.cooking = false;
      var b = left ? 0 : buildScore();
      var ck = left ? 0 : state.cookScore;
      var f = left ? 0 : finishScore();
      var p = left ? 0 : clamp(state.patience, 0, 1);
      var total;
      if (finishKind === 'none') total = b * 0.58 + ck * 0.27 + p * 0.15;
      else if (finishKind === 'cut') total = b * 0.44 + ck * 0.26 + f * 0.15 + p * 0.15;
      else total = b * 0.42 + ck * 0.24 + f * 0.19 + p * 0.15;
      if (left) total = 0;
      var stars = left ? 0 : clamp(Math.round(total * 5), 1, 5);
      var tip = left ? 0 : Math.round((2 + total * 6) * (0.55 + 0.45 * p));
      state.streak = (!left && stars >= 4) ? state.streak + 1 : 0;
      var bonus = (!left && state.streak >= 3) ? 2 : 0;
      tip += bonus;
      state.cash += tip;
      state.tipToday += tip;
      state.starToday += stars;
      if (tip > state.best) state.best = tip;
      state.results = {
        build: b, cook: ck, finish: f, speed: p,
        total: total, stars: stars, tip: tip, left: left,
        bonus: bonus, streak: state.streak
      };
      state.station = 'serve';
      state.stationT = 0;
      state.serveT = 0;
      state.starsShown = 0;
      state.cutsFx.length = 0;
      if (!left) {
        burstFx(660, 250, 26, { kind: 'confetti', cols: ['#f2b322', '#2f8f4e', '#d9532b', '#3b82f6', '#ec4899'], speed: 200, life: 1.3, size: 5, g: 260, drag: 0.8 });
        burstFx(500, 170, 10, { kind: 'star', cols: ['#f2b322', '#ffe08a'], speed: 110, life: 0.9, size: 6, g: 60 });
      }
      sfx(left ? 'bad' : total > 0.85 ? 'good' : 'out');
      save();
    }

    function nextAfterServe() {
      if (state.qi >= state.qCount) {
        state.mode = 'dayEnd';
        state.dayEndT = 0;
        state.dayStarsShown = 0;
        state.stars[state.day] = Math.max(1, Math.round(state.starToday / Math.max(1, state.qCount * 5) * 5));
        burstFx(500, 60, 46, { kind: 'confetti', cols: ['#f2b322', '#2f8f4e', '#d9532b', '#3b82f6', '#ec4899', '#8b5cf6'], speed: 260, up: 60, spread: 520, life: 2.2, size: 5, g: 190, drag: 0.5 });
        sfx('day');
        save();
      } else {
        spawnCustomer();
      }
    }

    function primary() {
      if (state.help) { closeHelp(); return; }
      if (state.mode === 'title') { startDay(saved.day); return; }
      if (state.mode === 'intro') { finishIntro(); return; }
      if (state.mode === 'dayEnd') { startDay(state.day + 1); return; }
      if (state.station === 'build') {
        if (state.placed.length) toCook();
      } else if (state.station === 'cook') {
        if (state.cooking) takeOut(false);
      } else if (state.station === 'finish') {
        if (finishKind === 'cut') cutAtPointer();
        else finishCustomer(false);
      } else if (state.station === 'serve') {
        nextAfterServe();
      }
    }

    function update(dt) {
      state.t += dt;
      if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
      if (state.toastT > 0) state.toastT = Math.max(0, state.toastT - dt);
      updateFx(dt);
      if (state.mode === 'title') { state.titleT += dt; return; }
      if (state.mode === 'intro') {
        state.intro.t += dt;
        if (state.intro.t >= state.intro.dur) finishIntro();
        return;
      }
      if (state.mode === 'dayEnd') {
        state.dayEndT += dt;
        var rating = state.stars[state.day] || 0;
        var shown = clamp(Math.floor((state.dayEndT - 0.45) / 0.16) + 1, 0, rating);
        if (shown > state.dayStarsShown) { state.dayStarsShown = shown; sfx('star', shown); }
        return;
      }
      if (state.mode !== 'play') return;
      if (state.paused || state.help) return;
      state.ticketT += dt;
      state.stationT += dt;
      if (state.station === 'serve') {
        state.serveT += dt;
        if (state.results && !state.results.left) {
          var sn = 0;
          for (var si = 0; si < 5; si++) if (si < state.results.stars && state.serveT >= 0.3 + si * 0.13) sn++;
          if (sn > state.starsShown) { state.starsShown = sn; sfx('star', sn); }
        }
      }
      for (var pi = 0; pi < state.placed.length; pi++) {
        if (state.placed[pi].t != null && state.placed[pi].t < 1) state.placed[pi].t = Math.min(1, state.placed[pi].t + dt / 0.28);
      }
      if (state.foodKick > 0) state.foodKick = Math.max(0, state.foodKick - dt);
      if (state.station !== 'serve') {
        state.patience -= dt / state.patienceMax;
        if (state.patience <= 0) {
          state.patience = 0;
          finishCustomer(true);
          return;
        }
      }
      if (state.station === 'cook' && state.cooking) {
        state.cook = Math.min(1, state.cook + dt / (cfg.cookTime || 7));
        if (state.cook >= 1) takeOut(true);
      }
      if (bot.on && state.mode === 'play') updateBot(dt);
    }

    /* ---------------- drawing helpers ---------------- */

    function text(str, x, y, size, weight, color, align, hand) {
      ctx.font = hand ? F(size, weight, true) : F(size, weight);
      ctx.fillStyle = color || pal.ink;
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(str, x, y);
    }

    function paper() {
      if (paperTex) return paperTex;
      var size = 210, cv = makeCanvas(size, size), c = cv.getContext('2d'), i;
      for (i = 0; i < 3000; i++) {
        var x = Math.random() * size, y = Math.random() * size, v = Math.random();
        c.fillStyle = v > 0.52
          ? 'rgba(96,60,32,' + (0.02 + Math.random() * 0.05).toFixed(3) + ')'
          : 'rgba(255,252,240,' + (0.03 + Math.random() * 0.08).toFixed(3) + ')';
        c.fillRect(x, y, v > 0.9 ? 2 : 1, 1);
      }
      paperTex = ctx.createPattern(cv, 'repeat');
      return paperTex;
    }

    function grain(x, y, w, h, alpha) {
      ctx.save();
      rr(ctx, x, y, w, h, 0);
      ctx.clip();
      ctx.globalAlpha = alpha == null ? 0.5 : alpha;
      ctx.fillStyle = paper();
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }

    function panel(x, y, w, h, fill, radius) {
      var r = radius || 18;
      rr(ctx, x + 3, y + 6, w, h, r);
      ctx.fillStyle = 'rgba(52,30,16,.22)';
      ctx.fill();
      rr(ctx, x, y, w, h, r);
      ctx.fillStyle = fill;
      ctx.fill();
      grain(x, y, w, h, 0.5);
      rr(ctx, x, y, w, h, r);
      ctx.strokeStyle = 'rgba(63,36,22,.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      rr(ctx, x + 3, y + 3, w - 6, h - 6, Math.max(2, r - 3));
      ctx.strokeStyle = 'rgba(255,255,255,.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    function woodGrain(x, y, w, h, seed) {
      ctx.save();
      rr(ctx, x, y, w, h, 16);
      ctx.clip();
      ctx.lineWidth = 1.4;
      for (var i = 0; i < 24; i++) {
        var yy = y + (i + 0.5) * h / 24 + (hash(seed + ':' + i) - 0.5) * 7;
        ctx.strokeStyle = i % 3 ? shade(pal.wood, -0.16) : shade(pal.wood, 0.18);
        ctx.globalAlpha = i % 3 ? 0.34 : 0.3;
        ctx.beginPath();
        ctx.moveTo(x, yy);
        for (var xx = x; xx < x + w; xx += 42) {
          ctx.lineTo(xx + 42, yy + Math.sin((xx + i * 19 + seed.length * 7) * 0.02) * 3.2);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    /* A station counter in the shop style: thick dark frame, a wood top and a
       small plate with the station name. */
    function stationFrame(x, y, w, h, fill, label, seed, noGrain, plateLeft) {
      rr(ctx, x + 4, y + 9, w, h, 22);
      ctx.fillStyle = 'rgba(40,20,8,.30)';
      ctx.fill();

      rr(ctx, x, y, w, h, 22);
      ctx.fillStyle = shade(fill || pal.wood, -0.38);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();

      rr(ctx, x + 7, y + 9, w - 14, h - 16, 16);
      ctx.fillStyle = fill || pal.wood;
      ctx.fill();
      if (!noGrain) woodGrain(x + 7, y + 9, w - 14, h - 16, seed || 'station');
      rr(ctx, x + 7, y + 9, w - 14, 12, 8);
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.fill();
      rr(ctx, x + 7, y + h - 17, w - 14, 10, 5);
      ctx.fillStyle = 'rgba(38,18,6,.15)';
      ctx.fill();

      if (label) {
        ctx.font = F(15, 800);
        var tw = ctx.measureText(label.toUpperCase()).width;
        var pw = Math.max(132, tw + 46), ph = 30;
        var px = plateLeft ? x + 24 : x + w / 2 - pw / 2;
        var py = plateLeft ? y + 14 : y - 13;
        rr(ctx, px + 2, py + 4, pw, ph, 9);
        ctx.fillStyle = 'rgba(40,20,8,.28)';
        ctx.fill();
        rr(ctx, px, py, pw, ph, 9);
        var pg = ctx.createLinearGradient(0, py, 0, py + ph);
        pg.addColorStop(0, '#fff6e2');
        pg.addColorStop(1, '#e8cfa6');
        ctx.fillStyle = pg;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        circle(ctx, px + 12, py + ph / 2, 2.6);
        ctx.fillStyle = '#9a774f';
        ctx.fill();
        circle(ctx, px + pw - 12, py + ph / 2, 2.6);
        ctx.fill();
        text(label.toUpperCase(), px + pw / 2, py + 21, 14, 800, pal.ink, 'center');
      }
    }

    function bell(x, y, s) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(40,20,8,.16)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      rr(ctx, -14, -2, 28, 5, 2.5);
      ctx.fillStyle = '#b9b9c4';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, -2);
      ctx.bezierCurveTo(-11, -16, 11, -16, 10, -2);
      ctx.closePath();
      var g = ctx.createLinearGradient(-10, -15, 10, 0);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(0.5, '#e8c050');
      g.addColorStop(1, '#b98a20');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      circle(ctx, 0, -16, 3.2);
      ctx.fillStyle = '#d8b04a';
      ctx.fill();
      ctx.stroke();
      circle(ctx, 0, -1, 2.1);
      ctx.fillStyle = '#6d5a3a';
      ctx.fill();
      ctx.restore();
    }

    function paperBag(x, y, s) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = '#fffaf0';
      rr(ctx, 3, -19, 11, 15, 1);
      ctx.fill();
      ctx.strokeStyle = 'rgba(63,36,22,.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      rr(ctx, -18, -7, 36, 34, 4);
      ctx.fillStyle = '#d9b07a';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.stroke();
      rr(ctx, -15, -11, 30, 8, 2);
      ctx.fillStyle = '#c99a5f';
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120,76,36,.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -5);
      ctx.lineTo(-7, 25);
      ctx.moveTo(7, -5);
      ctx.lineTo(7, 25);
      ctx.stroke();
      ctx.restore();
    }

    function receiptPaper(x, y, s) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.beginPath();
      ctx.moveTo(-10, -20);
      ctx.lineTo(10, -20);
      ctx.lineTo(10, 16);
      for (var i = 0; i < 4; i++) {
        ctx.lineTo(10 - (i + 0.5) * 5, 19);
        ctx.lineTo(10 - (i + 1) * 5, 16);
      }
      ctx.lineTo(-10, 16);
      ctx.closePath();
      ctx.fillStyle = '#fffdf4';
      ctx.fill();
      ctx.strokeStyle = 'rgba(63,36,22,.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(90,60,36,.35)';
      ctx.lineWidth = 1.4;
      for (var l = 0; l < 4; l++) {
        ctx.beginPath();
        ctx.moveTo(-6, -12 + l * 7);
        ctx.lineTo(l % 2 ? 2 : 6, -12 + l * 7);
        ctx.stroke();
      }
      ctx.restore();
    }

    function plateStack(x, y, s) {
      ctx.fillStyle = 'rgba(40,20,8,.16)';
      ctx.beginPath();
      ctx.ellipse(x, y + 5, 40 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      for (var i = 4; i >= 0; i--) {
        ctx.beginPath();
        ctx.ellipse(x, y - i * 6 * s, 34 * s, 9 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = i === 4 ? '#fffaf0' : '#efe3ce';
        ctx.fill();
        ctx.strokeStyle = 'rgba(63,36,22,.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        if (i === 4) {
          ctx.beginPath();
          ctx.ellipse(x, y - i * 6 * s, 26 * s, 6 * s, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(120,86,50,.30)';
          ctx.stroke();
        }
      }
    }

    function rollingPin(x, y, s, angle) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle || 0);
      ctx.scale(s, s);
      rr(ctx, -58, -4, 22, 8, 4);
      ctx.fillStyle = '#b98a4e';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      rr(ctx, 36, -4, 22, 8, 4);
      ctx.fill();
      ctx.stroke();
      rr(ctx, -36, -8, 72, 16, 8);
      ctx.fillStyle = '#e0bd86';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      rr(ctx, -30, -4.5, 60, 4, 2);
      ctx.fillStyle = 'rgba(255,255,255,.32)';
      ctx.fill();
      ctx.restore();
    }

    function sauceBowl(x, y, s, colour) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      /* the bowl body, then the rim and the sauce inside */
      ctx.beginPath();
      ctx.ellipse(0, 3, 30, 16, 0, 0, Math.PI);
      ctx.fillStyle = '#c9803f';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 2, 30, 11, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#e8b274';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 2, 23, 7.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = colour || '#b8402c';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-7, 0, 8, 3, -0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,.20)';
      ctx.fill();
      ctx.save();
      ctx.translate(14, -8);
      ctx.rotate(-0.55);
      rr(ctx, 0, -3, 30, 6, 3);
      ctx.fillStyle = '#e8d8bc';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }

    function hangingLamp(x, top, len, s) {
      ctx.strokeStyle = '#4a3524';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + len);
      ctx.stroke();
      ctx.save();
      ctx.translate(x, top + len);
      ctx.scale(s, s);
      var g = ctx.createLinearGradient(0, 4, 0, 86);
      g.addColorStop(0, 'rgba(255,226,150,.30)');
      g.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-20, 4);
      ctx.lineTo(20, 4);
      ctx.lineTo(46, 86);
      ctx.lineTo(-46, 86);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.quadraticCurveTo(0, -30, 24, 0);
      ctx.closePath();
      ctx.fillStyle = '#b9552f';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 2, 24, 6, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#f7d27a';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function menuBoard(x, y, w, h) {
      rr(ctx, x + 3, y + 6, w, h, 10);
      ctx.fillStyle = 'rgba(40,20,8,.3)';
      ctx.fill();
      rr(ctx, x, y, w, h, 10);
      ctx.fillStyle = '#7a4a2a';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      rr(ctx, x + 8, y + 8, w - 16, h - 16, 6);
      ctx.fillStyle = '#2f3b33';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.12)';
      ctx.lineWidth = 1;
      ctx.stroke();
      text('TODAY', x + w / 2, y + 30, 12, 800, 'rgba(255,250,225,.75)', 'center');
      text('MENU', x + w / 2, y + 48, 17, 800, '#fff4d8', 'center');
      ctx.strokeStyle = 'rgba(255,244,216,.55)';
      ctx.lineWidth = 2;
      for (var i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 18, y + 66 + i * 14);
        ctx.lineTo(x + w - 18, y + 66 + i * 14);
        ctx.stroke();
      }
    }

    function star(cx, cy, r) {
      ctx.beginPath();
      for (var i = 0; i < 10; i++) {
        var a = -Math.PI / 2 + i * Math.PI / 5;
        var rad = i % 2 ? r * 0.45 : r;
        ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      }
      ctx.closePath();
    }

    function iconButton(cx, cy, r, glyph, action) {
      circle(ctx, cx, cy, r);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.26)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      glyph();
      button(cx - r, cy - r, r * 2, r * 2, '', action, { kind: 'hit' });
    }

    function speakerGlyph(cx, cy, muted) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(cx - 6, cy - 4, 4, 8);
      ctx.beginPath();
      ctx.moveTo(cx - 2, cy - 4);
      ctx.lineTo(cx + 3, cy - 8);
      ctx.lineTo(cx + 3, cy + 8);
      ctx.lineTo(cx - 2, cy + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx + 4.5, cy, 6, -0.9, 0.9);
      ctx.stroke();
      if (muted) {
        ctx.strokeStyle = '#ffb4a8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy + 8);
        ctx.lineTo(cx + 11, cy - 8);
        ctx.stroke();
      }
    }

    function wrap(str, maxW, size, weight, hand) {
      ctx.font = hand ? F(size, weight, true) : F(size, weight);
      var words = str.split(' ');
      var lines = [], line = '', i, test;
      for (i = 0; i < words.length; i++) {
        test = line ? line + ' ' + words[i] : words[i];
        if (ctx.measureText(test).width > maxW && line) {
          lines.push(line);
          line = words[i];
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
      return lines;
    }

    function button(x, y, w, h, label, action, opts) {
      opts = opts || {};
      buttons.push({
        x: x, y: y, w: w, h: h, label: label, action: action,
        disabled: !!opts.disabled, kind: opts.kind || 'plain', icon: opts.icon,
        count: opts.count || 0, modal: !!opts.modal, hint: opts.hint || ''
      });
    }

    function drawButton(b) {
      if (b.kind === 'hit') return;
      if (b.icon) { drawBin(b); return; }
      ctx.save();
      ctx.globalAlpha = b.disabled ? 0.42 : 1;

      var tilt = (hash(b.label + ':' + Math.round(b.x) + ':' + Math.round(b.y)) - 0.5) * 0.014;
      var bcx = b.x + b.w / 2, bcy = b.y + b.h / 2;
      ctx.translate(bcx, bcy);
      ctx.rotate(tilt);
      ctx.translate(-bcx, -bcy);

      rr(ctx, b.x + 2.5, b.y + 5, b.w, b.h, 15);
      ctx.fillStyle = 'rgba(52,30,16,.26)';
      ctx.fill();

      rr(ctx, b.x, b.y, b.w, b.h, 15);
      if (b.kind === 'primary') {
        var g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
        g.addColorStop(0, shade(pal.accent, 0.1));
        g.addColorStop(1, shade(pal.accent, -0.06));
        ctx.fillStyle = g;
      } else if (b.kind === 'ghost') {
        ctx.fillStyle = '#fff5e2';
      } else {
        ctx.fillStyle = '#fffdf6';
      }
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();

      rr(ctx, b.x + 3, b.y + 3, b.w - 6, Math.max(7, b.h * 0.32), 9);
      ctx.fillStyle = b.kind === 'primary' ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.62)';
      ctx.fill();

      var tx = b.x + b.w / 2;
      if (b.icon) {
        itemAt(b.icon, b.x + 23, b.y + b.h / 2, 0.52, 0);
        tx = b.x + 22 + (b.w - 22) / 2;
      }
      if (b.hint) text(b.hint, b.x + 9, b.y + b.h - 7, 12, 400, 'rgba(80,50,30,.5)', 'left', true);
      ctx.font = F(b.w < 125 ? 13.5 : 17, 700);
      ctx.fillStyle = b.kind === 'primary' ? '#fffaf2' : pal.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, tx, b.y + b.h / 2 + 1);

      if (b.count > 0) {
        circle(ctx, b.x + b.w - 3, b.y + 3, 10);
        ctx.fillStyle = pal.accent2;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = F(11, 700);
        ctx.fillText('x' + b.count, b.x + b.w - 3, b.y + 4);
      }
      ctx.restore();
    }

    /* an ingredient bin: dark steel tray, the food in the well, a paper label */
    function drawBin(b) {
      ctx.save();
      ctx.globalAlpha = b.disabled ? 0.42 : 1;
      rr(ctx, b.x + 2, b.y + 4, b.w, b.h, 10);
      ctx.fillStyle = 'rgba(52,30,16,.30)';
      ctx.fill();

      rr(ctx, b.x, b.y, b.w, b.h, 10);
      var g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      g.addColorStop(0, '#91613a');
      g.addColorStop(0.55, '#6d4526');
      g.addColorStop(1, '#4e2f18');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      rr(ctx, b.x + 5, b.y + 6, b.w - 10, b.h - 12, 7);
      var wg = ctx.createLinearGradient(0, b.y + 6, 0, b.y + b.h - 6);
      wg.addColorStop(0, '#3a2418');
      wg.addColorStop(1, '#5a3c26');
      ctx.fillStyle = wg;
      ctx.fill();
      rr(ctx, b.x + 5, b.y + 6, b.w - 10, 5, 3);
      ctx.fillStyle = 'rgba(255,255,255,.20)';
      ctx.fill();

      var glow = ctx.createRadialGradient(b.x + 26, b.y + b.h / 2, 2, b.x + 26, b.y + b.h / 2, 26);
      glow.addColorStop(0, 'rgba(255,240,200,.28)');
      glow.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(b.x + 4, b.y + 6, 46, b.h - 12);

      itemAt(b.icon, b.x + 26, b.y + b.h / 2, 0.56, 0);

      ctx.font = F(12, 700);
      ctx.fillStyle = '#fff4df';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      var label = b.label;
      while (ctx.measureText(label).width > b.w - 36 && label.length > 4) label = label.slice(0, -2) + '…';
      ctx.fillText(label, b.x + 47, b.y + b.h / 2 + 1);

      if (b.count > 0) {
        circle(ctx, b.x + b.w - 4, b.y + 5, 10);
        ctx.fillStyle = pal.accent2;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = F(11, 700);
        ctx.textAlign = 'center';
        ctx.fillText('x' + b.count, b.x + b.w - 4, b.y + 6);
      }
      ctx.restore();
    }

    function drawButtons() {
      for (var i = 0; i < buttons.length; i++) drawButton(buttons[i]);
    }

    /* every ingredient gets a drawn outline and a soft shadow, then is cached */
    function itemSprite(id) {
      var key = cfg.slug + '|' + id;
      if (itemCache[key]) return itemCache[key];
      var box = 112 * SP;
      var art = makeCanvas(box, box);
      var ac = art.getContext('2d');
      ac.setTransform(SP, 0, 0, SP, box / 2, box / 2);
      try { cfg.drawItem(ac, id, 0, 0, 1, 0); } catch (e) { /* keep the game running */ }
      /* one soft light from the top left: gives every piece a little volume */
      ac.setTransform(1, 0, 0, 1, 0, 0);
      ac.globalCompositeOperation = 'source-atop';
      var lg = ac.createLinearGradient(0, 0, box, box);
      lg.addColorStop(0, 'rgba(255,246,220,.26)');
      lg.addColorStop(0.46, 'rgba(255,255,255,0)');
      lg.addColorStop(1, 'rgba(40,20,10,.2)');
      ac.fillStyle = lg;
      ac.fillRect(0, 0, box, box);
      ac.globalCompositeOperation = 'source-over';
      var sp = inked(art, 2.2 * SP, INK, 2.4 * SP);
      itemCache[key] = sp;
      return sp;
    }

    function itemAt(id, x, y, s, rot, alpha) {
      if (!cfg.drawItem) return;
      var sp = itemSprite(id);
      var k = (s == null ? 1 : s) / SP;
      var w = sp.width * k, h = sp.height * k;
      ctx.save();
      if (alpha != null) ctx.globalAlpha = alpha;
      if (rot) { ctx.translate(x, y); ctx.rotate(rot); x = 0; y = 0; }
      ctx.drawImage(sp, x - w / 2, y - h / 2, w, h);
      ctx.restore();
    }

    function baseSlot(R) {
      var key = cfg.slug + '|' + Math.round(R);
      var slot = baseCache[key];
      if (!slot) {
        var box = Math.ceil(R * 3.2);
        slot = {
          box: box, art: makeCanvas(box * SP, box * SP),
          ink: null, mask: null, warm: null, charred: null, sig: ''
        };
        baseCache[key] = slot;
      }
      return slot;
    }

    function drawBaseInked(cx, cy, R, c) {
      var slot = baseSlot(R);
      var sig = state.paintV + '|' + JSON.stringify(c);
      if (sig !== slot.sig) {
        var ac = slot.art.getContext('2d');
        ac.setTransform(1, 0, 0, 1, 0, 0);
        ac.clearRect(0, 0, slot.art.width, slot.art.height);
        ac.setTransform(SP, 0, 0, SP, slot.art.width / 2, slot.art.height / 2);
        try { cfg.drawBase(ac, 0, 0, R, c, state.paint); } catch (e) { /* keep the game running */ }
        ac.globalCompositeOperation = 'source-atop';
        var sg = ac.createRadialGradient(-R * 0.4, -R * 0.45, R * 0.15, 0, 0, R * 1.45);
        sg.addColorStop(0, 'rgba(255,248,222,.22)');
        sg.addColorStop(0.62, 'rgba(255,255,255,0)');
        sg.addColorStop(1, 'rgba(40,20,10,.22)');
        ac.fillStyle = sg;
        ac.fillRect(-R * 2, -R * 2, R * 4, R * 4);
        ac.globalCompositeOperation = 'source-over';
        slot.sig = sig;
        if (!slot.ink) {
          slot.ink = inked(slot.art, 3.4 * SP, INK, 4 * SP, true);
          slot.mask = silhouette(slot.art, '#ffffff');
          slot.warm = silhouette(slot.art, '#6b3210');
          slot.charred = silhouette(slot.art, '#1e100a');
        }
      }
      var w = slot.art.width / SP, h = slot.art.height / SP;
      var iw = slot.ink.width / SP, ih = slot.ink.height / SP;
      ctx.drawImage(slot.ink, cx - iw / 2, cy - ih / 2, iw, ih);
      ctx.drawImage(slot.art, cx - w / 2, cy - h / 2, w, h);
      return { slot: slot, x: cx - w / 2, y: cy - h / 2, w: w, h: h };
    }

    function face(cx, cy, r, cust, mood) {
      if (!cust) return;
      var sad = mood === 'sad';
      var style = Math.floor(hash(cust.name + cust.hair + cust.shirt) * 5);
      var skinDark = shade(cust.skin, -0.09);
      var inkLine = 'rgba(48,28,16,.45)';
      var i, a;

      /* shoulders and collar */
      ctx.fillStyle = cust.shirt;
      ctx.beginPath();
      ctx.moveTo(cx - r * 2.05, cy + r * 2.6);
      ctx.quadraticCurveTo(cx - r * 1.7, cy + r * 1.3, cx - r * 0.66, cy + r * 1.12);
      ctx.lineTo(cx + r * 0.66, cy + r * 1.12);
      ctx.quadraticCurveTo(cx + r * 1.7, cy + r * 1.3, cx + r * 2.05, cy + r * 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = inkLine;
      ctx.lineWidth = Math.max(1.3, r * 0.05);
      ctx.stroke();
      ctx.fillStyle = shade(cust.shirt, 0.2);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.58, cy + r * 1.1);
      ctx.lineTo(cx, cy + r * 1.6);
      ctx.lineTo(cx + r * 0.58, cy + r * 1.1);
      ctx.closePath();
      ctx.fill();

      /* neck */
      ctx.fillStyle = skinDark;
      rr(ctx, cx - r * 0.3, cy + r * 0.7, r * 0.6, r * 0.58, r * 0.18);
      ctx.fill();

      /* ears */
      ctx.fillStyle = cust.skin;
      circle(ctx, cx - r * 0.98, cy + r * 0.12, r * 0.2);
      ctx.fill();
      circle(ctx, cx + r * 0.98, cy + r * 0.12, r * 0.2);
      ctx.fill();

      /* head */
      ctx.fillStyle = cust.skin;
      circle(ctx, cx, cy, r);
      ctx.fill();
      ctx.strokeStyle = inkLine;
      ctx.lineWidth = Math.max(1.2, r * 0.045);
      ctx.stroke();

      /* hair, five hand-drawn shapes */
      ctx.fillStyle = cust.hair;
      if (style === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.04, r * 1.03, Math.PI * 0.97, Math.PI * 2.03);
        ctx.closePath();
        ctx.fill();
        rr(ctx, cx - r * 0.96, cy - r * 0.52, r * 1.92, r * 0.3, r * 0.15);
        ctx.fill();
      } else if (style === 1) {
        rr(ctx, cx - r * 1.06, cy - r * 0.92, r * 2.12, r * 1.46, r * 0.72);
        ctx.fill();
        ctx.fillStyle = cust.skin;
        circle(ctx, cx, cy + r * 0.06, r * 0.84);
        ctx.fill();
      } else if (style === 2) {
        for (i = 0; i < 7; i++) {
          a = Math.PI + i / 6 * Math.PI;
          circle(ctx, cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.8, r * 0.33);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.04, r * 0.97, Math.PI * 1.05, Math.PI * 1.95);
        ctx.closePath();
        ctx.fill();
      } else if (style === 3) {
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.02, r * 1.01, Math.PI * 1.02, Math.PI * 1.98);
        ctx.closePath();
        ctx.fill();
        circle(ctx, cx, cy - r * 1.14, r * 0.32);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx - r * 1.02, cy - r * 0.06);
        for (i = 0; i < 7; i++) {
          ctx.lineTo(cx + (-1 + 2 * i / 7) * r, cy - r * 0.94);
          ctx.lineTo(cx + (-1 + 2 * (i + 0.5) / 7) * r, cy - r * 1.26 + Math.sin(i * 2.1) * r * 0.08);
          ctx.lineTo(cx + (-1 + 2 * (i + 1) / 7) * r, cy - r * 0.94);
        }
        ctx.lineTo(cx + r * 1.02, cy - r * 0.06);
        ctx.quadraticCurveTo(cx, cy - r * 0.62, cx - r * 1.02, cy - r * 0.06);
        ctx.closePath();
        ctx.fill();
      }

      if (cust.hat) {
        ctx.fillStyle = cust.hat;
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.3, r * 1.02, Math.PI * 1.02, Math.PI * 1.98);
        ctx.fill();
        rr(ctx, cx - r * 1.08, cy - r * 0.44, r * 2.16, r * 0.22, r * 0.1);
        ctx.fill();
        ctx.strokeStyle = inkLine;
        ctx.lineWidth = Math.max(1.1, r * 0.04);
        ctx.stroke();
        circle(ctx, cx, cy - r * 1.32, r * 0.08);
        ctx.fillStyle = shade(cust.hat, -0.18);
        ctx.fill();
      }

      /* eyes and brows */
      var eyeY = cy + r * 0.14, eo = r * 0.36;
      var blink = (state.t + cx * 0.01) % 4.6 < 0.12;
      if (blink) {
        ctx.strokeStyle = '#2b1b12';
        ctx.lineWidth = Math.max(1.4, r * 0.07);
        ctx.beginPath();
        ctx.moveTo(cx - eo - r * 0.12, eyeY);
        ctx.lineTo(cx - eo + r * 0.12, eyeY);
        ctx.moveTo(cx + eo - r * 0.12, eyeY);
        ctx.lineTo(cx + eo + r * 0.12, eyeY);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#2b1b12';
        circle(ctx, cx - eo, eyeY, Math.max(1.3, r * 0.13));
        ctx.fill();
        circle(ctx, cx + eo, eyeY, Math.max(1.3, r * 0.13));
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        circle(ctx, cx - eo + r * 0.05, eyeY - r * 0.05, Math.max(0.8, r * 0.045));
        ctx.fill();
        circle(ctx, cx + eo + r * 0.05, eyeY - r * 0.05, Math.max(0.8, r * 0.045));
        ctx.fill();
      }

      ctx.strokeStyle = shade(cust.hair, -0.32);
      ctx.lineWidth = Math.max(1.6, r * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (sad) {
        ctx.moveTo(cx - eo - r * 0.15, eyeY - r * 0.32);
        ctx.lineTo(cx - eo + r * 0.15, eyeY - r * 0.22);
        ctx.moveTo(cx + eo - r * 0.15, eyeY - r * 0.22);
        ctx.lineTo(cx + eo + r * 0.15, eyeY - r * 0.32);
      } else {
        ctx.moveTo(cx - eo - r * 0.15, eyeY - r * 0.29);
        ctx.lineTo(cx - eo + r * 0.15, eyeY - r * 0.33);
        ctx.moveTo(cx + eo - r * 0.15, eyeY - r * 0.33);
        ctx.lineTo(cx + eo + r * 0.15, eyeY - r * 0.29);
      }
      ctx.stroke();

      /* nose and mouth */
      ctx.strokeStyle = 'rgba(120,68,40,.5)';
      ctx.lineWidth = Math.max(1.1, r * 0.05);
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.22, r * 0.15, 0.55, Math.PI - 0.55);
      ctx.stroke();

      ctx.strokeStyle = '#5a2a1c';
      ctx.lineWidth = Math.max(1.6, r * 0.08);
      ctx.beginPath();
      if (sad) ctx.arc(cx, cy + r * 0.82, r * 0.26, Math.PI + 0.45, -0.45);
      else ctx.arc(cx, cy + r * 0.44, r * 0.3, 0.32, Math.PI - 0.32);
      ctx.stroke();

      ctx.fillStyle = 'rgba(214,88,88,.16)';
      circle(ctx, cx - r * 0.62, cy + r * 0.42, r * 0.16);
      ctx.fill();
      circle(ctx, cx + r * 0.62, cy + r * 0.42, r * 0.16);
      ctx.fill();
    }

    /* the food itself. cfg.drawBase paints the base and fills;
       every non-fill piece is drawn on top here so the order is stable. */
    function drawFood(cx, cy, R) {
      var c = counts();
      var kick = state.foodKick > 0 ? 1 + Math.sin((0.22 - state.foodKick) / 0.22 * Math.PI) * 0.03 : 1;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(kick, kick);
      ctx.translate(-cx, -cy);
      var base = drawBaseInked(cx, cy, R, c);
      for (var i = 0; i < state.placed.length; i++) {
        var p = state.placed[i];
        if (fills.indexOf(p.id) >= 0 || stackItems.indexOf(p.id) >= 0) continue;
        var pt = p.t == null ? 1 : clamp(p.t, 0, 1);
        var pop = p.t == null ? 1 : easeOutBack(pt);
        var drop = p.t == null ? 0 : -(1 - pt) * 30;
        itemAt(p.id, cx + p.x * R, cy + p.y * R + drop, (p.top ? 0.9 : 1) * (0.35 + 0.65 * pop), p.rot * 0.45);
      }
      if (state.cook > 0.03) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.42, state.cook * 0.34);
        ctx.drawImage(state.cook >= 1 ? base.slot.charred : base.slot.warm, base.x, base.y, base.w, base.h);
        ctx.restore();
      }
      ctx.restore();
    }

    /* ---------------- screens ---------------- */

    /* one painted wall, reused every frame */
    function buildWall() {
      var cv = makeCanvas(W, H), c = cv.getContext('2d');
      c.fillStyle = pal.bg;
      c.fillRect(0, 0, W, H);

      /* wallpaper: warm stripes with a small diamond motif */
      var sw = 46;
      for (var x = 0; x < W + sw; x += sw) {
        c.fillStyle = (x / sw) % 2 ? 'rgba(255,255,255,.11)' : 'rgba(150,96,52,.05)';
        c.fillRect(x, 0, sw, H);
      }
      c.strokeStyle = 'rgba(150,96,52,.11)';
      c.lineWidth = 1.2;
      for (var yy = 30; yy < H; yy += 52) {
        for (var xx = 24; xx < W + sw; xx += 46) {
          c.beginPath();
          c.moveTo(xx, yy - 7);
          c.lineTo(xx + 7, yy);
          c.lineTo(xx, yy + 7);
          c.lineTo(xx - 7, yy);
          c.closePath();
          c.stroke();
        }
      }

      /* wainscot band low on the wall, under the counters */
      var wy = 466;
      var wg = c.createLinearGradient(0, wy, 0, H);
      wg.addColorStop(0, 'rgba(122,78,44,.16)');
      wg.addColorStop(1, 'rgba(92,56,30,.26)');
      c.fillStyle = wg;
      c.fillRect(0, wy, W, H - wy);
      c.fillStyle = 'rgba(255,248,232,.28)';
      c.fillRect(0, wy, W, 4);
      c.strokeStyle = 'rgba(100,64,36,.18)';
      c.lineWidth = 2;
      for (var px2 = 10; px2 < W; px2 += 150) {
        c.strokeRect(px2 + 5, wy + 18, 130, H - wy - 30);
      }

      var g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(255,250,232,.55)');
      g.addColorStop(0.6, 'rgba(255,240,210,0)');
      g.addColorStop(1, 'rgba(92,54,26,.14)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);

      var vg = c.createRadialGradient(W / 2, H * 0.42, 220, W / 2, H * 0.5, 740);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(70,40,20,.24)');
      c.fillStyle = vg;
      c.fillRect(0, 0, W, H);
      return cv;
    }

    function drawBackdrop() {
      if (!wallCache) wallCache = buildWall();
      ctx.drawImage(wallCache, 0, 0, W, H);
      var g = ctx.createRadialGradient(660, 40, 40, 660, 260, 600);
      g.addColorStop(0, 'rgba(255,214,150,.30)');
      g.addColorStop(1, 'rgba(255,180,110,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 64, W, H - 64);
    }

    function drawHelp() {
      ctx.fillStyle = 'rgba(20,12,8,.62)';
      ctx.fillRect(0, 0, W, H);
      panel(238, 76, 524, 486, pal.card, 22);
      text('How to play', 500, 130, 30, 800, pal.ink, 'center', true);
      text(cfg.title, 500, 156, 13, 700, pal.accent, 'center');

      var steps = cfg.howto || cfg.controls;
      var y = 192, i, j, lines;
      for (i = 0; i < steps.length; i++) {
        circle(ctx, 292, y - 5, 12);
        ctx.fillStyle = pal.accent;
        ctx.fill();
        text(String(i + 1), 292, y, 13, 800, '#fff', 'center');
        lines = wrap(steps[i], 396, 14, 500);
        for (j = 0; j < lines.length; j++) text(lines[j], 318, y + j * 19, 14, 500, pal.ink);
        y += lines.length * 19 + 12;
      }

      if (cfg.tips && cfg.tips.length) {
        text('TIPS', 292, y + 4, 10, 800, pal.muted);
        lines = wrap(cfg.tips[0], 396, 13, 600);
        for (j = 0; j < lines.length; j++) text(lines[j], 318, y + 22 + j * 18, 13, 600, pal.muted);
      }

      button(360, 502, 280, 46, 'Got it, start cooking', closeHelp, { kind: 'primary', modal: true });
    }

    function drawHeader() {
      ctx.fillStyle = pal.bar;
      ctx.fillRect(0, 0, W, 64);
      text(cfg.title.toUpperCase(), 24, 39, 17, 800, '#fff');

      var n = stationNames.length;
      var cw = 94, gap = 8;
      var sx = 500 - (n * cw + (n - 1) * gap) / 2;
      var active = stepIndex();
      var pop = easeOutBack(clamp(state.stationT / 0.32, 0, 1));
      for (var i = 0; i < n; i++) {
        var px0 = sx + i * (cw + gap);
        if (i === active) {
          var pk = 0.84 + 0.16 * pop;
          ctx.save();
          ctx.translate(px0 + cw / 2, 32);
          ctx.scale(pk, pk);
          ctx.translate(-(px0 + cw / 2), -32);
          rr(ctx, px0 - 3, 14, cw + 6, 36, 18);
          ctx.fillStyle = 'rgba(255,170,110,' + (0.28 * (1 - clamp(state.stationT / 0.45, 0, 1))).toFixed(3) + ')';
          ctx.fill();
          rr(ctx, px0, 17, cw, 30, 15);
          ctx.fillStyle = pal.accent;
          ctx.fill();
          if (state.stationT < 0.5) {
            ctx.save();
            rr(ctx, px0, 17, cw, 30, 15);
            ctx.clip();
            var shx = px0 - 40 + (state.stationT / 0.5) * (cw + 80);
            ctx.fillStyle = 'rgba(255,255,255,.28)';
            ctx.beginPath();
            ctx.moveTo(shx, 14);
            ctx.lineTo(shx + 22, 14);
            ctx.lineTo(shx + 8, 50);
            ctx.lineTo(shx - 14, 50);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          text(stationNames[i], px0 + cw / 2, 38, 12, 800, '#fff', 'center');
          ctx.restore();
        } else {
          rr(ctx, px0, 17, cw, 30, 15);
          ctx.fillStyle = i < active ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.07)';
          ctx.fill();
          text(stationNames[i], px0 + cw / 2, 38, 12, 600, 'rgba(255,255,255,.62)', 'center');
        }
      }

      text('$' + state.cash, 976, 31, 21, 800, '#fff', 'right');
      text('Day ' + state.day + ' · ' + Math.min(state.qi, state.qCount) + ' / ' + state.qCount,
        976, 50, 12, 600, 'rgba(255,255,255,.55)', 'right');

      iconButton(748, 32, 14, function () { speakerGlyph(748, 32, state.muted); }, toggleSound);
      iconButton(788, 32, 14, function () { text('?', 788, 38, 18, 800, '#fff', 'center', true); }, openHelp);
      iconButton(836, 32, 14, function () {
        /* tiny robot head: on = green light, off = grey */
        var on = bot.on;
        rr(ctx, 827, 24, 18, 14, 5);
        ctx.fillStyle = on ? 'rgba(120,230,160,.92)' : 'rgba(255,255,255,.22)';
        ctx.fill();
        rr(ctx, 831, 28, 3.4, 3.4, 1.2); ctx.fillStyle = on ? pal.bar : 'rgba(255,255,255,.55)'; ctx.fill();
        rr(ctx, 837.6, 28, 3.4, 3.4, 1.2); ctx.fill();
        rr(ctx, 835, 19, 2, 5, 1); ctx.fillStyle = on ? 'rgba(120,230,160,.92)' : 'rgba(255,255,255,.35)'; ctx.fill();
        circle(ctx, 836, 19, 2.4); ctx.fill();
      }, toggleBot);
    }

    function drawTicket() {
      var x = 18, y = 84, w = 304, h = 540;
      var slide = easeOutBack(clamp(state.ticketT / 0.4, 0, 1));
      ctx.save();
      ctx.translate(-(1 - slide) * 330, (1 - slide) * 14);
      ctx.rotate(-(1 - slide) * 0.05);

      rr(ctx, x + 4, y + 8, w, h, 12);
      ctx.fillStyle = 'rgba(52,30,16,.25)';
      ctx.fill();

      rr(ctx, x, y, w, h, 12);
      ctx.fillStyle = pal.card;
      ctx.fill();
      grain(x, y, w, h, 0.55);
      rr(ctx, x, y, w, h, 12);
      ctx.strokeStyle = 'rgba(63,36,22,.5)';
      ctx.lineWidth = 2;
      ctx.stroke();

      /* punched holes and a torn bottom edge, like a real order slip */
      circle(ctx, x + w / 2 - 17, y + 13, 5);
      ctx.fillStyle = 'rgba(63,36,22,.20)';
      ctx.fill();
      circle(ctx, x + w / 2 + 17, y + 13, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 12, y + h - 3);
      var teeth = 13, toothW = (w - 24) / teeth;
      for (var ti = 0; ti < teeth; ti++) {
        ctx.lineTo(x + 12 + toothW * (ti + 0.5), y + h + 8);
        ctx.lineTo(x + 12 + toothW * (ti + 1), y + h - 3);
      }
      ctx.closePath();
      ctx.fillStyle = pal.card;
      ctx.fill();

      /* a strip of tape holding the paper */
      ctx.save();
      ctx.translate(x + 30, y + 1);
      ctx.rotate(-0.09);
      ctx.fillStyle = 'rgba(228,186,122,.62)';
      ctx.fillRect(-34, -9, 68, 20);
      ctx.strokeStyle = 'rgba(160,112,50,.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-34, -9, 68, 20);
      ctx.restore();

      /* red order tab, like the paper slips in the shop */
      rr(ctx, x + 16, y + 9, 94, 25, 6);
      ctx.fillStyle = pal.accent;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      text('ORDER', x + 63, y + 27, 15, 800, '#fffaf0', 'center', true);

      /* a small portrait, cropped like a photo */
      var pW = 74, pX = x + w - 94, pY = y + 18;
      rr(ctx, pX - 3, pY - 3, pW + 6, pW + 6, 12);
      ctx.fillStyle = 'rgba(63,36,22,.12)';
      ctx.fill();
      ctx.save();
      rr(ctx, pX, pY, pW, pW, 10);
      ctx.clip();
      face(pX + pW / 2, pY + 34, 25, state.customer, state.patience < 0.25 ? 'sad' : 'ok');
      ctx.restore();
      rr(ctx, pX, pY, pW, pW, 10);
      ctx.strokeStyle = 'rgba(63,36,22,.35)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.font = F(22, 800);
      ctx.fillStyle = pal.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      var nm = state.customer.name;
      while (ctx.measureText(nm).width > 156 && nm.length > 3) nm = nm.slice(0, -1);
      ctx.fillText(nm, x + 20, y + 62);
      text('SLIP ' + (100 + state.qi) + ' · ' + state.order.length + ' items', x + 20, y + 82, 12, 700, pal.muted);

      /* patience */
      var barY = y + 96, barW = w - 40;
      rr(ctx, x + 20, barY, barW, 10, 5);
      ctx.fillStyle = 'rgba(70,40,20,.12)';
      ctx.fill();
      if (state.patience > 0) {
        var col = state.patience > 0.5 ? pal.accent2 : state.patience > 0.25 ? '#e0a02c' : '#d44a3a';
        rr(ctx, x + 20, barY, Math.max(10, barW * state.patience), 10, 5);
        ctx.fillStyle = col;
        ctx.fill();
      }
      rr(ctx, x + 20, barY, barW, 10, 5);
      ctx.strokeStyle = 'rgba(63,36,22,.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      /* order rows */
      var c = counts();
      var top = y + 132, bottom = y + 368;
      var n = Math.min(8, state.order.length);
      var rowH = Math.min(44, (bottom - top) / Math.max(1, n));
      for (var i = 0; i < n; i++) {
        var it = state.order[i];
        var ry = top + i * rowH + rowH / 2;
        var have = c[it.id] || 0;
        var isFill = fills.indexOf(it.id) >= 0 || stackItems.indexOf(it.id) >= 0;

        if (have === it.n) {
          rr(ctx, x + 14, ry - rowH / 2 + 1, w - 28, rowH - 2, 8);
          ctx.fillStyle = 'rgba(47,143,78,.10)';
          ctx.fill();
        }
        if (isFill) {
          circle(ctx, x + 36, ry, 10);
          ctx.fillStyle = (cfg.fillColors && cfg.fillColors[it.id]) || FILL_COLORS[it.id] || pal.wood;
          ctx.fill();
          ctx.strokeStyle = 'rgba(63,36,22,.45)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          circle(ctx, x + 33, ry - 3, 3);
          ctx.fillStyle = 'rgba(255,255,255,.4)';
          ctx.fill();
        } else {
          itemAt(it.id, x + 36, ry, 0.42, 0);
        }

        ctx.font = F(15, 600);
        ctx.fillStyle = pal.ink;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        var label = cfg.name(it.id);
        while (ctx.measureText(label).width > 148 && label.length > 4) label = label.slice(0, -2) + '…';
        ctx.fillText(label, x + 56, ry + 1);

        if (paintItems.indexOf(it.id) >= 0) {
          var cov = paintCoverage(it.id);
          text(Math.round(cov * 100) + '%', x + w - 22, ry + 5, 14, 700, cov > 0.6 ? pal.accent2 : pal.muted, 'right');
        } else if (have === it.n) {
          circle(ctx, x + w - 32, ry, 11);
          ctx.fillStyle = pal.accent2;
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x + w - 37, ry);
          ctx.lineTo(x + w - 33, ry + 4);
          ctx.lineTo(x + w - 26, ry - 5);
          ctx.stroke();
        } else {
          text(have > it.n ? have + ' / ' + it.n : 'x' + it.n, x + w - 22, ry + 5,
            14, 700, have > it.n ? '#c44' : pal.muted, 'right');
        }
      }

      /* a short chef note fills the quiet part of the paper */
      if (n <= 4 && cfg.tips && cfg.tips[0]) {
        text('CHEF NOTE', x + 22, y + 324, 11, 700, 'rgba(63,36,22,.38)');
        var note = wrap(cfg.tips[0], 246, 14, 400, true);
        for (var ni = 0; ni < note.length && ni < 2; ni++) {
          var nl = note[ni];
          if (ni === 1 && note.length > 2) nl = nl.replace(/\s+\S*$/, '') + '…';
          text(nl, x + 22, y + 346 + ni * 19, 14, 400, 'rgba(80,50,30,.62)', 'left', true);
        }
      }

      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = 'rgba(63,36,22,.25)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 18, y + 390);
      ctx.lineTo(x + w - 18, y + 390);
      ctx.stroke();
      ctx.restore();

      text('TODAY', x + 20, y + 412, 12, 700, pal.muted);
      text('$' + state.tipToday, x + 20, y + 442, 28, 800, pal.ink);
      text('CUSTOMER ' + Math.min(state.qi, state.qCount) + ' / ' + state.qCount, x + w - 20, y + 412, 11, 700, pal.muted, 'right');
      text('Best tip $' + state.best, x + w - 20, y + 442, 13, 700, pal.muted, 'right');

      if (state.starToday > 0) {
        for (var s = 0; s < 5; s++) {
          star(x + 28 + s * 22, y + 474, 8);
          ctx.fillStyle = s < Math.round(state.starToday / Math.max(1, Math.min(state.qi, state.qCount))) ? '#f2b322' : 'rgba(70,40,20,.14)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(63,36,22,.25)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        text('stars earned today', x + 144, y + 479, 13, 400, pal.muted, 'left', true);
      }

      /* a red stamp thumps onto the slip as the new order arrives */
      if (state.ticketT < 1.25 && state.customer) {
        var stk = easeOutBack(clamp((state.ticketT - 0.16) / 0.22, 0, 1));
        var sta = clamp((1.25 - state.ticketT) / 0.3, 0, 1);
        if (stk > 0.01 && sta > 0.01) {
          ctx.save();
          ctx.globalAlpha = sta;
          ctx.translate(x + 152, y + 46);
          ctx.rotate(-0.1);
          ctx.scale(stk, stk);
          rr(ctx, -48, -17, 96, 34, 7);
          ctx.strokeStyle = '#c0392b';
          ctx.lineWidth = 3;
          ctx.stroke();
          text('NEW ORDER', 0, 5, 13, 800, '#c0392b', 'center');
          ctx.restore();
        }
      }
      ctx.restore();
    }

    function foodSpot() { return { x: 660, y: 246, r: cfg.radius || 112 }; }

    function drawBuild() {
      stationFrame(348, 92, 624, 318, pal.wood, (labels.build || 'Build') + ' Station', cfg.slug, false, true);

      /* the prep counter: tools that suit this shop, plus a dusting of flour */
      var prep = (cfg.baseWord || '').toLowerCase();
      if (/dough|bread|cookie|donut|cupcake|shell/.test(prep)) rollingPin(884, 146, 0.9, -0.14);
      else plateStack(890, 330, 0.85);
      sauceBowl(890, 214, 0.8, (cfg.fillColors && cfg.fillColors[fills[0]]) || '#b8402c');
      sauceBowl(418, 152, 0.9, (cfg.fillColors && cfg.fillColors[fills[0]]) || '#b8402c');
      for (var fd = 0; fd < 26; fd++) {
        var fx = 370 + hash(cfg.slug + 'flour' + fd) * 260;
        var fy = 108 + hash('y' + fd + cfg.slug) * 286;
        circle(ctx, fx, fy, 0.8 + hash('r' + fd) * 1.8);
        ctx.fillStyle = 'rgba(255,250,238,.45)';
        ctx.fill();
      }

      var spot = foodSpot();
      var glow = ctx.createRadialGradient(spot.x, spot.y - 10, 16, spot.x, spot.y + 10, spot.r * 1.9);
      glow.addColorStop(0, 'rgba(255,246,218,.5)');
      glow.addColorStop(1, 'rgba(255,246,218,0)');
      ctx.save();
      rr(ctx, 348, 92, 624, 318, 20);
      ctx.clip();
      ctx.fillStyle = glow;
      ctx.fillRect(348, 92, 624, 318);
      ctx.restore();

      drawFood(spot.x, spot.y, spot.r);

      if (state.spread) {
        ctx.save();
        ctx.setLineDash([7, 7]);
        ctx.strokeStyle = 'rgba(255,252,240,.85)';
        ctx.lineWidth = 2.4;
        circle(ctx, spot.x, spot.y, spot.r + 8);
        ctx.stroke();
        ctx.restore();
        hintStrip('Drag across the ' + cfg.baseWord + ' to spread the ' + cfg.name(state.spread).toLowerCase() + '.');
      } else {
        hintStrip('Click an item to add it to the ' + (cfg.baseWord || 'base') + '.');
      }

      /* a dark shelf under the bins so they sit like real ingredient trays */
      var cols = cfg.cols || 4, gap = 8;
      var shelfRows = Math.max(1, Math.ceil(items.length / cols));
      rr(ctx, 340, 428, 640, shelfRows * 54 + 6, 12);
      ctx.fillStyle = '#4b2f1b';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      rr(ctx, 346, 433, 628, 8, 4);
      ctx.fillStyle = 'rgba(255,255,255,.10)';
      ctx.fill();

      var bw = (624 - (cols - 1) * gap) / cols;
      for (var k = 0; k < items.length; k++) {
        var item = items[k];
        var col = k % cols, row = Math.floor(k / cols);
        var bx = 348 + col * (bw + gap);
        var by = 436 + row * 54;
        var itemCount = items[k].paint ? Math.round(paintCoverage(item.id) * 100) : (counts()[item.id] || 0);
        button(bx, by, bw, 46, item.label, (function (id) {
          return function () { addItem(id); };
        })(item.id), { icon: item.id, count: items[k].paint ? 0 : itemCount });
      }

      button(348, 552, 124, 52, 'Undo', undo, {
        kind: 'ghost', disabled: state.placed.length === 0 && !state.spread
      });
      if (paintItems.length) {
        button(482, 552, 110, 52, 'Clear', clearPaint, { kind: 'ghost' });
      }
      button(828, 552, 144, 52, cfg.cookLabel || 'Cook →', toCook, {
        kind: 'primary', disabled: state.placed.length === 0
      });
    }

    function drawMachine(x, y, w, h) {
      var kind = cfg.machine || 'oven';
      if (kind === 'grill') {
        rr(ctx, x, y, w, h, 18);
        ctx.fillStyle = '#4a4038';
        ctx.fill();
        ctx.fillStyle = '#2b2420';
        ctx.fillRect(x + 16, y + h * 0.62, w - 32, h * 0.3);
        ctx.strokeStyle = 'rgba(255,255,255,.14)';
        ctx.lineWidth = 3;
        for (var gy = y + h * 0.66; gy < y + h * 0.92; gy += 11) {
          ctx.beginPath();
          ctx.moveTo(x + 22, gy);
          ctx.lineTo(x + w - 22, gy);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,140,50,.5)';
        for (var f = 0; f < 14; f++) {
          circle(ctx, x + 40 + f * (w - 80) / 13, y + h * 0.6 + Math.sin(state.t * 6 + f) * 5, 3 + (f % 3));
          ctx.fill();
        }
        return;
      }
      if (kind === 'fryer' || kind === 'freezer') {
        var cold = kind === 'freezer';
        rr(ctx, x, y, w, h, 18);
        var steel = ctx.createLinearGradient(0, y, 0, y + h);
        if (cold) { steel.addColorStop(0, '#eaf6fb'); steel.addColorStop(1, '#a6c4d3'); }
        else { steel.addColorStop(0, '#b9ab9c'); steel.addColorStop(1, '#6a5b50'); }
        ctx.fillStyle = steel;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,.35)';
        for (var rvt = 0; rvt < 8; rvt++) {
          circle(ctx, x + 22 + rvt * (w - 44) / 7, y + 13, 2.4);
          ctx.fill();
          circle(ctx, x + 22 + rvt * (w - 44) / 7, y + h - 13, 2.4);
          ctx.fill();
        }

        /* a glass vat: frost for the freezer, hot oil for the fryer */
        rr(ctx, x + 18, y + 20, w - 36, h - 44, 14);
        ctx.fillStyle = cold ? '#eef9ff' : '#2f231d';
        ctx.fill();
        ctx.strokeStyle = 'rgba(63,36,22,.55)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.save();
        rr(ctx, x + 18, y + 20, w - 36, h - 44, 14);
        ctx.clip();
        var mist = ctx.createLinearGradient(0, y + 20, 0, y + h - 24);
        mist.addColorStop(0, cold ? 'rgba(200,240,255,.45)' : 'rgba(255,190,90,.14)');
        mist.addColorStop(1, cold ? 'rgba(255,255,255,.05)' : 'rgba(60,30,10,.25)');
        ctx.fillStyle = mist;
        ctx.fillRect(x + 18, y + 20, w - 36, h - 44);
        ctx.restore();
        ctx.strokeStyle = cold ? 'rgba(120,180,210,.55)' : 'rgba(255,220,140,.30)';
        ctx.lineWidth = 2;
        for (var i = 0; i < 9; i++) {
          var a = i * 1.7 + state.t * (cold ? 0.4 : 1.4);
          circle(ctx, x + w / 2 + Math.cos(a) * (w * 0.22), y + h * 0.4 + Math.sin(a * 1.3) * (h * 0.22), 3 + (i % 3));
          ctx.stroke();
        }

        /* the drain tap and the handle bar */
        rr(ctx, x + 30, y + h - 26, w - 60, 9, 4.5);
        ctx.fillStyle = cold ? '#8fb0bf' : '#4a3d34';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        circle(ctx, x + w - 44, y + h - 21, 7);
        ctx.fillStyle = cold ? '#d7ecf6' : '#2b2420';
        ctx.fill();
        ctx.stroke();
        return;
      }
      if (kind === 'blender') {
        rr(ctx, x, y, w, h, 10);
        ctx.fillStyle = '#3b3b46';
        ctx.fill();
        var jarW = w * 0.44, jarH = h * 0.56;
        rr(ctx, x + (w - jarW) / 2, y + 24, jarW, jarH, 12);
        ctx.fillStyle = 'rgba(190,225,235,.35)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.5)';
        ctx.stroke();
        return;
      }
      if (kind === 'griddle') {
        rr(ctx, x, y, w, h, 14);
        ctx.fillStyle = '#3a3530';
        ctx.fill();
        rr(ctx, x + 14, y + h * 0.2, w - 28, h * 0.66, 10);
        ctx.fillStyle = '#57504a';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.1)';
        ctx.lineWidth = 2;
        for (var r = 0; r < 6; r++) {
          ctx.beginPath();
          ctx.moveTo(x + 24, y + h * 0.26 + r * 24);
          ctx.lineTo(x + w - 24, y + h * 0.26 + r * 24);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,180,90,.22)';
        ctx.fillRect(x + 14, y + h * 0.2, w - 28, 8);
        return;
      }
      /* oven and brew: a heavy metal body with a glowing mouth */
      rr(ctx, x, y, w, h, 22);
      var body = ctx.createLinearGradient(0, y, 0, y + h);
      body.addColorStop(0, '#7a5140');
      body.addColorStop(0.55, '#4e3329');
      body.addColorStop(1, '#38231c');
      ctx.fillStyle = body;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.4;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,230,190,.32)';
      for (var rv = 0; rv < 10; rv++) {
        circle(ctx, x + 18 + rv * (w - 36) / 9, y + 14, 2.6);
        ctx.fill();
        circle(ctx, x + 18 + rv * (w - 36) / 9, y + h - 14, 2.6);
        ctx.fill();
      }

      /* the mouth: a dark arch with a warm glow deep inside */
      var mx2 = x + w * 0.10, my2 = y + h * 0.10, mw2 = w * 0.80, mh2 = h * 0.70;
      rr(ctx, mx2, my2, mw2, mh2, 26);
      ctx.fillStyle = '#170d0a';
      ctx.fill();
      ctx.strokeStyle = '#2a1812';
      ctx.lineWidth = 6;
      ctx.stroke();
      var fire = ctx.createRadialGradient(x + w / 2, my2 + mh2 * 0.74, 12, x + w / 2, my2 + mh2 * 0.74, mw2 * 0.46);
      fire.addColorStop(0, 'rgba(255,176,84,.52)');
      fire.addColorStop(0.6, 'rgba(210,90,30,.20)');
      fire.addColorStop(1, 'rgba(120,40,10,0)');
      ctx.fillStyle = fire;
      ctx.fillRect(mx2, my2, mw2, mh2);

      /* hot coals at the base and the stone shelf the food rests on */
      for (var co = 0; co < 9; co++) {
        circle(ctx, mx2 + 40 + co * (mw2 - 80) / 8, my2 + mh2 - 12 - (co % 2) * 4, 5 + (co % 3) * 2);
        ctx.fillStyle = 'rgba(240,110,40,' + (0.35 + (co % 3) * 0.12) + ')';
        ctx.fill();
      }
      rr(ctx, mx2 + 12, my2 + mh2 * 0.62, mw2 - 24, 13, 7);
      ctx.fillStyle = '#2c211c';
      ctx.fill();
      rr(ctx, mx2 + 12, my2 + mh2 * 0.62, mw2 - 24, 4, 2);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fill();

      /* knobs and a heat gauge on the front rail */
      for (var kb = 0; kb < 3; kb++) {
        circle(ctx, x + w * 0.22 + kb * 34, y + h * 0.88, 9);
        ctx.fillStyle = '#241a16';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,180,.35)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + w * 0.22 + kb * 34, y + h * 0.88);
        ctx.lineTo(x + w * 0.22 + kb * 34, y + h * 0.88 - 9);
        ctx.strokeStyle = '#f0b060';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      circle(ctx, x + w * 0.78, y + h * 0.88, 13);
      ctx.fillStyle = '#f3ead2';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + w * 0.78, y + h * 0.88);
      ctx.lineTo(x + w * 0.78 + 8, y + h * 0.88 - 6);
      ctx.strokeStyle = '#b8402c';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    function machineLabel() {
      var kind = cfg.machine || 'oven';
      if (kind === 'grill') return 'Grill';
      if (kind === 'fryer') return 'Fryer';
      if (kind === 'freezer') return 'Freezer';
      if (kind === 'griddle') return 'Griddle';
      if (kind === 'blender') return 'Blender';
      if (kind === 'brew') return 'Brew Station';
      return 'Oven';
    }

    /* words that fit the machine, so a fryer never says "baked" */
    function cookWords() {
      var kind = cfg.machine || 'oven';
      if (kind === 'grill') return { raw: 'RAW', good: 'GRILLED', bad: 'BURNT', unit: '% grilled' };
      if (kind === 'fryer') return { raw: 'RAW', good: 'CRISPY', bad: 'BURNT', unit: '% fried' };
      if (kind === 'freezer') return { raw: 'SOFT', good: 'READY', bad: 'HARD', unit: '% frozen' };
      if (kind === 'griddle') return { raw: 'RAW', good: 'GOLDEN', bad: 'BURNT', unit: '% cooked' };
      if (kind === 'blender') return { raw: 'CHUNKY', good: 'SMOOTH', bad: 'OVERMIXED', unit: '% blended' };
      if (kind === 'brew') return { raw: 'WEAK', good: 'PERFECT', bad: 'BITTER', unit: '% brewed' };
      return { raw: 'RAW', good: 'PERFECT', bad: 'BURNT', unit: '% baked' };
    }

    function drawCook() {
      stationFrame(348, 92, 624, 356, pal.wood, machineLabel(), cfg.slug + 'cook');
      drawMachine(366, 106, 588, 308);

      var spot = foodSpot();
      var pulse = state.cooking ? (0.5 + Math.sin(state.t * 6.2) * 0.5) : 0;
      var glow = ctx.createRadialGradient(spot.x, spot.y, spot.r * 0.4, spot.x, spot.y, spot.r * 2.1);
      glow.addColorStop(0, 'rgba(255,160,70,' + (0.12 + state.cook * 0.26 + pulse * 0.09).toFixed(3) + ')');
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(366, 106, 588, 308);

      drawFood(spot.x, spot.y, spot.r);
      if (state.cooking) drawSteam(spot.x, spot.y - spot.r * 0.35, 26, 4, state.t, 0.16 + state.cook * 0.22);

      var v = state.cook;
      var mx = 348, my = 468, mw = 624, mh = 28;
      rr(ctx, mx, my, mw, mh, 14);
      ctx.fillStyle = 'rgba(60,34,18,.25)';
      ctx.fill();
      ctx.save();
      rr(ctx, mx, my, mw, mh, 14);
      ctx.clip();
      function zone(a, b, col) {
        ctx.fillStyle = col;
        ctx.fillRect(mx + mw * a, my, mw * (b - a), mh);
      }
      zone(0, 0.58, '#cbb79c');
      zone(0.58, 0.68, '#e6bb6c');
      zone(0.68, 0.86, '#4fae66');
      zone(0.86, 1, '#b3502f');
      ctx.restore();
      rr(ctx, mx, my, mw, mh, 14);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();

      var px = mx + mw * v;
      if (state.cooking && v >= 0.68 && v <= 0.86) {
        var gg = ctx.createRadialGradient(px, my + mh / 2, 2, px, my + mh / 2, 34);
        gg.addColorStop(0, 'rgba(140,240,160,.55)');
        gg.addColorStop(1, 'rgba(140,240,160,0)');
        ctx.fillStyle = gg;
        ctx.fillRect(px - 34, my - 20, 68, mh + 40);
      }
      ctx.fillStyle = '#fffdf4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      rr(ctx, px - 3, my - 9, 6, mh + 18, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(px - 8, my - 14);
      ctx.lineTo(px + 8, my - 14);
      ctx.lineTo(px, my - 3);
      ctx.closePath();
      ctx.fill();

      var words = cookWords();
      text(words.raw, 352, 460, 13, 700, pal.muted, 'left', true);
      text(words.good, mx + mw * 0.77, 460, 13, 700, '#2f8f4e', 'center', true);
      text(words.bad, 972, 460, 13, 700, '#a3452a', 'right', true);

      text('Stop in the green zone.', 348, 530, 16, 400, pal.muted, 'left', true);
      text(Math.round(v * 100) + words.unit, 972, 530, 16, 700, pal.ink, 'right', true);
      button(760, 552, 212, 52, cfg.stopLabel || 'Take it out', function () { takeOut(false); }, {
        kind: 'primary', disabled: !state.cooking
      });
      button(560, 552, 180, 52, 'Auto', function () { takeOut(true); }, {
        kind: 'ghost', disabled: !state.cooking
      });
    }

    function drawCutStation() {
      stationFrame(410, 92, 500, 352, '#d9ab6f', 'Cutting Board', cfg.slug + 'cut');
      plateStack(868, 356, 0.95);
      sauceBowl(444, 148, 0.8, '#c98a2e');

      var cx = 660, cy = 246, R = cfg.radius || 124;
      drawFood(cx, cy, R);

      var i, a;
      ctx.save();
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = 'rgba(60,35,18,.4)';
      ctx.lineWidth = 2;
      for (i = 0; i < slices; i++) {
        a = -Math.PI / 2 + i * (Math.PI * 2 / slices);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * R * 0.1, cy + Math.sin(a) * R * 0.1);
        ctx.lineTo(cx + Math.cos(a) * (R + 12), cy + Math.sin(a) * (R + 12));
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = '#4a2c14';
      ctx.lineWidth = 3;
      for (i = 0; i < state.cuts.length; i++) {
        a = state.cuts[i].a;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * (R + 6), cy + Math.sin(a) * (R + 6));
        ctx.stroke();
      }

      /* bright flash along each fresh cut */
      for (i = 0; i < state.cutsFx.length; i++) {
        var cf = state.cutsFx[i], ck = clamp(cf.t / 0.35, 0, 1);
        ctx.save();
        ctx.globalAlpha = 1 - ck;
        ctx.strokeStyle = '#fff8d8';
        ctx.lineWidth = 7 * (1 - ck) + 1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(cf.a) * R * 0.1, cy + Math.sin(cf.a) * R * 0.1);
        ctx.lineTo(cx + Math.cos(cf.a) * (R + 16 + ck * 14), cy + Math.sin(cf.a) * (R + 16 + ck * 14));
        ctx.stroke();
        ctx.restore();
      }

      var ka = state.cuts.length < slices
        ? Math.atan2(state.pointer.y - cy, state.pointer.x - cx)
        : state.cutAngle;
      if (!state.pointer.inside) ka = 0.72;
      if (!isFinite(ka)) ka = -Math.PI / 2;
      ka += Math.sin(state.t * 3.2) * 0.025;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ka);
      ctx.fillStyle = '#e8e8ee';
      ctx.strokeStyle = '#8b8b99';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(R * 0.1, -7);
      ctx.lineTo(R + 40, -3);
      ctx.lineTo(R + 40, 5);
      ctx.lineTo(R * 0.1, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2c2c38';
      rr(ctx, -R * 0.52, -6, R * 0.6, 12, 5);
      ctx.fill();
      ctx.restore();

      if (state.flash > 0) {
        ctx.save();
        ctx.globalAlpha = state.flash * 2;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 5;
        circle(ctx, cx, cy, R + 8);
        ctx.stroke();
        ctx.restore();
      }

      for (i = 0; i < slices; i++) {
        circle(ctx, cx - (slices - 1) * 8 + i * 16, 470, 7);
        ctx.fillStyle = i < state.cuts.length ? pal.accent : 'rgba(0,0,0,.12)';
        ctx.fill();
      }
      text('Drag across the ' + cfg.baseWord + ' to cut. Follow the dashed guides.', 660, 508, 17, 400, pal.muted, 'center', true);
      text('Cuts left: ' + (slices - state.cuts.length), 410, 552, 17, 400, pal.ink, 'left', true);
      button(760, 540, 212, 56, cfg.cutLabel || 'Cut here', cutAtPointer, { kind: 'primary' });
      button(410, 92, 500, 352, '', cutAtPointer, { kind: 'hit' });
    }

    /* a paper note on the counter: always readable, never over the food */
    function hintStrip(str) {
      var spot = foodSpot();
      ctx.font = F(16, 400, true);
      var tw = Math.min(500, ctx.measureText(str).width);
      var w = Math.max(180, tw + 44), h = 32;
      var x = spot.x - w / 2, y = 368;
      ctx.save();
      ctx.shadowColor = 'rgba(52,30,16,.3)';
      ctx.shadowBlur = 9;
      ctx.shadowOffsetY = 3;
      rr(ctx, x, y, w, h, 7);
      ctx.fillStyle = 'rgba(255,251,238,.95)';
      ctx.fill();
      ctx.restore();
      rr(ctx, x, y, w, h, 7);
      ctx.strokeStyle = 'rgba(63,36,22,.24)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.save();
      ctx.translate(x + 16, y + 2);
      ctx.rotate(-0.12);
      ctx.fillStyle = 'rgba(228,186,122,.7)';
      ctx.fillRect(-16, -6, 34, 13);
      ctx.restore();
      text(str, spot.x + 4, y + 22, 16, 400, 'rgba(74,46,26,.8)', 'center', true);
    }

    function drawTopStation() {
      stationFrame(348, 92, 624, 318, pal.wood, 'Topping Bar', cfg.slug + 'top');
      plateStack(884, 352, 0.95);
      sauceBowl(418, 152, 0.9, '#c98a2e');
      var spot = foodSpot();
      drawFood(spot.x, spot.y, spot.r);
      hintStrip('Add the finishing touches, then serve.');

      /* the bin shelf, same as the build station */
      var cols = cfg.cols || 4, gap = 8;
      var shelfRows = Math.max(1, Math.ceil(finishing.length / cols));
      rr(ctx, 340, 428, 640, shelfRows * 54 + 6, 12);
      ctx.fillStyle = '#4b2f1b';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      rr(ctx, 346, 433, 628, 8, 4);
      ctx.fillStyle = 'rgba(255,255,255,.10)';
      ctx.fill();

      var bw = (624 - (cols - 1) * gap) / cols;
      for (var k = 0; k < finishing.length; k++) {
        var item = finishing[k];
        var col = k % cols, row = Math.floor(k / cols);
        button(348 + col * (bw + gap), 436 + row * 54, bw, 46, item.label, (function (id) {
          return function () { addFinish(id); };
        })(item.id), { icon: item.id, count: finishCount(item.id) });
      }
      button(348, 552, 124, 52, 'Undo', undo, { kind: 'ghost' });
      button(828, 552, 144, 52, cfg.serveLabel || 'Serve →', function () {
        finishCustomer(false);
      }, { kind: 'primary' });
    }

    function finishCount(id) {
      var n = 0;
      for (var i = 0; i < state.placed.length; i++) if (state.placed[i].top && state.placed[i].id === id) n++;
      return n;
    }

    function scoreRow(label, value, y, k) {
      var v = value * (k == null ? 1 : k);
      text(label, 400, y + 5, 15, 600, pal.ink);
      rr(ctx, 560, y - 6, 330, 14, 7);
      ctx.fillStyle = 'rgba(0,0,0,.10)';
      ctx.fill();
      rr(ctx, 560, y - 6, Math.max(4, 330 * v), 14, 7);
      ctx.fillStyle = v > 0.7 ? pal.accent2 : v > 0.4 ? '#e0a02c' : '#c25a48';
      ctx.fill();
      text(Math.round(v * 100) + '%', 902, y + 5, 15, 700, pal.muted);
    }

    function drawServe() {
      stationFrame(366, 92, 578, 414, pal.card, 'Serve Counter', 'serve', true);

      /* the customer stands at the counter, not just a small photo */
      var pW = 132, pH = 128, pX = 386, pY = 106;
      ctx.save();
      rr(ctx, pX, pY, pW, pH, 18);
      ctx.clip();
      var cbg = ctx.createLinearGradient(0, pY, 0, pY + pH);
      cbg.addColorStop(0, '#fff1d2');
      cbg.addColorStop(1, '#efd3a4');
      ctx.fillStyle = cbg;
      ctx.fillRect(pX, pY, pW, pH);
      var fb = state.results.left ? 0 : Math.sin(clamp(state.serveT / 0.55, 0, 1) * Math.PI) * -7;
      face(pX + pW / 2, pY + 62 + fb, 46, state.customer, state.results.left ? 'sad' : 'ok');
      ctx.restore();
      rr(ctx, pX, pY, pW, pH, 18);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      rr(ctx, pX + 4, pY + 4, pW - 8, pH - 8, 14);
      ctx.strokeStyle = 'rgba(255,255,255,.45)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      /* the pass: a bag, a receipt and the service bell */
      paperBag(716, 208, 0.9);
      receiptPaper(792, 208, 0.9);
      var bs = state.results.left ? 0 : Math.sin(state.serveT * 26) * Math.max(0, 1 - state.serveT * 1.6) * 4;
      bell(880 + bs, 232, 0.95);
      rr(ctx, 690, 232, 224, 9, 5);
      ctx.fillStyle = 'rgba(120,86,50,.20)';
      ctx.fill();

      text(state.customer.name, 548, 152, 27, 800, pal.ink);
      var sub = state.results.left ? 'Left without paying'
        : state.results.total >= 0.93 ? 'Perfect order!'
          : state.results.total >= 0.7 ? 'Nice work on that one.' : 'Thanks for the order!';
      text(sub, 548, 178, 16, 400, pal.muted, 'left', true);

      for (var i = 0; i < 5; i++) {
        var sk = i < state.results.stars ? easeOutBack(clamp((state.serveT - 0.3 - i * 0.13) / 0.22, 0, 1)) : 0;
        if (sk > 0.01) {
          ctx.save();
          ctx.translate(772 + i * 32, 154);
          ctx.scale(sk, sk);
          if (sk < 1.1) {
            ctx.globalAlpha = clamp((1.1 - sk) * 3, 0, 0.32);
            circle(ctx, 0, 0, 18);
            ctx.fillStyle = '#ffe08a';
            ctx.fill();
            ctx.globalAlpha = 1;
          }
          star(0, 0, 14);
          ctx.fillStyle = '#f2b322';
          ctx.fill();
          ctx.restore();
        } else {
          star(772 + i * 32, 154, 14);
          ctx.fillStyle = 'rgba(0,0,0,.12)';
          ctx.fill();
        }
      }

      var bk = easeOutCubic(clamp((state.serveT - 0.12) / 0.55, 0, 1));
      scoreRow(labels.build, state.results.build, 252, bk);
      scoreRow(labels.cook, state.results.cook, 296, bk);
      if (finishKind !== 'none') scoreRow(labels.finish, state.results.finish, 340, bk);
      scoreRow(labels.speed, state.results.speed, finishKind !== 'none' ? 384 : 340, bk);

      ctx.strokeStyle = pal.line;
      ctx.beginPath();
      ctx.moveTo(400, 424);
      ctx.lineTo(910, 424);
      ctx.stroke();
      text('TIP', 400, 452, 12, 700, pal.muted);
      var tipK = easeOutCubic(clamp((state.serveT - 0.2) / 0.7, 0, 1));
      var tipPop = 1 + Math.max(0, Math.sin(clamp((state.serveT - 0.9) / 0.3, 0, 1) * Math.PI)) * 0.16;
      ctx.save();
      ctx.translate(400, 486);
      ctx.scale(tipPop, tipPop);
      text('$' + Math.round(state.results.tip * tipK), 0, 0, 30, 800, pal.ink);
      ctx.restore();
      if (state.results.bonus > 0) text('+' + state.results.bonus + ' streak', 486, 480, 13, 700, pal.accent2);
      if (!state.results.left && state.serveT > 0.7) {
        var pa = clamp((2.1 - state.serveT) / 0.6, 0, 1);
        if (pa > 0.01) {
          ctx.save();
          ctx.globalAlpha = pa;
          text('+$' + state.results.tip + ' tip!', 486, 444 - (state.serveT - 0.7) * 62, 19, 800, pal.accent2, 'left', true);
          ctx.restore();
        }
      }
      text(state.results.left ? 'No tip this time.' : 'Rating ' + state.results.stars + ' / 5',
        910, 474, 15, 700, pal.muted, 'right');

      button(748, 528, 224, 54,
        state.qi >= state.qCount ? 'Finish day →' : 'Next customer →',
        nextAfterServe, { kind: 'primary' });
    }

    /* a small chef who waves from the corner of the title screen */
    function drawChef(x, y, s, tt) {
      ctx.save();
      ctx.translate(x, y + Math.sin(tt * 2.1) * 3);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(40,20,8,.18)';
      ctx.beginPath();
      ctx.ellipse(0, 74, 46, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      /* body and apron */
      rr(ctx, -30, 6, 60, 68, 20);
      ctx.fillStyle = '#fff6e6';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      rr(ctx, -22, 22, 44, 52, 12);
      ctx.fillStyle = '#f4e6cd';
      ctx.fill();
      ctx.strokeStyle = 'rgba(63,36,22,.35)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      /* neckerchief */
      ctx.beginPath();
      ctx.moveTo(-20, 8);
      ctx.lineTo(0, 24);
      ctx.lineTo(20, 8);
      ctx.closePath();
      ctx.fillStyle = pal.accent;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      /* waving arm */
      ctx.save();
      ctx.translate(28, 22);
      ctx.rotate(-0.5 + Math.sin(tt * 4.2) * 0.38);
      rr(ctx, -8, -6, 16, 44, 8);
      ctx.fillStyle = '#fff6e6';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      circle(ctx, 0, 42, 9);
      ctx.fillStyle = '#f2c9a0';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      /* head */
      circle(ctx, 0, -18, 30);
      ctx.fillStyle = '#f2c9a0';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      /* chef hat */
      ctx.fillStyle = '#fffdf6';
      ctx.beginPath();
      ctx.ellipse(-16, -52, 18, 15, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(16, -52, 18, 15, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -60, 20, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      rr(ctx, -24, -44, 48, 14, 6);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      /* face */
      var blink = (tt % 3.7) < 0.12;
      ctx.fillStyle = '#2b1b12';
      if (blink) {
        ctx.fillRect(-15, -20, 8, 2.4);
        ctx.fillRect(7, -20, 8, 2.4);
      } else {
        circle(ctx, -11, -20, 3.4);
        ctx.fill();
        circle(ctx, 11, -20, 3.4);
        ctx.fill();
      }
      /* moustache and smile */
      ctx.fillStyle = '#5a3825';
      ctx.beginPath();
      ctx.ellipse(-8, -8, 10, 5, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(8, -8, 10, 5, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5a2a1c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -2, 7, 0.3, Math.PI - 0.3);
      ctx.stroke();
      ctx.restore();
    }

    /* a shop cat on the pass shelf */
    function drawCat(x, y, s, tt) {
      ctx.save();
      ctx.translate(x, y + Math.sin(tt * 1.7) * 1.5);
      ctx.scale(s, s);
      /* tail */
      ctx.strokeStyle = '#d98a3a';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(18, -6);
      ctx.quadraticCurveTo(40 + Math.sin(tt * 2.4) * 8, -10, 34 + Math.sin(tt * 2.4) * 12, -34);
      ctx.stroke();
      /* body */
      ctx.fillStyle = '#e8a04c';
      ctx.beginPath();
      ctx.ellipse(0, -14, 20, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      /* stripes */
      ctx.strokeStyle = 'rgba(140,74,24,.55)';
      ctx.lineWidth = 3;
      for (var i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-12 + i * 10, -32);
        ctx.lineTo(-10 + i * 10, -22);
        ctx.stroke();
      }
      /* head */
      circle(ctx, 0, -40, 15);
      ctx.fillStyle = '#e8a04c';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      /* ears */
      ctx.fillStyle = '#e8a04c';
      ctx.beginPath();
      ctx.moveTo(-13, -48); ctx.lineTo(-9, -64); ctx.lineTo(-2, -52); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(13, -48); ctx.lineTo(9, -64); ctx.lineTo(2, -52); ctx.closePath();
      ctx.fill(); ctx.stroke();
      /* eyes */
      var blink = ((tt + 1.3) % 4.1) < 0.13;
      ctx.fillStyle = '#2b1b12';
      if (blink) {
        ctx.fillRect(-9, -42, 6, 2);
        ctx.fillRect(3, -42, 6, 2);
      } else {
        circle(ctx, -6, -42, 2.6); ctx.fill();
        circle(ctx, 6, -42, 2.6); ctx.fill();
      }
      /* nose and whiskers */
      ctx.fillStyle = '#c96a5a';
      ctx.beginPath();
      ctx.moveTo(-2.5, -37); ctx.lineTo(2.5, -37); ctx.lineTo(0, -34.5); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(63,36,22,.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-8, -36); ctx.lineTo(-20, -38);
      ctx.moveTo(-8, -34); ctx.lineTo(-20, -32);
      ctx.moveTo(8, -36); ctx.lineTo(20, -38);
      ctx.moveTo(8, -34); ctx.lineTo(20, -32);
      ctx.stroke();
      ctx.restore();
    }

    /* the short "open shop" intro that plays when a day starts */
    function drawIntro() {
      var it = state.intro ? state.intro.t : 0;
      var dur = state.intro ? state.intro.dur : 1.9;
      var k = clamp(it / dur, 0, 1);
      if (!wallCache) wallCache = buildWall();
      ctx.drawImage(wallCache, 0, 0, W, H);
      /* the kitchen lights flicker on */
      var on = easeOutCubic(clamp(it / 0.5, 0, 1));
      hangingLamp(604 + Math.sin(it * 1.4) * 3, 0, 22, 0.8);
      menuBoard(774, 20, 184, 100);
      var glow = ctx.createRadialGradient(762, 290, 40, 762, 300, 430);
      glow.addColorStop(0, 'rgba(255,240,200,' + (0.18 + 0.57 * on).toFixed(3) + ')');
      glow.addColorStop(1, 'rgba(255,226,170,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      /* the pass shelf with a bag and a ringing bell */
      rr(ctx, 560, 552, 274, 16, 8);
      ctx.fillStyle = shade(pal.wood, -0.2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      rr(ctx, 566, 553, 262, 5, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.fill();
      paperBag(640, 530, 0.95);
      var bs = Math.sin(it * 22) * Math.max(0, 1 - it * 0.9) * 5;
      bell(772 + bs, 552, 1.05);
      drawCat(592, 548, 0.88, it);
      if (on < 1) {
        ctx.fillStyle = 'rgba(18,10,6,' + (0.72 * (1 - on)).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      /* letterbox bars slide in */
      var lb = easeOutCubic(clamp(it / 0.28, 0, 1)) * 54;
      ctx.fillStyle = '#140c08';
      ctx.fillRect(0, 0, W, lb);
      ctx.fillRect(0, H - lb, W, lb);
      /* the day ticket drops in and gets stamped OPEN */
      var drop = easeOutBack(clamp((it - 0.22) / 0.42, 0, 1));
      var bw = 470, bh = 196, bx = 500 - bw / 2, by = -bh + (232 + bh) * drop;
      ctx.save();
      ctx.translate(500, by + bh / 2);
      ctx.rotate((1 - clamp((it - 0.22) / 0.42, 0, 1)) * -0.06);
      ctx.translate(-500, -(by + bh / 2));
      rr(ctx, bx + 5, by + 8, bw, bh, 20);
      ctx.fillStyle = 'rgba(20,10,4,.35)';
      ctx.fill();
      rr(ctx, bx, by, bw, bh, 20);
      ctx.fillStyle = pal.card;
      ctx.fill();
      grain(bx, by, bw, bh, 0.55);
      rr(ctx, bx, by, bw, bh, 20);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
      rr(ctx, bx + 10, by + 10, bw - 20, bh - 20, 14);
      ctx.strokeStyle = 'rgba(217,83,43,.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      text('DAY ' + (state.intro ? state.intro.day : state.day), 500, by + 64, 22, 800, pal.accent, 'center');
      text('OPEN SHOP!', 500, by + 124, 54, 800, pal.ink, 'center');
      text(cfg.title, 500, by + 162, 18, 700, pal.muted, 'center', true);
      var st = easeOutBack(clamp((it - 0.78) / 0.26, 0, 1));
      if (st > 0.01) {
        ctx.save();
        ctx.translate(bx + bw - 78, by + 42);
        ctx.rotate(-0.16);
        ctx.scale(st, st);
        rr(ctx, -52, -19, 104, 38, 8);
        ctx.strokeStyle = '#c0392b';
        ctx.lineWidth = 3.4;
        ctx.stroke();
        rr(ctx, -46, -13, 92, 26, 5);
        ctx.strokeStyle = 'rgba(192,57,43,.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        text('OPEN', 0, 7, 20, 800, '#c0392b', 'center');
        ctx.restore();
      }
      ctx.restore();
      /* progress dots and the skip hint */
      var dots = 3;
      for (var d = 0; d < dots; d++) {
        circle(ctx, 500 - (dots - 1) * 9 + d * 18, 590, 4.5);
        ctx.fillStyle = d <= Math.floor(k * dots) ? pal.accent : 'rgba(255,250,240,.28)';
        ctx.fill();
      }
      text('Click or press Space to skip', 500, 620, 13, 600, 'rgba(255,250,240,.72)', 'center', true);
    }

    function drawTitle() {
      if (!wallCache) wallCache = buildWall();
      ctx.drawImage(wallCache, 0, 0, W, H);
      var tt = state.titleT;
      hangingLamp(604 + Math.sin(tt * 0.9) * 3, 0, 22, 0.8);
      menuBoard(774, 20, 184, 100);
      var glow = ctx.createRadialGradient(762, 290, 40, 762, 300, 430);
      glow.addColorStop(0, 'rgba(255,240,200,' + (0.68 + Math.sin(tt * 2.3) * 0.05 + Math.sin(tt * 7.1) * 0.02).toFixed(3) + ')');
      glow.addColorStop(1, 'rgba(255,226,170,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
      /* warm dust motes drift through the light */
      for (var dm = 0; dm < 16; dm++) {
        var dx = 520 + hash('dustx' + dm) * 460 + Math.sin(tt * 0.5 + dm) * 16;
        var dy = 90 + ((hash('dusty' + dm) * 520 + tt * (8 + (dm % 4) * 3)) % 520);
        var da = 0.10 + 0.10 * Math.sin(tt * 1.3 + dm * 1.7);
        if (da > 0.01) {
          circle(ctx, dx, dy, 1.4 + (dm % 3) * 0.7);
          ctx.fillStyle = 'rgba(255,236,190,' + da.toFixed(3) + ')';
          ctx.fill();
        }
      }

      /* the title pizza shows a full coat of sauce */
      if (paintItems.length && !state.demoSauced) {
        state.demoSauced = true;
        for (var pi = 0; pi < paintItems.length; pi++) {
          var arr = state.paint[paintItems[pi]];
          if (!arr) continue;
          for (var yy = 0; yy < GRID; yy++) {
            for (var xx = 0; xx < GRID; xx++) {
              var nx = (xx + 0.5) / GRID * 2 - 1, ny = (yy + 0.5) / GRID * 2 - 1;
              if (nx * nx + ny * ny < 0.8) arr[yy * GRID + xx] = 0.95;
            }
          }
        }
        state.paintV++;
      }

      /* A pizza peel under the pie and a little steam make the first screen
         feel like the shop. */
      /* the peel, tilted a little, with the hot pie bobbing above it */
      var bob = Math.sin(tt * 1.4) * 3;
      ctx.save();
      ctx.translate(762, 302 + bob);
      ctx.rotate(-0.045 + Math.sin(tt * 0.8) * 0.012);
      ctx.fillStyle = 'rgba(40,20,8,.22)';
      ctx.beginPath();
      ctx.ellipse(6, 12, 168, 168, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d8a463';
      circle(ctx, 0, 0, 164);
      ctx.fill();
      ctx.strokeStyle = '#8a5526';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#c48a48';
      rr(ctx, 150, -16, 168, 32, 16);
      ctx.fill();
      ctx.strokeStyle = '#8a5526';
      ctx.lineWidth = 3;
      ctx.stroke();
      circle(ctx, 352, 0, 10);
      ctx.fillStyle = '#82501f';
      ctx.fill();
      ctx.restore();

      /* steam from the hot pizza */
      drawSteam(762, 190 + bob, 34, 4, tt, 0.3);

      drawBaseInked(762, 300 + bob, 136, { sauce: 1, cheese: 1 });
      var demo = cfg.demo || [];
      for (var i = 0; i < demo.length; i++) {
        itemAt(demo[i][0], 762 + demo[i][1], 300 + bob + demo[i][2], (demo[i][3] || 1) * 1.1, i * 0.8);
      }

      /* a small pass shelf with a bag, the bell, the shop cat and the chef */
      rr(ctx, 560, 552, 274, 16, 8);
      ctx.fillStyle = shade(pal.wood, -0.2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      rr(ctx, 566, 553, 262, 5, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.fill();
      paperBag(640, 530, 0.95);
      bell(772 + Math.sin(tt * 1.8) * 1.5, 552, 1.05);
      drawCat(592, 548, 0.88, tt);
      drawChef(930, 496, 0.95, tt);

      var size = 60;
      ctx.font = F(size, 800);
      var tw = ctx.measureText(cfg.title.toUpperCase()).width;
      while (tw > 392 && size > 26) {
        size -= 2;
        ctx.font = F(size, 800);
        tw = ctx.measureText(cfg.title.toUpperCase()).width;
      }
      var sw = Math.max(280, tw + 64), sh = size + 46;
      var sx = 92, sy = 118;

      /* rope hangers */
      ctx.strokeStyle = '#6b5240';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + 26, 26);
      ctx.lineTo(sx + 34, sy + 8);
      ctx.moveTo(sx + sw - 26, 26);
      ctx.lineTo(sx + sw - 34, sy + 8);
      ctx.stroke();

      var se = easeOutBack(clamp((tt - 0.05) / 0.55, 0, 1));
      ctx.save();
      ctx.translate(sx + sw / 2, sy + sh / 2);
      ctx.scale(0.8 + 0.2 * se, 0.8 + 0.2 * se);
      ctx.rotate(-0.014 + Math.sin(tt * 0.9) * 0.006);
      ctx.translate(-(sx + sw / 2), -(sy + sh / 2));
      rr(ctx, sx + 4, sy + 6, sw, sh, 12);
      ctx.fillStyle = 'rgba(52,30,16,.32)';
      ctx.fill();
      rr(ctx, sx, sy, sw, sh, 12);
      ctx.fillStyle = pal.bar;
      ctx.fill();
      rr(ctx, sx, sy, sw, sh, 12);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      rr(ctx, sx + 7, sy + 7, sw - 14, sh - 14, 8);
      ctx.strokeStyle = 'rgba(255,240,210,.36)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      text(cfg.title.toUpperCase(), sx + sw / 2, sy + sh / 2 + size * 0.33, size, 800, pal.card, 'center');
      /* a soft sheen sweeps across the sign */
      ctx.save();
      rr(ctx, sx, sy, sw, sh, 12);
      ctx.clip();
      var shx = sx - 140 + ((tt * 0.28) % 1.5) * (sw + 280);
      var shg = ctx.createLinearGradient(shx, sy, shx + 90, sy + sh);
      shg.addColorStop(0, 'rgba(255,255,255,0)');
      shg.addColorStop(0.5, 'rgba(255,255,255,.22)');
      shg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = shg;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.restore();
      ctx.restore();

      text('RESTAURANT SHIFT', sx, sy + sh + 28, 14, 700, pal.accent);

      var lines = wrap(cfg.tagline, 424, 18, 400, true);
      for (var li = 0; li < lines.length; li++) {
        text(lines[li], sx, sy + sh + 56 + li * 23, 18, 400, pal.ink, 'left', true);
      }

      var cy = sy + sh + 56 + lines.length * 23 + 18;
      for (var c = 0; c < cfg.controls.length; c++) {
        circle(ctx, sx + 8, cy - 5 + c * 28, 4.5);
        ctx.fillStyle = pal.accent;
        ctx.fill();
        text(cfg.controls[c], sx + 24, cy + c * 28, 17, 400, pal.muted, 'left', true);
      }

      var startY = Math.max(430, Math.min(cy + cfg.controls.length * 28 + 24, 500));
      var pg = 0.5 + Math.sin(tt * 3.2) * 0.5;
      ctx.save();
      ctx.globalAlpha = 0.16 + pg * 0.16;
      rr(ctx, sx - 5 - pg * 5, startY - 5 - pg * 5, 278 + pg * 10, 74 + pg * 10, 22);
      ctx.fillStyle = pal.accent;
      ctx.fill();
      ctx.restore();
      button(sx, startY, 268, 64,
        'Start day ' + saved.day, function () { startDay(saved.day); }, { kind: 'primary' });
      text('How to play  ›', 380, startY + 40, 18, 400, pal.accent, 'left', true);
      button(372, startY + 14, 190, 40, '', openHelp, { kind: 'hit' });
      text('Kitchen bot: ' + (bot.on ? 'ON' : 'OFF'), 380, startY + 80, 17, 700, bot.on ? pal.accent2 : pal.muted, 'left', true);
      button(372, startY + 58, 200, 34, '', toggleBot, { kind: 'hit' });

      text('Best tip $' + saved.best + '  ·  Cash $' + saved.cash, sx, H - 16, 15, 400, pal.muted, 'left', true);
      text('Space starts the day', sx + 250, H - 16, 14, 400, 'rgba(70,40,20,.42)', 'left', true);

      if (state.stars[saved.day]) {
        for (var s = 0; s < 5; s++) {
          star(880 + s * 30, H - 52, 12);
          ctx.fillStyle = s < state.stars[saved.day] ? '#f2b322' : 'rgba(70,40,20,.16)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(63,36,22,.22)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    function drawDayEnd() {
      var et = state.dayEndT;
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
      var pop = easeOutBack(clamp(et / 0.45, 0, 1));
      ctx.save();
      ctx.translate(500, 320);
      ctx.scale(0.86 + 0.14 * pop, 0.86 + 0.14 * pop);
      ctx.translate(-500, -320);
      panel(250, 108, 500, 424, pal.card, 24);
      text('DAY ' + state.day + ' COMPLETE', 500, 178, 30, 800, pal.ink, 'center', true);
      text('The rush is over. Count your tips.', 500, 208, 15, 500, pal.muted, 'center');

      var ck = easeOutCubic(clamp((et - 0.22) / 0.8, 0, 1));
      text('Tips today', 340, 274, 16, 600, pal.muted);
      text('$' + Math.round(state.tipToday * ck), 660, 274, 26, 800, pal.ink, 'right');
      text('Cash in the till', 340, 320, 16, 600, pal.muted);
      text('$' + Math.round((state.cash - state.tipToday) + state.tipToday * ck), 660, 320, 26, 800, pal.ink, 'right');
      text('Best single tip', 340, 366, 16, 600, pal.muted);
      text('$' + Math.round(state.best * ck), 660, 366, 26, 800, pal.accent2, 'right');

      var rating = state.stars[state.day] || 0;
      for (var s = 0; s < 5; s++) {
        var lit = s < state.dayStarsShown;
        var sp = lit ? easeOutBack(clamp((et - 0.45 - s * 0.16) / 0.22, 0, 1)) : 0;
        if (lit && sp > 0.01) {
          ctx.save();
          ctx.translate(438 + s * 31, 404);
          ctx.scale(sp, sp);
          star(0, 0, 13);
          ctx.fillStyle = '#f2b322';
          ctx.fill();
          ctx.restore();
        } else {
          star(438 + s * 31, 404, 13);
          ctx.fillStyle = 'rgba(0,0,0,.12)';
          ctx.fill();
        }
      }
      if (rating >= 5 && state.dayStarsShown >= 5) {
        var bp = easeOutBack(clamp((et - 1.3) / 0.3, 0, 1));
        if (bp > 0.01) {
          ctx.save();
          ctx.translate(500, 236);
          ctx.scale(bp, bp);
          text('PERFECT DAY!', 0, 0, 15, 800, pal.accent, 'center');
          ctx.restore();
        }
      }
      ctx.restore();

      var pg = 0.5 + Math.sin(state.t * 3.2) * 0.5;
      ctx.save();
      ctx.globalAlpha = 0.14 + pg * 0.14;
      rr(ctx, 376 - pg * 4, 430 - pg * 4, 248 + pg * 8, 70 + pg * 8, 20);
      ctx.fillStyle = pal.accent;
      ctx.fill();
      ctx.restore();
      button(382, 436, 236, 58, 'Start day ' + (state.day + 1), function () {
        startDay(state.day + 1);
      }, { kind: 'primary' });
    }

    /* ---------------- canvas fit, input, loop ---------------- */

    function fit() {
      var rect = canvas.getBoundingClientRect();
      var cssW = rect.width || 1000;
      var pw = Math.max(320, Math.round(cssW));
      if (canvas.width !== pw) {
        canvas.width = pw;
        canvas.height = Math.round(pw * H / W);
      }
      ctx.setTransform(canvas.width / W, 0, 0, canvas.width / W, 0, 0);
    }

    function render() {
      fit();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
      buttons.length = 0;
      if (state.mode === 'title') drawTitle();
      else if (state.mode === 'intro') drawIntro();
      else if (state.mode === 'dayEnd') drawDayEnd();
      else {
        drawBackdrop();
        drawHeader();
        drawTicket();
        if (state.station === 'build') drawBuild();
        else if (state.station === 'cook') drawCook();
        else if (state.station === 'finish') {
          if (finishKind === 'cut') drawCutStation();
          else drawTopStation();
        } else drawServe();
        /* a soft light wipe sweeps the station as it changes */
        if (state.stationT < 0.36) {
          var wk = clamp(state.stationT / 0.36, 0, 1);
          ctx.save();
          ctx.beginPath();
          ctx.rect(340, 84, 640, 528);
          ctx.clip();
          var wx = 300 + wk * 760;
          var wg = ctx.createLinearGradient(wx - 90, 0, wx + 90, 0);
          wg.addColorStop(0, 'rgba(255,255,255,0)');
          wg.addColorStop(0.5, 'rgba(255,250,235,' + (0.22 * (1 - wk)).toFixed(3) + ')');
          wg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = wg;
          ctx.fillRect(340, 84, 640, 528);
          ctx.restore();
        }
      }
      drawFx();
      if (state.toastT > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, state.toastT * 2);
        rr(ctx, 400, 560, 200, 34, 17);
        ctx.fillStyle = 'rgba(20,12,8,.82)';
        ctx.fill();
        text(state.toast, 500, 583, 13, 700, '#fff', 'center');
        ctx.restore();
      }
      if (state.help) {
        buttons.length = 0;
        drawHelp();
      }
      drawButtons();
    }

    function click(x, y) {
      for (var i = buttons.length - 1; i >= 0; i--) {
        var b = buttons[i];
        if (b.disabled) continue;
        if (state.help && !b.modal) continue;
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          b.action();
          return;
        }
      }
    }

    function localPoint(e) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (W / rect.width),
        y: (e.clientY - rect.top) * (H / rect.height)
      };
    }

    function stamp(x, y) {
      var spot = foodSpot();
      var g = state.paint[state.spread];
      if (!g) return;
      var gx = (x - (spot.x - spot.r)) / (spot.r * 2) * GRID;
      var gy = (y - (spot.y - spot.r)) / (spot.r * 2) * GRID;
      var rad = 2.9;
      for (var yy = Math.floor(gy - rad); yy <= Math.ceil(gy + rad); yy++) {
        for (var xx = Math.floor(gx - rad); xx <= Math.ceil(gx + rad); xx++) {
          if (xx < 0 || yy < 0 || xx >= GRID || yy >= GRID) continue;
          var d = Math.sqrt((xx - gx) * (xx - gx) + (yy - gy) * (yy - gy));
          if (d > rad) continue;
          var nx = (xx + 0.5) / GRID * 2 - 1, ny = (yy + 0.5) / GRID * 2 - 1;
          if (nx * nx + ny * ny > 0.94) continue;
          var v = 0.45 + (1 - d / rad) * 0.55;
          if (g[yy * GRID + xx] < v) g[yy * GRID + xx] = v;
        }
      }
    }

    function paintAt(x, y) {
      if (!state.spread) return;
      var spot = foodSpot();
      var dx = (x - spot.x) / spot.r, dy = (y - spot.y) / spot.r;
      if (dx * dx + dy * dy > 1.06) return;
      var last = state.paintLast;
      var lx = last ? last.x : x, ly = last ? last.y : y;
      var dist = Math.sqrt((x - lx) * (x - lx) + (y - ly) * (y - ly));
      var steps = Math.min(10, Math.max(1, Math.ceil(dist / 9)));
      for (var s = 1; s <= steps; s++) {
        stamp(lx + (x - lx) * s / steps, ly + (y - ly) * s / steps);
      }
      state.paintLast = { x: x, y: y };
      state.paintV++;
    }

    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      var p = localPoint(e);
      state.pointer = { x: p.x, y: p.y, inside: true };
      state.dragging = true;
      if (state.mode === 'intro') { finishIntro(); return; }
      var spot = foodSpot();
      var dx = (p.x - spot.x) / (spot.r + 30), dy = (p.y - spot.y) / (spot.r + 30);
      var onFood = dx * dx + dy * dy <= 1;
      if (state.station === 'build' && state.spread && onFood) {
        state.paintLast = null;
        paintAt(p.x, p.y);
      } else click(p.x, p.y);
    }, { passive: false });

    canvas.addEventListener('pointermove', function (e) {
      var p = localPoint(e);
      state.pointer = { x: p.x, y: p.y, inside: true };
      if (state.dragging && state.station === 'build' && state.spread) paintAt(p.x, p.y);
    });

    canvas.addEventListener('pointerup', function () {
      state.dragging = false;
      state.paintLast = null;
    });

    canvas.addEventListener('pointerleave', function () {
      state.dragging = false;
      state.pointer.inside = false;
    });

    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        primary();
        return;
      }
      if (e.key === 'Escape' && state.mode === 'intro') { finishIntro(); return; }
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= 9) {
        var list = state.station === 'build' ? items : state.station === 'finish' ? finishing : [];
        if (list[n - 1]) {
          if (state.station === 'build') addItem(list[n - 1].id);
          else addFinish(list[n - 1].id);
        }
      }
      if (e.key === 'u' || e.key === 'U' || e.key === 'Backspace') { e.preventDefault(); undo(); }
    });

    window.addEventListener('resize', fit);

    var last = 0;
    function loop(t) {
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      update(dt);
      render();
      requestAnimationFrame(loop);
    }

    fit();
    requestAnimationFrame(loop);

    window.__papaKitchen = {
      cfg: cfg, state: state,
      start: function (day) { startDay(day, true); },
      startWithIntro: function (day) { startDay(day); },
      finishIntro: finishIntro,
      addItem: addItem, addFinish: addFinish,
      toCook: toCook, takeOut: takeOut, finish: finishCustomer, next: nextAfterServe,
      cut: commitCut, bot: bot, toggleBot: toggleBot
    };
  }

  window.PapaKitchen = { create: create };
})();

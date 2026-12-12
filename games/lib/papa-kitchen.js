/* Shared engine for the Papa-style restaurant games.
   One shift loop: take an order, build it, cook it, finish it, serve it.
   A game is a config object: items, order generator, drawing and colours. */
(function () {
  'use strict';

  var W = 1000, H = 640;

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
  function F(px, w) {
    return (w || 600) + ' ' + px + 'px ui-rounded, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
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

    var labels = { build: 'Ingredients', cook: 'Cook', cut: 'Cut', speed: 'Speed' };
    if (cfg.labels) for (var lk in cfg.labels) labels[lk] = cfg.labels[lk];

    var buttons = [];
    var saveKey = 'ug.' + cfg.slug;
    var saved = { day: 1, cash: 0, best: 0 };
    try {
      var raw = localStorage.getItem(saveKey);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o.day === 'number') {
          saved = { day: Math.max(1, o.day | 0), cash: o.cash | 0, best: o.best | 0 };
        }
      }
    } catch (e) { /* private mode */ }

    var state = {
      mode: 'title',
      day: saved.day,
      cash: saved.cash,
      best: saved.best,
      qi: 0,
      qCount: 3,
      customer: null,
      order: [],
      placed: [],
      station: 'build',
      patience: 1,
      patienceMax: 70,
      bake: 0,
      cooking: false,
      cookScore: 0,
      cutAngle: 0,
      cuts: [],
      cutScore: 0,
      flash: 0,
      results: null,
      tipToday: 0,
      streak: 0,
      paused: false,
      help: false,
      muted: false,
      t: 0
    };
    try { state.muted = localStorage.getItem(saveKey + '.muted') === '1'; } catch (e) { /* ignore */ }

    function save() {
      state.best = Math.max(state.best, saved.best);
      saved.day = state.day;
      saved.cash = state.cash;
      saved.best = state.best;
      try {
        localStorage.setItem(saveKey, JSON.stringify({ day: state.day, cash: state.cash, best: state.best }));
      } catch (e) { /* ignore */ }
    }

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
    }
    function toggleSound() {
      state.muted = !state.muted;
      try { localStorage.setItem(saveKey + '.muted', state.muted ? '1' : '0'); } catch (e) { /* ignore */ }
      sfx('tap');
    }
    function openHelp() { state.help = true; }
    function closeHelp() { state.help = false; }

    /* ---------------- flow ---------------- */

    function startDay(day) {
      state.day = day;
      state.qi = 0;
      state.qCount = Math.min(6, 2 + day);
      state.tipToday = 0;
      state.mode = 'play';
      spawnCustomer();
    }

    function spawnCustomer() {
      if (state.qi >= state.qCount) {
        state.mode = 'dayEnd';
        save();
        return;
      }
      state.qi++;
      var names = ['Mia', 'Leo', 'Sam', 'Nora', 'Kai', 'Ivy', 'Ben', 'Zoe', 'Rex', 'Ada', 'Pip', 'Jo', 'Max', 'Lily', 'Omar', 'Tess', 'Ruth', 'Enzo'];
      state.customer = {
        name: pick(names),
        skin: pick(['#f2c9a0', '#e0a878', '#c68a5c', '#8d5524', '#f7d9b8', '#a9714b']),
        hair: pick(['#2b1b12', '#5a3825', '#a0522d', '#1f2937', '#7c3aed', '#b45309']),
        shirt: pick(['#e4572e', '#2f9e44', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#0ea5e9'])
      };
      state.order = cfg.makeOrder(state.day);
      state.placed = [];
      state.station = 'build';
      state.patience = 1;
      state.patienceMax = Math.max(42, 82 - state.day * 6);
      state.bake = 0;
      state.cooking = false;
      state.cookScore = 0;
      state.cutAngle = 0.7;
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
      return c;
    }

    function addItem(id) {
      if (state.station !== 'build') return;
      var fills = cfg.fills || [];
      if (fills.indexOf(id) >= 0) {
        var already = counts()[id] || 0;
        if (already >= 3) return;
      }
      var a = Math.random() * Math.PI * 2;
      var r = Math.sqrt(Math.random()) * (cfg.spread || 0.58);
      state.placed.push({ id: id, x: Math.cos(a) * r, y: Math.sin(a) * r });
      sfx('tap');
    }

    function undo() {
      if (state.station !== 'build') return;
      state.placed.pop();
      sfx('undo');
    }

    function toOven() {
      if (state.station !== 'build' || !state.placed.length) return;
      state.station = 'cook';
      state.cooking = true;
      state.bake = 0;
      state.cutAngle = 0.7;
      sfx('oven');
    }

    function takeOut(auto) {
      if (state.station !== 'cook' || !state.cooking) return;
      state.cooking = false;
      var v = state.bake;
      var d = Math.abs(v - 0.77);
      state.cookScore = clamp(1 - d / 0.2, 0, 1);
      if (auto) state.cookScore = 0;
      sfx(auto ? 'bad' : state.cookScore > 0.55 ? 'out' : 'bad');
      if (cfg.hasCut) {
        state.station = 'cut';
        state.cutAngle = 0.7;
      } else {
        finishCustomer(false);
      }
    }

    function doCut() {
      if (state.station !== 'cut' || state.cuts.length >= 6) return;
      var target = -Math.PI / 2 + state.cuts.length * (Math.PI / 3);
      var err = Math.abs(angDiff(state.cutAngle, target));
      var piece = clamp(1 - err / 0.34, 0, 1);
      state.cuts.push({ a: state.cutAngle, p: piece });
      state.flash = 0.3;
      sfx('cut');
      if (state.cuts.length === 6) {
        var sum = 0;
        for (var i = 0; i < state.cuts.length; i++) sum += state.cuts[i].p;
        state.cutScore = sum / 6;
        finishCustomer(false);
      }
    }

    function buildScore() {
      var c = counts(), err = 0, total = 0, used = {}, i, it, id;
      for (i = 0; i < state.order.length; i++) {
        it = state.order[i];
        total += Math.max(1, it.n);
        err += Math.abs((c[it.id] || 0) - it.n);
        used[it.id] = true;
      }
      for (id in c) {
        if (!used[id]) err += c[id];
      }
      return clamp(1 - err / Math.max(1, total), 0, 1);
    }

    function finishCustomer(left) {
      state.cooking = false;
      var b = left ? 0 : buildScore();
      var ck = left ? 0 : state.cookScore;
      var cut = left ? 0 : state.cutScore;
      var p = left ? 0 : clamp(state.patience, 0, 1);
      var total;
      if (cfg.hasCut) total = b * 0.45 + ck * 0.27 + cut * 0.13 + p * 0.15;
      else total = b * 0.55 + ck * 0.28 + p * 0.17;
      if (left) total = 0;
      var stars = left ? 0 : clamp(Math.round(total * 5), 1, 5);
      var tip = left ? 0 : Math.round((1 + total * 5) * (0.55 + 0.45 * p));
      state.streak = (!left && stars >= 4) ? state.streak + 1 : 0;
      var bonus = (!left && state.streak >= 3) ? 1 : 0;
      tip += bonus;
      state.cash += tip;
      state.tipToday += tip;
      if (tip > state.best) state.best = tip;
      state.results = {
        build: b, cook: ck, cut: cut, speed: p,
        total: total, stars: stars, tip: tip, left: left,
        bonus: bonus, streak: state.streak
      };
      state.station = 'serve';
      sfx(left ? 'bad' : total > 0.85 ? 'good' : 'out');
      save();
    }

    function nextAfterServe() {
      if (state.qi >= state.qCount) {
        state.mode = 'dayEnd';
        save();
      } else {
        spawnCustomer();
      }
    }

    function primary() {
      if (state.help) { closeHelp(); return; }
      if (state.mode === 'title') { startDay(saved.day); return; }
      if (state.mode === 'dayEnd') { startDay(state.day + 1); return; }
      if (state.station === 'build') {
        if (state.placed.length) toOven();
      } else if (state.station === 'cook') {
        if (state.cooking) takeOut(false);
      } else if (state.station === 'cut') {
        doCut();
      } else if (state.station === 'serve') {
        nextAfterServe();
      }
    }

    function update(dt) {
      state.t += dt;
      if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
      if (state.mode !== 'play') return;
      if (state.paused || state.help) return;
      if (state.station !== 'serve') {
        state.patience -= dt / state.patienceMax;
        if (state.patience <= 0) {
          state.patience = 0;
          finishCustomer(true);
          return;
        }
      }
      if (state.station === 'cook' && state.cooking) {
        state.bake = Math.min(1, state.bake + dt / (cfg.cookTime || 6.5));
        if (state.bake >= 1) takeOut(true);
      }
      if (state.station === 'cut') state.cutAngle += dt * 1.6;
    }

    /* ---------------- drawing helpers ---------------- */

    function text(str, x, y, size, weight, color, align, serif) {
      ctx.font = serif ? ((weight || 700) + ' ' + size + 'px Georgia, "Times New Roman", serif') : F(size, weight);
      ctx.fillStyle = color || pal.ink;
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(str, x, y);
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

    function drawBackdrop() {
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = 30;
      for (var i = -H; i < W + H; i += 78) {
        ctx.beginPath();
        ctx.moveTo(i, 64);
        ctx.lineTo(i + H, H);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,.05)';
      ctx.fillRect(0, 64, W, 8);
    }

    function drawHelp() {
      ctx.fillStyle = 'rgba(20,12,8,.58)';
      ctx.fillRect(0, 0, W, H);
      panel(238, 90, 524, 462, pal.card, 22);
      text('How to play', 500, 148, 30, 800, pal.ink, 'center', true);
      text(cfg.title, 500, 174, 13, 700, pal.accent, 'center');

      var steps = cfg.howto || cfg.controls;
      var y = 212, i, j, lines;
      for (i = 0; i < steps.length; i++) {
        circle(ctx, 292, y - 5, 12);
        ctx.fillStyle = pal.accent;
        ctx.fill();
        text(String(i + 1), 292, y, 13, 800, '#fff', 'center');
        lines = wrap(steps[i], 396, 14, 500);
        for (j = 0; j < lines.length; j++) {
          text(lines[j], 318, y + j * 19, 14, 500, pal.ink);
        }
        y += lines.length * 19 + 12;
      }

      if (cfg.tips && cfg.tips.length) {
        text('TIPS', 292, y + 2, 10, 800, pal.muted);
        lines = wrap(cfg.tips[0], 396, 13, 600);
        for (j = 0; j < lines.length; j++) {
          text(lines[j], 318, y + 20 + j * 18, 13, 600, pal.muted);
        }
      }

      button(360, 486, 280, 48, 'Got it, start cooking', closeHelp, { kind: 'primary', modal: true });
    }

    function wrap(str, maxW, size, weight) {
      ctx.font = F(size, weight);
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
        count: opts.count || 0, modal: !!opts.modal
      });
    }

    function drawButton(b) {
      if (b.kind === 'hit') return;
      ctx.save();
      ctx.globalAlpha = b.disabled ? 0.42 : 1;
      rr(ctx, b.x, b.y, b.w, b.h, b.kind === 'primary' ? 16 : 14);
      if (b.kind === 'primary') {
        ctx.fillStyle = pal.accent;
      } else if (b.kind === 'ghost') {
        ctx.fillStyle = 'rgba(255,255,255,.45)';
      } else {
        ctx.fillStyle = '#fffdf7';
      }
      ctx.fill();
      ctx.strokeStyle = b.kind === 'primary' ? 'rgba(0,0,0,.12)' : 'rgba(0,0,0,.14)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      var tx = b.x + b.w / 2;
      if (b.icon) {
        cfg.drawItem(ctx, b.icon, b.x + 24, b.y + b.h / 2, 0.52);
        tx = b.x + b.w / 2 + 14;
      }
      ctx.font = F(b.w < 120 ? 14 : 16, 700);
      ctx.fillStyle = b.kind === 'primary' ? '#fff' : pal.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, tx, b.y + b.h / 2 + 1);

      if (b.count > 0) {
        circle(ctx, b.x + b.w - 4, b.y + 4, 10);
        ctx.fillStyle = pal.accent2;
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = F(11, 700);
        ctx.fillText('x' + b.count, b.x + b.w - 4, b.y + 5);
      }
      ctx.restore();
    }

    function drawButtons() {
      for (var i = 0; i < buttons.length; i++) drawButton(buttons[i]);
    }

    function panel(x, y, w, h, fill, radius) {
      rr(ctx, x, y, w, h, radius || 18);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.10)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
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

    function face(cx, cy, r, cust) {
      ctx.fillStyle = cust.shirt;
      circle(ctx, cx, cy + r * 1.05, r * 1.05);
      ctx.fill();
      ctx.fillStyle = cust.skin;
      circle(ctx, cx, cy, r);
      ctx.fill();
      ctx.fillStyle = cust.hair;
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.08, r * 1.02, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2b1b12';
      circle(ctx, cx - r * 0.34, cy + r * 0.02, Math.max(1.4, r * 0.09));
      ctx.fill();
      circle(ctx, cx + r * 0.34, cy + r * 0.02, Math.max(1.4, r * 0.09));
      ctx.fill();
      ctx.strokeStyle = '#2b1b12';
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.16, r * 0.34, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.fillStyle = 'rgba(214,88,88,.18)';
      circle(ctx, cx - r * 0.56, cy + r * 0.2, r * 0.17);
      ctx.fill();
      circle(ctx, cx + r * 0.56, cy + r * 0.2, r * 0.17);
      ctx.fill();
    }

    function drawPizza(cx, cy, R) {
      var c = counts();
      cfg.drawBase(ctx, cx, cy, R, c);
      var fills = cfg.fills || [];
      for (var i = 0; i < state.placed.length; i++) {
        var p = state.placed[i];
        if (fills.indexOf(p.id) >= 0) continue;
        cfg.drawItem(ctx, p.id, cx + p.x * R, cy + p.y * R, 1);
      }
      if (state.bake > 0.03) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.5, state.bake * 0.42);
        ctx.fillStyle = '#6d330c';
        circle(ctx, cx, cy, R * 0.97);
        ctx.fill();
        ctx.restore();
      }
      if (state.bake >= 1) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#241208';
        for (var s = 0; s < 9; s++) {
          var a = s * 2.4, d = R * (0.2 + (s % 3) * 0.22);
          circle(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * 0.07);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    /* ---------------- screens ---------------- */

    function drawHeader() {
      ctx.fillStyle = pal.bar;
      ctx.fillRect(0, 0, W, 64);
      text(cfg.title.toUpperCase(), 24, 39, 17, 800, '#fff');

      var n = cfg.steps.length;
      var cw = 96, gap = 8;
      var sx = 500 - (n * cw + (n - 1) * gap) / 2;
      var active = state.station === 'build' ? 0 : state.station === 'cook' ? 1 : state.station === 'cut' ? 2 : n - 1;
      for (var i = 0; i < n; i++) {
        rr(ctx, sx + i * (cw + gap), 17, cw, 30, 15);
        if (i === active) ctx.fillStyle = pal.accent;
        else if (i < active) ctx.fillStyle = 'rgba(255,255,255,.16)';
        else ctx.fillStyle = 'rgba(255,255,255,.07)';
        ctx.fill();
        text(cfg.steps[i], sx + i * (cw + gap) + cw / 2, 38, 12, i === active ? 800 : 600,
          i === active ? '#fff' : 'rgba(255,255,255,.62)', 'center');
      }

      text('$' + state.cash, 976, 31, 21, 800, '#fff', 'right');
      text('Day ' + state.day + ' · ' + Math.min(state.qi, state.qCount) + ' / ' + state.qCount,
        976, 50, 12, 600, 'rgba(255,255,255,.55)', 'right');

      iconButton(748, 32, 14, function () { speakerGlyph(748, 32, state.muted); }, toggleSound);
      iconButton(788, 32, 14, function () { text('?', 788, 38, 18, 800, '#fff', 'center', true); }, openHelp);
    }

    function drawTicket() {
      var x = 20, y = 84, w = 300;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.16)';
      rr(ctx, x + 3, y + 6, w, 536, 18);
      ctx.fill();
      ctx.restore();
      panel(x, y, w, 536, pal.card, 18);

      text('ORDER', 40, 116, 11, 800, pal.muted);
      face(272, 126, 27, state.customer);
      text(state.customer.name, 40, 146, 19, 800, pal.ink);

      rr(ctx, 40, 160, 240, 9, 4.5);
      ctx.fillStyle = 'rgba(0,0,0,.10)';
      ctx.fill();
      if (state.patience > 0) {
        var col = state.patience > 0.5 ? pal.accent2 : state.patience > 0.25 ? '#e0a02c' : '#d44a3a';
        rr(ctx, 40, 160, Math.max(6, 240 * state.patience), 9, 4.5);
        ctx.fillStyle = col;
        ctx.fill();
      }
      var c = counts();
      var top = 196, rowH = 40;
      var maxRows = 6;
      if (state.order.length > maxRows) rowH = Math.min(34, (392 - top) / state.order.length);
      for (var i = 0; i < state.order.length; i++) {
        var it = state.order[i];
        var ry = top + i * rowH;
        if (it.id.indexOf('sauce') < 0 && it.id.indexOf('cheese') < 0) {
          cfg.drawItem(ctx, it.id, 54, ry - 4, 0.42);
        }
        text(cfg.name(it.id), 76, ry, 15, 600, pal.ink);
        var have = c[it.id] || 0;
        if (have === it.n) {
          circle(ctx, 292, ry - 5, 11);
          ctx.fillStyle = pal.accent2;
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(287, ry - 5);
          ctx.lineTo(291, ry - 1);
          ctx.lineTo(298, ry - 10);
          ctx.stroke();
        } else {
          text('x' + it.n, 296, ry, 15, 700, have > it.n ? '#c44' : pal.muted, 'right');
        }
      }

      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(40, 452);
      ctx.lineTo(300, 452);
      ctx.stroke();
      text('TODAY', 40, 478, 10, 700, pal.muted);
      text('$' + state.tipToday, 40, 502, 22, 800, pal.ink);
      text('CUSTOMER ' + Math.min(state.qi, state.qCount) + ' / ' + state.qCount, 300, 478, 10, 700, pal.muted, 'right');
      text('Best tip $' + state.best, 300, 502, 12, 600, pal.muted, 'right');
    }

    function drawBuild() {
      panel(348, 92, 624, 316, pal.wood, 20);
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = '#2b1a12';
      for (var gx = 364; gx < 966; gx += 36) ctx.fillRect(gx, 100, 8, 300);
      ctx.restore();

      var cx = 660, cy = 246, R = 112;
      cfg.drawBase(ctx, cx, cy, R, counts());
      var fills = cfg.fills || [];
      for (var i = 0; i < state.placed.length; i++) {
        var p = state.placed[i];
        if (fills.indexOf(p.id) >= 0) continue;
        cfg.drawItem(ctx, p.id, cx + p.x * R, cy + p.y * R, 1);
      }

      text('Click an ingredient to add it to the ' + (cfg.baseWord || 'base') + '.', 660, 424, 14, 600, pal.muted, 'center');

      var cols = cfg.cols || 4, gap = 8;
      var bw = (624 - (cols - 1) * gap) / cols;
      for (var k = 0; k < cfg.items.length; k++) {
        var item = cfg.items[k];
        var col = k % cols, row = Math.floor(k / cols);
        var bx = 348 + col * (bw + gap);
        var by = 436 + row * 56;
        button(bx, by, bw, 48, item.label, (function (id) {
          return function () { addItem(id); };
        })(item.id), { icon: item.id, count: counts()[item.id] || 0 });
      }

      button(348, 548, 132, 52, 'Undo', undo, {
        kind: 'ghost', disabled: state.placed.length === 0
      });
      button(828, 548, 144, 52, cfg.bakeLabel || 'Bake →', toOven, {
        kind: 'primary', disabled: state.placed.length === 0
      });
    }

    function drawCook() {
      panel(348, 92, 624, 352, '#3a2a26', 22);
      rr(ctx, 386, 116, 548, 300, 16);
      ctx.fillStyle = '#241a18';
      ctx.fill();

      var cx = 660, cy = 258, R = 104;
      var glow = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R * 2);
      glow.addColorStop(0, 'rgba(255,150,60,' + (0.12 + state.bake * 0.22) + ')');
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(386, 116, 548, 300);

      drawPizza(cx, cy, R);

      ctx.strokeStyle = 'rgba(255,255,255,.08)';
      ctx.lineWidth = 10;
      circle(ctx, 660, 258, 150);
      ctx.stroke();

      var v = state.bake;
      var mx = 348, my = 470, mw = 624, mh = 28;
      rr(ctx, mx, my, mw, mh, 14);
      ctx.fillStyle = 'rgba(0,0,0,.10)';
      ctx.fill();
      ctx.save();
      rr(ctx, mx, my, mw, mh, 14);
      ctx.clip();
      function zone(a, b, col) {
        ctx.fillStyle = col;
        ctx.fillRect(mx + mw * a, my, mw * (b - a), mh);
      }
      zone(0, 0.55, '#cdbba2');
      zone(0.55, 0.68, '#e6bb6c');
      zone(0.68, 0.86, '#4fae66');
      zone(0.86, 1, '#b3502f');
      ctx.restore();

      var px = mx + mw * v;
      ctx.fillStyle = '#fff';
      ctx.fillRect(px - 2.5, my - 8, 5, mh + 16);
      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      ctx.moveTo(px - 8, my - 12);
      ctx.lineTo(px + 8, my - 12);
      ctx.lineTo(px, my - 2);
      ctx.closePath();
      ctx.fill();

      text('RAW', 352, 462, 10, 700, pal.muted);
      text('PERFECT', 660, 462, 10, 700, '#2f8f4e', 'center');
      text('BURNT', 972, 462, 10, 700, '#a3452a', 'right');

      text('Take it out while the bar is in the green.', 348, 576, 14, 600, pal.muted);
      text(Math.round(v * 100) + '%', 660, 580, 15, 800, pal.ink, 'center');
      button(760, 540, 212, 56, cfg.takeOutLabel || 'Take it out', function () { takeOut(false); }, {
        kind: 'primary', disabled: !state.cooking
      });
    }

    function drawCut() {
      panel(410, 92, 500, 356, '#d9ab6f', 18);
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#7a4c23';
      for (var by = 120; by < 440; by += 26) ctx.fillRect(420, by, 480, 3);
      ctx.restore();

      var cx = 660, cy = 262, R = 124;
      drawPizza(cx, cy, R);

      var i, a;
      ctx.save();
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = 'rgba(60,35,18,.45)';
      ctx.lineWidth = 2;
      for (i = 0; i < 6; i++) {
        a = -Math.PI / 2 + i * Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * R * 0.12, cy + Math.sin(a) * R * 0.12);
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

      var ka = state.cutAngle;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ka);
      ctx.fillStyle = '#e8e8ee';
      ctx.strokeStyle = '#8b8b99';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(R * 0.1, -8);
      ctx.lineTo(R + 34, -3);
      ctx.lineTo(R + 34, 5);
      ctx.lineTo(R * 0.1, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2c2c38';
      rr(ctx, -R * 0.52, -7, R * 0.6, 14, 6);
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

      for (i = 0; i < 6; i++) {
        circle(ctx, cx - 75 + i * 30, 486, 9);
        ctx.fillStyle = i < state.cuts.length ? pal.accent : 'rgba(0,0,0,.12)';
        ctx.fill();
      }
      text('Click when the knife lines up with a dashed guide.', 660, 522, 15, 600, pal.muted, 'center');
      text('Clicks left: ' + (6 - state.cuts.length), 348, 576, 14, 600, pal.muted);
      button(760, 540, 212, 56, 'Cut', doCut, { kind: 'primary' });

      button(410, 92, 500, 356, '', doCut, { kind: 'hit' });
    }

    function scoreRow(label, value, y) {
      text(label, 400, y + 5, 15, 600, pal.ink);
      rr(ctx, 560, y - 6, 330, 14, 7);
      ctx.fillStyle = 'rgba(0,0,0,.10)';
      ctx.fill();
      rr(ctx, 560, y - 6, Math.max(4, 330 * value), 14, 7);
      ctx.fillStyle = value > 0.7 ? pal.accent2 : value > 0.4 ? '#e0a02c' : '#c25a48';
      ctx.fill();
      text(Math.round(value * 100) + '%', 902, y + 5, 15, 700, pal.muted);
    }

    function drawServe() {
      panel(366, 92, 578, 410, pal.card, 22);
      face(430, 158, 36, state.customer);
      text(state.customer.name, 486, 152, 24, 800, pal.ink);
      var sub = state.results.left ? 'Left without paying'
        : state.results.total >= 0.93 ? 'Perfect order!'
        : state.results.total >= 0.7 ? 'Nice work on that one.' : 'Thanks for the order!';
      text(sub, 486, 178, 14, 600, pal.muted);

      for (var i = 0; i < 5; i++) {
        star(772 + i * 32, 154, 14);
        ctx.fillStyle = i < state.results.stars ? '#f2b322' : 'rgba(0,0,0,.12)';
        ctx.fill();
      }

      scoreRow(labels.build, state.results.build, 250);
      scoreRow(labels.cook, state.results.cook, 296);
      if (cfg.hasCut) scoreRow(labels.cut, state.results.cut, 342);
      scoreRow(labels.speed, state.results.speed, cfg.hasCut ? 388 : 342);

      ctx.strokeStyle = pal.line;
      ctx.beginPath();
      ctx.moveTo(400, 424);
      ctx.lineTo(910, 424);
      ctx.stroke();
      text('TIP', 400, 452, 12, 700, pal.muted);
      text('$' + state.results.tip, 400, 484, 30, 800, pal.ink);
      if (state.results.bonus > 0) {
        text('+' + state.results.bonus + ' streak', 474, 478, 13, 700, pal.accent2);
      }
      text(state.results.left ? 'No tip this time.' : 'Rating ' + state.results.stars + ' / 5',
        910, 472, 15, 700, pal.muted, 'right');

      button(748, 522, 224, 56,
        state.qi >= state.qCount ? 'Finish day →' : 'Next customer →',
        nextAfterServe, { kind: 'primary' });
    }

    function drawTitle() {
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,.42)';
      circle(ctx, 762, 306, 236);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.05)';
      circle(ctx, 762, 306, 196);
      ctx.fill();

      if (cfg.demoHero) cfg.demoHero(ctx, 762, 306);
      else {
        cfg.drawBase(ctx, 762, 306, 128, { sauce: 1, cheese: 1 });
        var demo = cfg.demo || [];
        for (var i = 0; i < demo.length; i++) {
          cfg.drawItem(ctx, demo[i][0], 762 + demo[i][1], 306 + demo[i][2], demo[i][3] || 1);
        }
      }

      text('RESTAURANT SHIFT', 90, 128, 12, 800, pal.accent);
      var size = 60, tw = 0;
      ctx.font = F(size, 800);
      while ((tw = ctx.measureText(cfg.title.toUpperCase()).width) > 430 && size > 28) {
        size -= 2;
        ctx.font = F(size, 800);
      }
      var signW = Math.min(500, tw + 62);
      ctx.save();
      ctx.translate(90 + signW / 2, 190);
      ctx.rotate(-0.012);
      rr(ctx, -signW / 2, -48, signW, 96, 10);
      ctx.fillStyle = pal.bar;
      ctx.fill();
      rr(ctx, -signW / 2 + 7, -41, signW - 14, 82, 7);
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      circle(ctx, -signW / 2 + 12, -36, 3.5); ctx.fill();
      circle(ctx, signW / 2 - 12, -36, 3.5); ctx.fill();
      circle(ctx, -signW / 2 + 12, 36, 3.5); ctx.fill();
      circle(ctx, signW / 2 - 12, 36, 3.5); ctx.fill();
      ctx.restore();
      text(cfg.title.toUpperCase(), 90, 194, size, 800, pal.card);

      var lines = wrap(cfg.tagline, 430, 18, 500);
      for (var li = 0; li < lines.length; li++) {
        text(lines[li], 90, 270 + li * 25, 18, 500, pal.ink);
      }

      var cy = 270 + lines.length * 25 + 26;
      for (var c = 0; c < cfg.controls.length; c++) {
        circle(ctx, 98, cy - 5 + c * 28, 4);
        ctx.fillStyle = pal.accent;
        ctx.fill();
        text(cfg.controls[c], 114, cy + c * 28, 15, 500, pal.muted);
      }

      var startY = cy + cfg.controls.length * 28 + 16;
      button(90, startY, 262, 62,
        'Start day ' + saved.day, function () { startDay(saved.day); }, { kind: 'primary' });
      var linkY = startY + 88;
      text('How to play  \u203a', 90, linkY, 16, 700, pal.accent);
      button(82, linkY - 22, 180, 34, '', openHelp, { kind: 'hit' });
      text('Best tip $' + saved.best + '  ·  Cash $' + saved.cash, 90, H - 20, 14, 600, pal.muted);
      text('Space starts the day', 300, H - 20, 13, 500, 'rgba(0,0,0,.35)');
    }

    function drawDayEnd() {
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, W, H);
      panel(250, 108, 500, 420, pal.card, 24);
      text('DAY ' + state.day + ' COMPLETE', 500, 182, 30, 800, pal.ink, 'center', true);
      text('The rush is over. Count your tips.', 500, 212, 15, 500, pal.muted, 'center');

      text('Tips today', 340, 282, 16, 600, pal.muted);
      text('$' + state.tipToday, 660, 282, 26, 800, pal.ink, 'right');
      text('Cash in the till', 340, 328, 16, 600, pal.muted);
      text('$' + state.cash, 660, 328, 26, 800, pal.ink, 'right');
      text('Best single tip', 340, 374, 16, 600, pal.muted);
      text('$' + state.best, 660, 374, 26, 800, pal.accent2, 'right');

      button(382, 430, 236, 58, 'Start day ' + (state.day + 1), function () {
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
      if (state.mode === 'title') {
        drawTitle();
      } else if (state.mode === 'dayEnd') {
        drawDayEnd();
      } else {
        drawBackdrop();
        drawHeader();
        drawTicket();
        if (state.station === 'build') drawBuild();
        else if (state.station === 'cook') drawCook();
        else if (state.station === 'cut') drawCut();
        else drawServe();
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

    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      var rect = canvas.getBoundingClientRect();
      var x = (e.clientX - rect.left) * (W / rect.width);
      var y = (e.clientY - rect.top) * (H / rect.height);
      click(x, y);
    }, { passive: false });

    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        primary();
      }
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
  }

  window.PapaKitchen = { create: create };
})();

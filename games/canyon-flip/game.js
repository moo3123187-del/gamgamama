/* Canyon Flip — side-view stunt driving. Written for this site, no third-party code or art. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('c'), ctx = cv.getContext('2d');
  var hud = $('hud'), distEl = $('dist'), scoreEl = $('score'), bestEl = $('best'), fuelBar = $('fuelBar');
  var menuEl = $('menu'), overEl = $('over'), comboEl = $('combo');

  var W = 1100, H = 620, dpr = 1;
  function resize() {
    var r = cv.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(320, r.width); H = Math.max(220, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);

  var GRAV = 30, MAXV = 30;
  var car = { x: 0, y: 0, vx: 0, vy: 0, ang: 0, grounded: true, fuel: 100, wheel: 0, rot: 0, air: 0 };
  var mode = 'menu';
  var cam = { x: 0, y: 0 };
  var score = 0, best = 0, topX = 0, shake = 0, combo = 0, comboT = 0, particles = [], pickups = [], pops = [];
  var S = 30;                      /* pixels per metre */
  var input = { gas: false, brake: false, left: false, right: false };
  var muted = false;
  var rivalOn = true, rival = null;
  var rivalDistEl = $('rivalDist');
  var RIVAL_COLORS = {
    top: '#8ee9ff', mid: '#27b9e8', low: '#0c6f9c', cage: '#16243d', helmet: '#ffe08a',
    glass: 'rgba(210,246,255,.82)', outline: 'rgba(4,22,36,.55)', rim: '#dcebf3', rimDark: '#7d99aa',
    tyre: '#10131c', head: '#eaffff'
  };
  try {
    best = +(localStorage.getItem('canyonFlip.best') || 0);
    muted = localStorage.getItem('canyonFlip.mute') === '1';
    rivalOn = localStorage.getItem('canyonFlip.rival') !== '0';
  } catch (e) {}

  function terrain(x) {
    return Math.sin(x * 0.075) * 1.4 + Math.sin(x * 0.028 + 1.2) * 2.8 +
      Math.sin(x * 0.16 + 0.5) * 0.45 + Math.max(0, Math.sin(x * 0.017 + 2.4)) * 3.7;
  }
  function slopeAt(x) {
    var d = 0.6;
    return Math.atan2(terrain(x + d) - terrain(x - d), d * 2);
  }

  /* ---------------- audio ---------------- */
  var actx = null, engine = null, gain = null;
  function initSound() {
    if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { actx = new AC(); } catch (e) { return; }
    engine = actx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 60;
    var lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620;
    gain = actx.createGain(); gain.gain.value = 0;
    engine.connect(lp); lp.connect(gain); gain.connect(actx.destination); engine.start();
  }
  function engineSound(speed, on) {
    if (!actx || !gain) return;
    var t = actx.currentTime;
    gain.gain.setTargetAtTime((on && !muted) ? 0.012 + 0.03 * Math.min(1, speed / MAXV) : 0, t, 0.1);
    engine.frequency.setTargetAtTime(52 + speed * 4.2, t, 0.09);
  }
  function blip(f, dur, vol) {
    if (!actx || muted) return;
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'triangle'; o.frequency.value = f; g.gain.value = vol || 0.06;
    o.connect(g); g.connect(actx.destination);
    var t = actx.currentTime;
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /* ---------------- game flow ---------------- */
  function makeRival() {
    var r = { x: -2.6, y: 0, vx: 3, vy: 0, ang: 0, grounded: true, fuel: 100, wheel: 0, rot: 0, air: 0, topX: 0, done: false, why: '', pk: 0, dustT: 0 };
    r.y = terrain(r.x) + 1.1;
    r.ang = slopeAt(r.x);
    return r;
  }
  function reset() {
    car.x = 0; car.y = terrain(0) + 1.1; car.vx = 3; car.vy = 0;
    car.ang = slopeAt(0); car.grounded = true; car.fuel = 100; car.wheel = 0; car.rot = 0; car.air = 0;
    score = 0; combo = 0; comboT = 0; topX = 0; particles.length = 0; pops.length = 0;
    pickups = [];
    for (var i = 1; i <= 40; i++) pickups.push({ x: i * 105 + (i % 3) * 22, got: false });
    rival = makeRival();
    if (rivalDistEl) { rivalDistEl.textContent = rivalOn ? '0 m' : 'Off'; rivalDistEl.style.color = ''; }
    cam.x = car.x - (W * 0.3) / S;
    cam.y = car.y + (H * 0.2) / S;
    mode = 'play';
  }
  /* The rival rider uses the same dunes and physics, driven by a small bot. */
  function updateRival(dt) {
    if (!rival || rival.done) return;
    var r = rival;
    if (r.grounded) {
      var sl = slopeAt(r.x);
      r.ang += (sl - r.ang) * Math.min(1, dt * 9);
      r.rot = 0; r.air = 0;
      var gas = r.fuel > 0;
      if (r.vx > 13 && slopeAt(r.x + 1.1) < -0.4) gas = false;   /* coast into a drop so it lands clean */
      if (r.vx > 12 && slopeAt(r.x + 0.8) > 0.52) gas = false;    /* keep grip on a steep climb */
      /* The bot rides a pace line: it hangs a few metres behind, then pushes past. */
      var gap = car.x - r.x;
      var want = 7.5 + Math.sin(r.x * 0.018 + 1.3) * 3.2;
      var push = Math.max(-1, Math.min(1, (gap - want) / 6));
      if (gas) { r.vx += (12 + push * 6.5) * dt; r.fuel = Math.max(0, r.fuel - 3.2 * dt); }
      else if (r.fuel <= 0) r.vx += 2 * dt;
      r.vx -= Math.sin(sl) * 13 * dt;
      r.vx *= 1 - 0.55 * dt;
      r.vx = Math.max(-8, Math.min(MAXV * 0.96, r.vx));
      r.fuel = Math.max(0, r.fuel - 1.1 * dt);
      r.wheel += r.vx * dt * 2.2;
      r.dustT -= dt;
      if (r.vx > 6 && r.dustT <= 0) {
        r.dustT = 0.08;
        particles.push({ x: r.x - 1.4, y: r.y - 0.6, vx: -r.vx * 0.12 + (Math.random() - 0.5), vy: 1 + Math.random() * 2.5, life: 0.5 + Math.random() * 0.5, r: 0.22 + Math.random() * 0.3, col: '#cfe4ec' });
      }
    } else {
      r.vy -= GRAV * dt;
      var look = Math.atan2(terrain(r.x + r.vx * 0.24 + 1.4) - terrain(r.x + r.vx * 0.24 - 1.4), 2.8);
      var diff = Math.atan2(Math.sin(look - r.ang), Math.cos(look - r.ang));
      var spinIn = diff > 0.05 ? 1 : diff < -0.05 ? -1 : 0;
      if (spinIn) { var spin = spinIn * 4.8 * dt; r.ang += spin; r.rot += spin; }
      r.air += dt;
      r.wheel += r.vx * dt * 1.4;
    }
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    var gy = terrain(r.x) + 1.1;
    if (r.grounded) {
      var dropY = terrain(r.x + r.vx * dt * 0.5) + 1.1;
      if (r.y > dropY + 0.35 && r.vx > 6) { r.grounded = false; r.vy = Math.sin(r.ang) * r.vx * 0.85; }
      else { r.y = gy; r.vy = Math.sin(r.ang) * r.vx; }
    }
    if (!r.grounded && r.y <= gy) {
      r.y = gy;
      var sl2 = slopeAt(r.x);
      var d2 = Math.atan2(Math.sin(r.ang - sl2), Math.cos(r.ang - sl2));
      r.grounded = true; r.vy = 0; r.ang = sl2; r.air = 0; r.rot = 0;
      if (Math.abs(d2) > 1.45) {
        r.vx *= 0.2; r.done = true; r.why = 'crashed';
        if (Math.abs(r.x - car.x) < 22) { popup('Rival crashed!', '#9be7ff'); blip(220, 0.2, 0.05); }
        r.topX = Math.max(r.topX, r.x);
        return;
      }
    }
    /* the rival picks up the same fuel cans on its own run */
    while (r.pk < pickups.length && pickups[r.pk].x < r.x + 1.2) {
      r.fuel = Math.min(100, r.fuel + 26);
      r.pk++;
    }
    if (r.fuel <= 0 && Math.abs(r.vx) < 1.2) {
      r.done = true; r.why = 'fuel';
      if (Math.abs(r.x - car.x) < 26) popup('Rival out of fuel!', '#9be7ff');
    }
    r.topX = Math.max(r.topX, r.x);
  }
  function start() {
    initSound(); menuEl.classList.add('hide'); overEl.classList.add('hide');
    hud.classList.add('on'); reset();
    blip(520, 0.12, 0.05);
  }
  function gameOver(reason) {
    mode = 'over';
    engineSound(0, false);
    var newBest = Math.round(topX) > best;
    if (newBest) {
      best = Math.round(topX);
      try { localStorage.setItem('canyonFlip.best', best); } catch (e) {}
    }
    $('ovKicker').textContent = reason || 'Run over';
    var title;
    if (rivalOn && rival) {
      var beat = topX >= rival.topX;
      title = beat ? (newBest ? 'New best ride!' : 'Rival beaten!') : 'Rival wins';
      $('rRival').textContent = Math.round(rival.topX) + ' m' + (rival.done ? (rival.why === 'crashed' ? ' · crashed' : ' · out') : '');
    } else {
      title = newBest && topX > 30 ? 'New best ride!' : 'Nice ride';
      $('rRival').textContent = 'Off';
    }
    $('ovTitle').textContent = title;
    $('rDist').textContent = Math.round(topX) + ' m';
    $('rScore').textContent = Math.round(score).toLocaleString();
    $('rBest').textContent = best + ' m';
    overEl.classList.remove('hide');
  }

  function popup(text, colour) {
    pops.push({ text: text, col: colour || '#ffd166', life: 1.4, y: 0 });
  }

  /* ---------------- physics ---------------- */
  function update(dt) {
    if (mode !== 'play') { engineSound(0, false); return; }
    var gas = input.gas || (car.grounded && input.right);
    var brake = input.brake || (car.grounded && input.left);
    var spinIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    if (car.grounded) {
      var sl = slopeAt(car.x);
      car.ang += (sl - car.ang) * Math.min(1, dt * 9);
      car.rot = 0; car.air = 0;
      if (gas && car.fuel > 0) {
        car.vx += 12 * dt;
        car.fuel = Math.max(0, car.fuel - 3.2 * dt);
      } else if (gas) {
        car.vx += 2 * dt;
      }
      if (brake) car.vx -= 20 * dt;
      car.vx -= Math.sin(sl) * 13 * dt;
      car.vx *= 1 - 0.55 * dt;
      car.vx = Math.max(-8, Math.min(MAXV, car.vx));
      car.fuel = Math.max(0, car.fuel - 1.1 * dt);
      car.wheel += car.vx * dt * 2.2;
      if (car.vx > 6) {
        for (var p = 0; p < 2; p++) {
          particles.push({
            x: car.x - 1.4 + Math.random() * 0.6, y: car.y - 0.6, vx: -car.vx * 0.12 + (Math.random() - 0.5),
            vy: 1 + Math.random() * 3, life: 0.5 + Math.random() * 0.6, r: 0.25 + Math.random() * 0.4, col: '#d9ae7e'
          });
        }
      }
    } else {
      car.vy -= GRAV * dt;
      if (spinIn) {
        var spin = spinIn * 4.6 * dt;
        car.ang += spin; car.rot += spin;
      }
      car.air += dt;
      car.wheel += car.vx * dt * 1.4;
    }

    car.x += car.vx * dt;
    car.y += car.vy * dt;

    var gy = terrain(car.x) + 1.1;
    if (car.grounded) {
      /* follow the ground; leave it when it falls away faster than gravity */
      var dropY = terrain(car.x + car.vx * dt * 0.5) + 1.1;
      if (car.y > dropY + 0.35 && car.vx > 6) {
        car.grounded = false;
        car.vy = Math.sin(car.ang) * car.vx * 0.85;
      } else {
        car.y = gy;
        car.vy = Math.sin(car.ang) * car.vx;
      }
    }
    if (!car.grounded && car.y <= gy) {
      car.y = gy;
      var sl2 = slopeAt(car.x);
      var diff = Math.atan2(Math.sin(car.ang - sl2), Math.cos(car.ang - sl2));
      var flips = Math.floor(Math.abs(car.rot) / (Math.PI * 2));
      if (Math.abs(diff) > 1.45) {
        /* landed on the roof */
        shake = 1.2;
        car.vx *= 0.25;
        car.vy = 0;
        car.ang = sl2;
        car.grounded = true;
        combo = 0;
        gameOver('Crashed');
        return;
      }
      car.grounded = true;
      car.vy = 0;
      car.ang = sl2;
      if (flips > 0) {
        var pts = 400 * flips * flips;
        score += pts;
        combo++;
        comboT = 2.4;
        popup((flips > 1 ? flips + 'x FLIP! +' : 'FLIP! +') + pts, '#ffd166');
        blip(660 + flips * 120, 0.16, 0.06);
      } else if (car.air > 0.45) {
        score += 40;
        popup('AIR +40', '#9be7ff');
      }
      car.air = 0; car.rot = 0;
    }

    /* pickups */
    for (var i = 0; i < pickups.length; i++) {
      var pk = pickups[i];
      if (!pk.got && Math.abs(pk.x - car.x) < 2.2 && Math.abs((terrain(pk.x) + 1.2) - car.y) < 2.4) {
        pk.got = true;
        car.fuel = Math.min(100, car.fuel + 32);
        score += 60;
        popup('FUEL +32', '#7dffb0');
        blip(880, 0.1, 0.05);
      }
    }

    topX = Math.max(topX, car.x);
    if (rivalOn) {
      updateRival(dt);
      if (rivalDistEl && rival) {
        if (rival.done) {
          rivalDistEl.textContent = Math.round(rival.topX) + ' m · out';
          rivalDistEl.style.color = '#7dffb0';
        } else {
          rivalDistEl.textContent = Math.round(rival.topX) + ' m';
          rivalDistEl.style.color = rival.topX > topX ? '#9be7ff' : '#7dffb0';
        }
      }
    } else if (rivalDistEl) rivalDistEl.textContent = 'Off';
    if (car.fuel <= 0 && Math.abs(car.vx) < 1.2) { gameOver('Out of fuel'); return; }

    fuelBar.style.width = Math.max(0, car.fuel) + '%';
    fuelBar.style.background = car.fuel < 22 ? 'linear-gradient(90deg,#ff5a5a,#ff8f5a)' : 'linear-gradient(90deg,#fbbf24,#f97316)';
    distEl.textContent = Math.round(topX) + ' m';
    scoreEl.textContent = Math.round(score + topX).toLocaleString();
    bestEl.textContent = best + ' m';
    engineSound(Math.abs(car.vx), true);
    shake = Math.max(0, shake - dt * 2.4);
  }

  /* ---------------- drawing ---------------- */
  function drawSky() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a1338');
    g.addColorStop(0.42, '#7c2d4a');
    g.addColorStop(0.7, '#e2683f');
    g.addColorStop(1, '#ffc07a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var sx = W * 0.7, sy = H * 0.33, r = Math.min(W, H) * 0.16;
    var sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, r * 2.6);
    sg.addColorStop(0, 'rgba(255,246,214,.95)');
    sg.addColorStop(0.25, 'rgba(255,196,120,.5)');
    sg.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
  }

  function horizonY() { return H * 0.44 - (cam.y) * S * 0.05; }
  function screenY(worldY) { return horizonY() - (worldY - cam.y) * S; }

  function drawMesas() {
    var hz = horizonY();
    var layers = [
      { f: 0.18, col: 'rgba(74,36,62,.55)', base: 0, amp: 40, step: 120, seed: 0.7 },
      { f: 0.34, col: 'rgba(56,26,48,.7)', base: 0, amp: 58, step: 92, seed: 1.9 },
      { f: 0.55, col: 'rgba(38,18,36,.85)', base: 0, amp: 70, step: 74, seed: 3.1 }
    ];
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i], off = (cam.x * S * L.f) % (L.step * 3);
      ctx.fillStyle = L.col;
      ctx.beginPath();
      ctx.moveTo(-L.step * 3 - off, hz + 2);
      for (var x = -L.step * 3 - off; x <= W + L.step * 3; x += L.step) {
        var hh = L.amp * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(x * 0.0037 * (i + 1) + L.seed)));
        ctx.lineTo(x + L.step * 0.5, hz - hh);
        ctx.lineTo(x + L.step, hz);
        ctx.lineTo(x + L.step, hz + 2);
      }
      ctx.closePath(); ctx.fill();
    }
  }

  function drawGround() {
    var hz = horizonY();
    var x0 = cam.x - 6, x1 = cam.x + W / S + 6;
    ctx.beginPath();
    ctx.moveTo(-20, H + 20);
    var firstY = screenY(terrain(x0));
    ctx.lineTo(-20, firstY);
    for (var x = x0; x <= x1; x += 0.7) {
      ctx.lineTo((x - cam.x) * S, screenY(terrain(x)));
    }
    ctx.lineTo(W + 20, screenY(terrain(x1)));
    ctx.lineTo(W + 20, H + 20);
    ctx.closePath();
    var g = ctx.createLinearGradient(0, hz, 0, H);
    g.addColorStop(0, '#c9743f');
    g.addColorStop(0.25, '#a2532f');
    g.addColorStop(0.7, '#6b2f24');
    g.addColorStop(1, '#3c1a1c');
    ctx.fillStyle = g; ctx.fill();

    /* crust highlight */
    ctx.beginPath();
    for (var x2 = x0; x2 <= x1; x2 += 0.7) {
      var px = (x2 - cam.x) * S, py = screenY(terrain(x2));
      if (x2 === x0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(255,205,150,.55)';
    ctx.lineWidth = 2.5; ctx.stroke();

    /* darker strata, drawn inside the hill */
    ctx.strokeStyle = 'rgba(60,22,26,.22)';
    ctx.lineWidth = 1.4;
    for (var k = 1; k <= 3; k++) {
      ctx.beginPath();
      for (var x3 = x0; x3 <= x1; x3 += 1.2) {
        var yy = screenY(terrain(x3) - k * 2.1);
        if (x3 === x0) ctx.moveTo((x3 - cam.x) * S, yy); else ctx.lineTo((x3 - cam.x) * S, yy);
      }
      ctx.stroke();
    }
  }

  function drawMarkers() {
    var from = Math.floor((cam.x - 6) / 100), to = Math.ceil((cam.x + W / S + 6) / 100);
    for (var k = from; k <= to; k++) {
      if (k <= 0) continue;
      var mx = k * 100;
      var px = (mx - cam.x) * S, py = screenY(terrain(mx) + 1.1);
      if (px < -80 || px > W + 80) continue;
      ctx.strokeStyle = 'rgba(60,24,20,.8)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 46); ctx.stroke();
      ctx.fillStyle = '#ffd7a8';
      ctx.fillRect(px - 2, py - 62, 44, 20);
      ctx.fillStyle = '#5b2a1c';
      ctx.font = '700 12px ui-sans-serif,system-ui,sans-serif';
      ctx.fillText(k * 100 + ' m', px + 3, py - 48);
    }
  }

  function drawPickups() {
    for (var i = 0; i < pickups.length; i++) {
      var p = pickups[i];
      if (p.got || p.x < cam.x - 4 || p.x > cam.x + W / S + 4) continue;
      var px = (p.x - cam.x) * S, py = screenY(terrain(p.x) + 1.1);
      ctx.save(); ctx.translate(px, py);
      ctx.fillStyle = '#e63946';
      ctx.fillRect(-9, -22, 18, 22);
      ctx.fillStyle = '#ffe6b0';
      ctx.fillRect(-9, -16, 18, 4);
      ctx.fillStyle = '#7a1420';
      ctx.fillRect(-2, -28, 4, 6);
      ctx.restore();
    }
  }

  var PLAYER_COLORS = {
    top: '#ff6b57', mid: '#ef3b52', low: '#a31734', cage: '#2a2233', helmet: '#ffd166', glass: 'rgba(160,225,255,.75)',
    outline: 'rgba(30,6,16,.55)', rim: '#c9c2d6', rimDark: '#8b8499', tyre: '#15121b', head: '#fff3c4'
  };
  function drawRig(rig, c, shakeAmt, tag) {
    var px = (rig.x - cam.x) * S, py = screenY(rig.y);
    var shx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 6 : 0;
    var shy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 5 : 0;
    if (tag) {
      ctx.save();
      ctx.font = '800 11px ui-sans-serif,system-ui,sans-serif';
      ctx.textAlign = 'center';
      var tw = ctx.measureText(tag).width + 14;
      ctx.fillStyle = 'rgba(8,18,28,.72)';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px - tw / 2, py - 2.15 * S, tw, 18, 6) : ctx.rect(px - tw / 2, py - 2.15 * S, tw, 18);
      ctx.fill();
      ctx.fillStyle = c.top;
      ctx.fillText(tag, px, py - 2.15 * S + 13);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(px + shx, py + shy);
    ctx.rotate(-rig.ang);
    var u = S; /* 1 metre */

    /* wheels */
    function wheel(wx) {
      ctx.save(); ctx.translate(wx * u, 0.55 * u); ctx.rotate(-rig.wheel);
      ctx.fillStyle = c.tyre;
      ctx.beginPath(); ctx.arc(0, 0, 0.56 * u, 0, 6.283); ctx.fill();
      ctx.fillStyle = c.rim;
      ctx.beginPath(); ctx.arc(0, 0, 0.22 * u, 0, 6.283); ctx.fill();
      ctx.strokeStyle = c.rimDark; ctx.lineWidth = 2;
      for (var s = 0; s < 4; s++) {
        var a = s * Math.PI / 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 0.48 * u, Math.sin(a) * 0.48 * u); ctx.stroke();
      }
      ctx.restore();
    }
    wheel(-1.25); wheel(1.3);

    /* chassis */
    ctx.beginPath();
    ctx.moveTo(-1.9 * u, 0.1 * u);
    ctx.lineTo(-1.7 * u, -0.55 * u);
    ctx.lineTo(-0.55 * u, -0.72 * u);
    ctx.lineTo(0.25 * u, -1.12 * u);
    ctx.lineTo(1.0 * u, -1.12 * u);
    ctx.lineTo(1.55 * u, -0.6 * u);
    ctx.lineTo(1.85 * u, -0.45 * u);
    ctx.lineTo(1.95 * u, 0.1 * u);
    ctx.lineTo(1.4 * u, 0.42 * u);
    ctx.lineTo(-1.4 * u, 0.42 * u);
    ctx.closePath();
    var bg = ctx.createLinearGradient(0, -1.2 * u, 0, 0.4 * u);
    bg.addColorStop(0, c.top);
    bg.addColorStop(0.55, c.mid);
    bg.addColorStop(1, c.low);
    ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = c.outline; ctx.lineWidth = 2; ctx.stroke();

    /* roll cage */
    ctx.strokeStyle = c.cage; ctx.lineWidth = 0.13 * u;
    ctx.beginPath();
    ctx.moveTo(-0.2 * u, -0.7 * u); ctx.lineTo(0.4 * u, -1.5 * u);
    ctx.lineTo(0.95 * u, -1.45 * u); ctx.lineTo(1.25 * u, -0.8 * u);
    ctx.stroke();
    /* helmet */
    ctx.fillStyle = c.helmet;
    ctx.beginPath(); ctx.arc(0.6 * u, -1.3 * u, 0.22 * u, 0, 6.283); ctx.fill();
    /* window */
    ctx.fillStyle = c.glass;
    ctx.beginPath();
    ctx.moveTo(0.35 * u, -0.78 * u); ctx.lineTo(0.75 * u, -1.16 * u); ctx.lineTo(1.1 * u, -1.14 * u); ctx.lineTo(1.2 * u, -0.78 * u);
    ctx.closePath(); ctx.fill();
    /* side stripe */
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.07 * u;
    ctx.beginPath(); ctx.moveTo(-1.5 * u, -0.2 * u); ctx.lineTo(1.25 * u, -0.38 * u); ctx.stroke();
    /* headlight + tail light */
    ctx.fillStyle = c.head; ctx.beginPath(); ctx.arc(1.86 * u, -0.3 * u, 0.13 * u, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#ff5a5a'; ctx.fillRect(-1.9 * u, -0.5 * u, 0.16 * u, 0.28 * u);
    ctx.restore();
  }
  function drawCar() {
    drawRig(car, PLAYER_COLORS, shake, '');
  }
  function drawRival() {
    if (!rivalOn || !rival) return;
    drawRig(rival, RIVAL_COLORS, 0, rival.done ? 'RIVAL · OUT' : 'RIVAL');
  }

  function drawParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 5 * dt;
      var px = (p.x - cam.x) * S, py = screenY(p.y);
      ctx.globalAlpha = Math.max(0, Math.min(0.5, p.life));
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1, p.r * S * 0.6), 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPops(dt) {
    for (var i = pops.length - 1; i >= 0; i--) {
      var p = pops[i];
      p.life -= dt; p.y += dt * 34;
      if (p.life <= 0) { pops.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.font = '800 20px ui-sans-serif,system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillText(p.text, W / 2 + 1, H * 0.32 + p.y + 1);
      ctx.fillStyle = p.col;
      ctx.fillText(p.text, W / 2, H * 0.32 + p.y);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';
  }

  /* ---------------- loop ---------------- */
  var last = 0, menuT = 0;
  function frame(now) {
    var dt = last ? Math.min(0.04, (now - last) / 1000) : 0.016;
    last = now;

    if (mode === 'play') {
      update(dt);
      var tx = car.x - (W * 0.3) / S;
      var ty = car.y + (H * 0.2) / S;
      var k = 1 - Math.exp(-dt * 6);
      cam.x += (tx - cam.x) * k;
      cam.y += (ty - cam.y) * k;
    } else if (mode === 'menu') {
      menuT += dt * 0.25;
      cam.x = menuT * 22;
      cam.y = terrain(cam.x) + (H * 0.2) / S;
      car.x = cam.x + (W * 0.3) / S;
      car.y = terrain(car.x) + 1.1;
      car.ang = slopeAt(car.x);
      car.wheel += dt * 3;
    }

    drawSky();
    drawMesas();
    drawGround();
    drawMarkers();
    drawPickups();
    if (mode !== 'menu') { drawRival(); drawCar(); }
    drawParticles(dt);
    drawPops(dt);

    /* speed streaks */
    if (mode === 'play' && Math.abs(car.vx) > 14) {
      var t = Math.min(1, (Math.abs(car.vx) - 14) / 14);
      ctx.strokeStyle = 'rgba(255,235,200,' + (0.22 * t) + ')';
      ctx.lineWidth = 2;
      for (var i = 0; i < 14; i++) {
        var yy = (i * 97 + (now * 0.35) % 97) % H;
        var len = 30 + 70 * t;
        ctx.beginPath(); ctx.moveTo(W - 20, yy); ctx.lineTo(W - 20 - len, yy); ctx.stroke();
      }
    }

    if (comboT > 0) { comboT -= dt; if (comboT <= 0) comboEl.classList.remove('on'); }
    requestAnimationFrame(frame);
  }

  /* ---------------- controls ---------------- */
  function key(e, down) {
    var k = e.key.toLowerCase();
    if (k === 'arrowright' || k === 'd') input.right = down;
    else if (k === 'arrowleft' || k === 'a') input.left = down;
    else if (k === ' ' || k === 'arrowup' || k === 'w') { input.gas = down; e.preventDefault(); }
    else if (k === 'arrowdown' || k === 's') { input.brake = down; e.preventDefault(); }
    else if (k === 'r' && down) { if (mode === 'play' || mode === 'over') { overEl.classList.add('hide'); hud.classList.add('on'); reset(); } }
    else return;
    if (k.indexOf('arrow') === 0) e.preventDefault();
  }
  window.addEventListener('keydown', function (e) { if (mode === 'play') key(e, true); else if (e.key.toLowerCase() === 'r') key(e, true); });
  window.addEventListener('keyup', function (e) { key(e, false); });

  function hold(id, prop) {
    var el = $(id);
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); input[prop] = true; initSound(); });
    el.addEventListener('pointerup', function (e) { e.preventDefault(); input[prop] = false; });
    el.addEventListener('pointerleave', function () { input[prop] = false; });
    el.addEventListener('pointercancel', function () { input[prop] = false; });
  }
  hold('bl', 'left'); hold('br', 'right'); hold('bg', 'gas');

  $('startBtn').onclick = start;
  $('againBtn').onclick = start;
  $('menuBtn').onclick = function () {
    overEl.classList.add('hide'); menuEl.classList.remove('hide'); hud.classList.remove('on');
    mode = 'menu';
  };
  var muteBtn = $('mute');
  function syncMute() { muteBtn.textContent = muted ? '🔇' : '♪'; }
  muteBtn.onclick = function () {
    muted = !muted; syncMute();
    try { localStorage.setItem('canyonFlip.mute', muted ? '1' : '0'); } catch (e) {}
    initSound();
  };
  syncMute();

  /* ---------------- rival toggle ---------------- */
  var rivalBtns = $('rivalBtns');
  function renderRivalBtns() {
    if (!rivalBtns) return;
    var btns = rivalBtns.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('sel', (btns[i].getAttribute('data-on') === '1') === rivalOn);
  }
  if (rivalBtns) {
    rivalBtns.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-on]') : null;
      if (!b) return;
      rivalOn = b.getAttribute('data-on') === '1';
      try { localStorage.setItem('canyonFlip.rival', rivalOn ? '1' : '0'); } catch (err) {}
      if (mode === 'menu' && rivalDistEl) rivalDistEl.textContent = rivalOn ? '0 m' : 'Off';
      renderRivalBtns();
    });
  }

  resize();
  bestEl.textContent = best + ' m';
  renderRivalBtns();
  window.__canyonFlip = {
    car: car,
    get rival() { return rival; },
    get rivalOn() { return rivalOn; },
    setRival: function (on) { rivalOn = !!on; try { localStorage.setItem('canyonFlip.rival', rivalOn ? '1' : '0'); } catch (err) {} renderRivalBtns(); },
    get mode() { return mode; },
    get score() { return score; },
    start: start,
    input: input
  };
  requestAnimationFrame(frame);
})();

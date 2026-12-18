/* Canyon Flip — side-view stunt driving. Written for this site, no third-party code or art. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('c'), ctx = cv.getContext('2d');
  var hud = $('hud'), distEl = $('dist'), scoreEl = $('score'), bestEl = $('best'), fuelBar = $('fuelBar');
  var menuEl = $('menu'), overEl = $('over'), comboEl = $('combo'), pauseEl = $('pause'), goEl = $('goBanner');

  var W = 1100, H = 620, dpr = 1;
  function resize() {
    var r = cv.parentElement.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(320, r.width); H = Math.max(220, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);

  var GRAV = 30, MAXV = 31;
  var car = {
    x: 0, y: 0, vx: 0, vy: 0, ang: 0, grounded: true, fuel: 100, wheel: 0, rot: 0, air: 0,
    susp: 0, suspV: 0, boost: 0, num: '7'
  };
  var mode = 'menu';
  var prevMode = 'play';
  var cam = { x: 0, y: 0 };
  var score = 0, best = 0, topX = 0, shake = 0, combo = 0, comboT = 0, particles = [], pickups = [], pops = [];
  var S = 30;                      /* pixels per metre */
  var input = { gas: false, brake: false, left: false, right: false };
  var muted = false;
  var rivalOn = true, rival = null;
  var rivalDistEl = $('rivalDist');
  var goT = 0, lowFuelWarned = false, flash = 0, flashCol = '255,255,255';
  var RIVAL_COLORS = {
    top: '#8ee9ff', mid: '#27b9e8', low: '#0c6f9c', cage: '#16243d', helmet: '#ffe08a',
    glass: 'rgba(210,246,255,.82)', outline: 'rgba(4,22,36,.55)', rim: '#dcebf3', rimDark: '#7d99aa',
    tyre: '#10131c', head: '#eaffff', num: '3'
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
  var actx = null, engine = null, gain = null, eng2 = null, gain2 = null, musicGain = null, musicNext = 0, musicStep = 0;
  function initSound() {
    if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { actx = new AC(); } catch (e) { return; }
    engine = actx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 60;
    var lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 640;
    gain = actx.createGain(); gain.gain.value = 0;
    engine.connect(lp); lp.connect(gain); gain.connect(actx.destination); engine.start();
    eng2 = actx.createOscillator(); eng2.type = 'square'; eng2.frequency.value = 30;
    var lp2 = actx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 260;
    gain2 = actx.createGain(); gain2.gain.value = 0;
    eng2.connect(lp2); lp2.connect(gain2); gain2.connect(actx.destination); eng2.start();
    try { musicGain = actx.createGain(); musicGain.gain.value = 0; musicGain.connect(actx.destination); } catch (e) {}
  }
  function engineSound(speed, on, boost) {
    if (!actx || !gain) return;
    var t = actx.currentTime;
    var lvl = (on && !muted) ? 0.012 + 0.03 * Math.min(1, speed / MAXV) : 0;
    gain.gain.setTargetAtTime(lvl, t, 0.09);
    engine.frequency.setTargetAtTime(50 + speed * 4.4 + (boost ? 22 : 0), t, 0.07);
    if (gain2) {
      gain2.gain.setTargetAtTime(lvl * 0.6, t, 0.1);
      eng2.frequency.setTargetAtTime(25 + speed * 2.2 + (boost ? 11 : 0), t, 0.08);
    }
  }
  function blip(f, dur, vol, type, when, dest) {
    if (!actx || muted) return;
    try {
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'triangle'; o.frequency.value = f;
      var t = when || actx.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.06, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(dest || actx.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  }
  var BASS = [0, 0, 7, 0, 5, 5, 12, 5, 3, 3, 10, 3, 7, 7, 12, 10];
  var ARP = [12, 15, 19, 15, 17, 19, 24, 19, 15, 19, 22, 19, 17, 15, 12, 15];
  function updateMusic() {
    if (!actx || !musicGain) return;
    var want = mode === 'play' && !muted;
    musicGain.gain.setTargetAtTime(want ? 0.5 : 0, actx.currentTime, 0.15);
    if (!want) { musicNext = 0; return; }
    var now = actx.currentTime;
    if (!musicNext || musicNext < now - 0.3) { musicNext = now + 0.04; musicStep = 0; }
    while (musicNext < now + 0.15) {
      var st = musicStep % 16, bar = Math.floor(musicStep / 16) % 4;
      var root = [49, 55, 43.65, 49][bar];
      var boost = car.boost > 0 ? 1.4 : 1;
      blip(root * Math.pow(2, BASS[st] / 12), 0.17, 0.07 * boost, 'triangle', musicNext, musicGain);
      if (st % 2 === 0) blip(196 * Math.pow(2, ARP[st] / 12), 0.1, 0.02 * boost, 'square', musicNext, musicGain);
      musicNext += 0.14;
      musicStep++;
    }
  }

  /* ---------------- game flow ---------------- */
  function makeRival() {
    var r = {
      x: -5.6, y: 0, vx: 3, vy: 0, ang: 0, grounded: true, fuel: 100, wheel: 0, rot: 0, air: 0,
      topX: 0, done: false, why: '', pk: 0, dustT: 0, susp: 0, suspV: 0, boost: 0, num: RIVAL_COLORS.num
    };
    r.y = terrain(r.x) + 1.1;
    r.ang = slopeAt(r.x);
    return r;
  }
  function seedPickups() {
    pickups = [];
    for (var i = 1; i <= 46; i++) {
      var n = i % 6 === 5;
      pickups.push({ x: i * 96 + (i % 3) * 22, got: false, type: n ? 'nitro' : 'fuel' });
    }
  }
  function reset() {
    car.x = 0; car.y = terrain(0) + 1.1; car.vx = 3; car.vy = 0;
    car.ang = slopeAt(0); car.grounded = true; car.fuel = 100; car.wheel = 0; car.rot = 0; car.air = 0;
    car.susp = 0; car.suspV = 0; car.boost = 0; car.num = '7';
    score = 0; combo = 0; comboT = 0; topX = 0; particles.length = 0; pops.length = 0;
    seedPickups();
    rival = makeRival();
    lowFuelWarned = false; flash = 0; goT = 1.25;
    if (rivalDistEl) { rivalDistEl.textContent = rivalOn ? '0 m' : 'Off'; rivalDistEl.style.color = ''; }
    var tx = car.x - (W * 0.3) / S;
    cam.x = tx - 4.6; cam.y = car.y + (H * 0.2) / S + 0.6;
    fuelBar.style.width = '100%';
    distEl.textContent = '0 m';
    scoreEl.textContent = '0';
    bestEl.textContent = best + ' m';
    comboEl.classList.remove('on');
    mode = 'play';
  }
  /* The rival rider uses the same dunes and physics, driven by a small bot. */
  function updateRival(dt) {
    if (!rival || rival.done) return;
    var r = rival;
    /* suspension spring (also settles when done) */
    r.suspV += (-r.susp * 95 - r.suspV * 13) * dt;
    r.susp += r.suspV * dt;
    if (r.grounded) {
      var sl = slopeAt(r.x);
      r.ang += (sl - r.ang) * Math.min(1, dt * 9);
      r.rot = 0; r.air = 0;
      var gas = r.fuel > 0;
      if (r.vx > 13 && slopeAt(r.x + 1.1) < -0.4) gas = false;   /* coast into a drop so it lands clean */
      if (r.vx > 12 && slopeAt(r.x + 0.8) > 0.52) gas = false;    /* keep grip on a steep climb */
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
        particles.push({ x: r.x - 1.4, y: r.y - 0.6, vx: -r.vx * 0.12 + (Math.random() - 0.5), vy: 1 + Math.random() * 2.5, life: 0.5 + Math.random() * 0.5, max: 0.8, r: 0.22 + Math.random() * 0.3, col: '#cfe4ec', grav: -1.6 });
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
      r.suspV = Math.min(4, Math.abs(d2) * 2 + 1.6);
      if (Math.abs(d2) > 1.45) {
        r.vx *= 0.2; r.done = true; r.why = 'crashed';
        if (Math.abs(r.x - car.x) < 22) { popup('Rival crashed!', '#9be7ff'); burst(r.x, r.y, 16, '#cfe4ec', 'smoke'); blip(220, 0.2, 0.05); }
        r.topX = Math.max(r.topX, r.x);
        return;
      }
    }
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
  function showGo() {
    if (!goEl) return;
    goEl.textContent = 'GO!';
    goEl.classList.remove('on'); void goEl.offsetWidth; goEl.classList.add('on');
  }
  function start() {
    initSound();
    menuEl.classList.add('hide'); overEl.classList.add('hide'); pauseEl.classList.add('hide');
    var wr = $('wrap'); if (wr) wr.classList.remove('in-menu');
    hud.classList.add('on');
    reset();
    showGo();
    blip(520, 0.14, 0.06, 'triangle');
    blip(780, 0.22, 0.05, 'triangle');
  }
  function goMenu() {
    overEl.classList.add('hide'); pauseEl.classList.add('hide'); menuEl.classList.remove('hide');
    var wr = $('wrap'); if (wr) wr.classList.add('in-menu');
    hud.classList.remove('on'); comboEl.classList.remove('on');
    mode = 'menu';
    engineSound(0, false);
    resetMenu();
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
    pops.push({ text: text, col: colour || '#ffd166', life: 1.5, age: 0, x: car.x, y: car.y + 2.2 });
    if (pops.length > 4) pops.shift();
  }
  function burst(x, y, n, col, kind) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = (kind === 'smoke' ? 2 : 4) + Math.random() * (kind === 'smoke' ? 3 : 6);
      particles.push({
        x: x + (Math.random() - 0.5), y: y + (Math.random() - 0.5) * 0.6,
        vx: Math.cos(a) * sp, vy: Math.abs(Math.sin(a)) * sp + (kind === 'smoke' ? 1.5 : 2.5),
        life: kind === 'smoke' ? 0.6 + Math.random() * 0.5 : 0.35 + Math.random() * 0.4,
        max: 0.9, r: kind === 'smoke' ? 0.3 + Math.random() * 0.35 : 0.08 + Math.random() * 0.1,
        col: col || '#ffd166', grav: kind === 'smoke' ? -1.2 : -14, kind: kind || 'spark'
      });
    }
    if (particles.length > 220) particles.splice(0, particles.length - 220);
  }

  /* ---------------- physics ---------------- */
  function update(dt) {
    if (mode !== 'play') { engineSound(0, false); return; }
    if (goT > 0) goT -= dt;
    if (flash > 0) flash -= dt * 2.4;
    var gas = input.gas || (car.grounded && input.right);
    var brake = input.brake || (car.grounded && input.left);
    var spinIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    /* suspension spring */
    car.suspV += (-car.susp * 95 - car.suspV * 13) * dt;
    car.susp += car.suspV * dt;
    if (car.boost > 0) car.boost = Math.max(0, car.boost - dt);

    if (car.grounded) {
      var sl = slopeAt(car.x);
      car.ang += (sl - car.ang) * Math.min(1, dt * 9);
      car.rot = 0; car.air = 0;
      if (gas && car.fuel > 0) {
        car.vx += (12 + (car.boost > 0 ? 12 : 0)) * dt;
        car.fuel = Math.max(0, car.fuel - 3.0 * dt);
      } else if (gas) {
        car.vx += 2 * dt;
      }
      if (car.boost > 0) car.vx += 9 * dt;
      if (brake) car.vx -= 20 * dt;
      car.vx -= Math.sin(sl) * 13 * dt;
      car.vx *= 1 - 0.55 * dt;
      car.vx = Math.max(-8, Math.min(MAXV + (car.boost > 0 ? 7 : 0), car.vx));
      car.fuel = Math.max(0, car.fuel - 0.95 * dt);
      car.wheel += car.vx * dt * 2.2;
      if (car.vx > 6) {
        for (var p = 0; p < 2; p++) {
          particles.push({
            x: car.x - 1.4 + Math.random() * 0.6, y: car.y - 0.6, vx: -car.vx * 0.12 + (Math.random() - 0.5),
            vy: 1 + Math.random() * 3, life: 0.5 + Math.random() * 0.6, max: 1.0, r: 0.25 + Math.random() * 0.4, col: '#d9ae7e', grav: -1.4
          });
        }
      }
    } else {
      car.vy -= GRAV * dt;
      if (spinIn) {
        var spin = spinIn * 5.0 * dt;
        car.ang += spin; car.rot += spin;
      }
      car.air += dt;
      car.wheel += car.vx * dt * 1.4;
    }

    car.x += car.vx * dt;
    car.y += car.vy * dt;

    var gy = terrain(car.x) + 1.1;
    if (car.grounded) {
      var dropY = terrain(car.x + car.vx * dt * 0.5) + 1.1;
      if (car.y > dropY + 0.35 && car.vx > 6) {
        car.grounded = false;
        car.vy = Math.sin(car.ang) * car.vx * 0.85;
        car.suspV += 1.2;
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
      var impact = Math.abs(car.vy);
      if (Math.abs(diff) > 1.45) {
        /* landed on the roof */
        shake = 1.3; flash = 1; flashCol = '255,90,60';
        car.vx *= 0.25; car.vy = 0; car.ang = sl2; car.grounded = true;
        burst(car.x, car.y + 0.5, 26, '#ffb066', 'smoke');
        burst(car.x, car.y + 0.7, 16, '#ffe6b0', 'spark');
        combo = 0; comboEl.classList.remove('on');
        blip(160, 0.35, 0.08, 'sawtooth');
        gameOver('Crashed');
        return;
      }
      car.grounded = true;
      car.vy = 0;
      car.ang = sl2;
      car.suspV = Math.min(6, impact * 0.42 + 1.4);
      if (flips > 0) {
        var mult = Math.min(5, combo + 1);
        var pts = 400 * flips * flips * mult;
        score += pts;
        combo++;
        comboT = 3.0;
        popup((flips > 1 ? flips + 'x FLIP! +' : 'FLIP! +') + pts, '#ffd166');
        comboEl.textContent = (combo > 1 ? 'COMBO x' + combo + '  ·  ' : '') + '+' + pts;
        comboEl.classList.add('on');
        blip(660 + flips * 120, 0.16, 0.06, 'triangle');
        blip(990 + flips * 160, 0.2, 0.035, 'sine');
        burst(car.x, car.y - 0.4, 10, '#ffd166', 'spark');
      } else if (car.air > 0.45) {
        var airPts = 40 + Math.round(car.air * 40);
        score += airPts;
        popup('AIR +' + airPts, '#9be7ff');
        blip(620, 0.1, 0.04, 'sine');
      }
      if (car.air > 0.5 && Math.abs(diff) < 0.22 && flips === 0) {
        score += 60;
        popup('CLEAN LANDING +60', '#8dffc0');
      }
      if (impact > 9) burst(car.x, car.y - 0.2, 6, '#d9ae7e', 'smoke');
      car.air = 0; car.rot = 0;
    }

    /* pickups */
    for (var i = 0; i < pickups.length; i++) {
      var pk = pickups[i];
      if (!pk.got && Math.abs(pk.x - car.x) < 2.2 && Math.abs((terrain(pk.x) + 1.2) - car.y) < 2.4) {
        pk.got = true;
        if (pk.type === 'nitro') {
          car.fuel = Math.min(100, car.fuel + 18);
          car.boost = Math.max(car.boost, 2.4);
          score += 150;
          popup('NITRO! +150', '#ffd166');
          blip(520, 0.1, 0.05, 'sawtooth'); blip(1040, 0.16, 0.05, 'sine');
          burst(car.x, car.y - 0.4, 12, '#ffd166', 'spark');
          flash = 0.5; flashCol = '255,200,90';
        } else {
          car.fuel = Math.min(100, car.fuel + 32);
          score += 60;
          popup('FUEL +32', '#7dffb0');
          blip(880, 0.1, 0.05);
        }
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

    /* particles simulation */
    for (var pi = particles.length - 1; pi >= 0; pi--) {
      var pt = particles[pi];
      pt.life -= dt;
      if (pt.life <= 0) { particles.splice(pi, 1); continue; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += (pt.grav || -5) * dt;
    }

    if (car.fuel < 22 && !lowFuelWarned) {
      lowFuelWarned = true;
      popup('LOW FUEL', '#ff8f5a');
      blip(240, 0.18, 0.05, 'square');
    } else if (car.fuel > 30) lowFuelWarned = false;

    fuelBar.style.width = Math.max(0, car.fuel) + '%';
    fuelBar.style.background = car.fuel < 22 ? 'linear-gradient(90deg,#ff5a5a,#ff8f5a)' : 'linear-gradient(90deg,#fbbf24,#f97316)';
    distEl.textContent = Math.round(topX) + ' m';
    scoreEl.textContent = Math.round(score + topX).toLocaleString();
    bestEl.textContent = best + ' m';
    engineSound(Math.abs(car.vx), true, car.boost > 0);
    shake = Math.max(0, shake - dt * 2.4);
  }

  function resetMenu() {
    seedPickups();
    car.fuel = 100; car.boost = 0; car.grounded = true; car.susp = 0; car.suspV = 0;
    rival = makeRival();
  }
  /* ---------------- drawing ---------------- */
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function horizonY() { return H * 0.47 - cam.y * S * 0.045; }
  function screenY(worldY) { return horizonY() - (worldY - cam.y) * S; }

  function drawSky(now) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#22102f');
    g.addColorStop(0.34, '#6e2a4f');
    g.addColorStop(0.58, '#cf5747');
    g.addColorStop(0.8, '#f79c58');
    g.addColorStop(1, '#ffce8a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < 26; i++) {
      var sx = ((i * 173.3 - cam.x * 2.2) % W + W) % W;
      var sy = (i * 37 % Math.max(40, H * 0.2)) + 6;
      var tw = 0.5 + 0.5 * Math.sin(now * 0.002 + i * 1.9);
      ctx.fillStyle = 'rgba(255,235,220,' + (0.18 + 0.4 * tw).toFixed(2) + ')';
      ctx.fillRect(sx, sy, 2, 2);
    }
    var sx0 = W * 0.7, sy0 = H * 0.33 + Math.sin(now * 0.0002) * 3, r = Math.min(W, H) * 0.17;
    var sg = ctx.createRadialGradient(sx0, sy0, 2, sx0, sy0, r * 2.8);
    sg.addColorStop(0, 'rgba(255,246,214,.98)');
    sg.addColorStop(0.18, 'rgba(255,214,140,.72)');
    sg.addColorStop(0.5, 'rgba(255,150,100,.22)');
    sg.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath(); ctx.arc(sx0, sy0, r * 0.5, 0, 6.283); ctx.clip();
    var dg = ctx.createLinearGradient(0, sy0 - r * 0.5, 0, sy0 + r * 0.5);
    dg.addColorStop(0, '#fff7d4'); dg.addColorStop(0.6, '#ffd07a'); dg.addColorStop(1, '#ff865e');
    ctx.fillStyle = dg; ctx.fillRect(sx0 - r, sy0 - r, r * 2, r * 2);
    ctx.fillStyle = '#cf5747';
    for (var b = 0; b < 4; b++) {
      ctx.globalAlpha = 0.5 - b * 0.09;
      ctx.fillRect(sx0 - r, sy0 + r * 0.08 + b * r * 0.1, r * 2, 2 + b * 2);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawClouds(now) {
    var wrapW = W + 400;
    for (var i = 0; i < 9; i++) {
      var px = ((((i * 197 + 60) - cam.x * S * (0.04 + (i % 3) * 0.015) - now * 0.008 * (0.5 + (i % 4) * 0.2)) % wrapW) + wrapW) % wrapW - 200;
      var py = H * (0.07 + (i % 5) * 0.062);
      var s = 0.7 + (i % 4) * 0.22;
      ctx.fillStyle = 'rgba(255,' + (185 + (i % 3) * 14) + ',' + (170 + (i % 2) * 20) + ',' + (0.1 + (i % 3) * 0.035).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(px, py, 90 * s, 22 * s, 0, 0, 6.283);
      ctx.ellipse(px + 56 * s, py - 12 * s, 52 * s, 26 * s, 0, 0, 6.283);
      ctx.ellipse(px - 50 * s, py + 4 * s, 46 * s, 17 * s, 0, 0, 6.283);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40,16,30,.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (var b = 0; b < 3; b++) {
      var bx = (((b * 240 + 120 - cam.x * 0.6 - now * 0.022 * (1 + b * 0.2)) % (W + 160)) + (W + 160)) % (W + 160) - 80;
      var by = H * 0.2 + Math.sin(now * 0.001 + b * 1.7) * 14 + b * 22;
      var flap = Math.sin(now * 0.008 + b * 2.1) * 6;
      ctx.beginPath(); ctx.moveTo(bx - 11, by - flap); ctx.quadraticCurveTo(bx - 4, by - 3, bx, by); ctx.quadraticCurveTo(bx + 4, by - 3, bx + 11, by - flap); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  function drawMesas() {
    var hz = horizonY();
    var layers = [
      { f: 0.12, col: 'rgba(104,48,86,.5)', top: 'rgba(255,180,150,.14)', amp: 0.66, step: 340 },
      { f: 0.24, col: 'rgba(72,34,68,.78)', top: 'rgba(255,165,125,.13)', amp: 0.84, step: 280 },
      { f: 0.42, col: 'rgba(46,22,50,.94)', top: 'rgba(255,140,100,.12)', amp: 1.04, step: 230 }
    ];
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i], step = L.step;
      var scroll = cam.x * S * L.f;
      var shift = ((scroll % step) + step) % step;
      var baseCell = Math.floor(scroll / step);
      for (var n = -1; n <= Math.ceil(W / step) + 1; n++) {
        var cell = baseCell + n;
        var s = Math.sin(cell * 12.9898 + i * 78.233 + 1.3) * 43758.5453; s -= Math.floor(s);
        if (s < 0.16) continue;
        var s2 = Math.sin(cell * 4.1414 + i * 3.7) * 15731.743; s2 -= Math.floor(s2);
        var x0 = n * step - shift + s2 * step * 0.25;
        var mh = H * (0.05 + 0.036 * L.amp) * (0.6 + s * 1.6);
        var mw = step * (0.42 + s2 * 0.34);
        ctx.fillStyle = L.col;
        ctx.beginPath();
        ctx.moveTo(x0, hz + 3);
        ctx.lineTo(x0 + mw * 0.1, hz - mh * 0.42);
        ctx.lineTo(x0 + mw * 0.2, hz - mh * 0.86);
        ctx.lineTo(x0 + mw * 0.24, hz - mh);
        ctx.lineTo(x0 + mw * 0.74, hz - mh);
        ctx.lineTo(x0 + mw * 0.8, hz - mh * 0.82);
        ctx.lineTo(x0 + mw * 0.93, hz - mh * 0.4);
        ctx.lineTo(x0 + mw * 1.02, hz + 3);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = L.top;
        ctx.beginPath();
        ctx.moveTo(x0 + mw * 0.24, hz - mh); ctx.lineTo(x0 + mw * 0.74, hz - mh);
        ctx.lineTo(x0 + mw * 0.76, hz - mh * 0.92); ctx.lineTo(x0 + mw * 0.25, hz - mh * 0.92);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(15,6,20,.2)';
        for (var b = 1; b <= 3; b++) {
          var yy = hz - mh * (0.22 + b * 0.17 + s2 * 0.06);
          ctx.fillRect(x0 + mw * (0.1 + b * 0.02), yy, mw * (0.86 - b * 0.1), Math.max(1.5, mh * 0.032));
        }
      }
    }
  }

  function drawGround() {
    var hz = horizonY();
    var x0 = cam.x - 6, x1 = cam.x + W / S + 6;
    ctx.fillStyle = 'rgba(255,170,110,.16)'; ctx.fillRect(0, hz - 8, W, 16);
    ctx.beginPath();
    ctx.moveTo(-20, H + 20);
    ctx.lineTo(-20, screenY(terrain(x0)));
    for (var x = x0; x <= x1; x += 0.55) ctx.lineTo((x - cam.x) * S, screenY(terrain(x)));
    ctx.lineTo(W + 20, screenY(terrain(x1)));
    ctx.lineTo(W + 20, H + 20);
    ctx.closePath();
    var g = ctx.createLinearGradient(0, hz, 0, H);
    g.addColorStop(0, '#d98a52');
    g.addColorStop(0.22, '#b55f36');
    g.addColorStop(0.6, '#74342a');
    g.addColorStop(1, '#3a1a24');
    ctx.fillStyle = g; ctx.fill();
    /* sunlit crust */
    ctx.beginPath();
    for (var x2 = x0; x2 <= x1; x2 += 0.55) {
      var px = (x2 - cam.x) * S, py = screenY(terrain(x2));
      if (x2 === x0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(255,214,160,.72)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,130,.32)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (var x4 = x0; x4 <= x1; x4 += 0.7) {
      var px4 = (x4 - cam.x) * S, py4 = screenY(terrain(x4) - 0.22);
      if (x4 === x0) ctx.moveTo(px4, py4); else ctx.lineTo(px4, py4);
    }
    ctx.stroke();
    /* strata inside the hill */
    for (var k = 1; k <= 4; k++) {
      ctx.strokeStyle = k % 2 ? 'rgba(58,22,28,.22)' : 'rgba(255,180,120,.1)';
      ctx.lineWidth = k % 2 ? 1.6 : 1.2;
      ctx.beginPath();
      for (var x3 = x0; x3 <= x1; x3 += 1.0) {
        var yy = screenY(terrain(x3) - k * 1.65 - Math.sin(x3 * 0.7 + k) * 0.18);
        if (x3 === x0) ctx.moveTo((x3 - cam.x) * S, yy); else ctx.lineTo((x3 - cam.x) * S, yy);
      }
      ctx.stroke();
    }
  }

  function drawCactus(px, py, sz, seed) {
    var h = 46 * sz;
    ctx.save(); ctx.translate(px, py);
    ctx.fillStyle = 'rgba(60,26,28,.45)';
    ctx.beginPath(); ctx.ellipse(6, 1, 18 * sz, 4.5 * sz, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#3d7a52'; ctx.strokeStyle = '#25523a'; ctx.lineWidth = 2;
    rr(-6 * sz, -h, 12 * sz, h + 1, 6 * sz); ctx.fill(); ctx.stroke();
    rr(-22 * sz, -h * 0.62, 9 * sz, h * 0.4, 5 * sz); ctx.fill(); ctx.stroke();
    rr(-22 * sz, -h * 0.66, 18 * sz, 9 * sz, 5 * sz); ctx.fill(); ctx.stroke();
    rr(13 * sz, -h * 0.48, 9 * sz, h * 0.3, 5 * sz); ctx.fill(); ctx.stroke();
    rr(6 * sz, -h * 0.52, 16 * sz, 9 * sz, 5 * sz); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(160,220,170,.4)';
    rr(-4 * sz, -h + 4, 3 * sz, h - 8, 2 * sz); ctx.fill();
    if (seed > 0.58) { ctx.fillStyle = '#ff7a8a'; ctx.beginPath(); ctx.arc(0, -h - 2, 4 * sz, 0, 6.283); ctx.fill(); }
    ctx.restore();
  }
  function drawProps(now) {
    var from = Math.floor((cam.x - 8) / 9), to = Math.ceil((cam.x + W / S + 8) / 9);
    for (var k = from; k <= to; k++) {
      var s = Math.sin(k * 12.9898 + 4.7) * 43758.5453; s -= Math.floor(s);
      var s2 = Math.sin(k * 7.233 + 1.9) * 24634.6345; s2 -= Math.floor(s2);
      if (s < 0.3) continue;
      var wx = k * 9 + (s2 - 0.5) * 5;
      if (Math.abs(wx - car.x) < 3) continue;
      var px = (wx - cam.x) * S, py = screenY(terrain(wx));
      if (px < -80 || px > W + 80) continue;
      var sz = 0.62 + s2 * 0.55;
      if (s < 0.5) {
        drawCactus(px, py, sz, s2);
      } else if (s < 0.76) {
        ctx.fillStyle = 'rgba(60,26,28,.45)';
        ctx.beginPath(); ctx.ellipse(px + 8, py + 1, 22 * sz, 5 * sz, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#8b4a44';
        ctx.beginPath(); ctx.moveTo(px - 16 * sz, py + 2); ctx.lineTo(px - 9 * sz, py - 14 * sz); ctx.lineTo(px + 4 * sz, py - 18 * sz); ctx.lineTo(px + 14 * sz, py - 6 * sz); ctx.lineTo(px + 18 * sz, py + 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,190,150,.38)';
        ctx.beginPath(); ctx.moveTo(px - 9 * sz, py - 14 * sz); ctx.lineTo(px + 4 * sz, py - 18 * sz); ctx.lineTo(px, py - 11 * sz); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5d2c2e';
        ctx.beginPath(); ctx.moveTo(px - 3 * sz, py + 2); ctx.lineTo(px - 2 * sz, py - 9 * sz); ctx.lineTo(px + 6 * sz, py - 7 * sz); ctx.lineTo(px + 8 * sz, py + 2); ctx.closePath(); ctx.fill();
      } else {
        ctx.strokeStyle = '#d9a05a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (var g = -2; g <= 2; g++) {
          ctx.beginPath(); ctx.moveTo(px + g * 3 * sz, py + 1);
          ctx.quadraticCurveTo(px + g * 5 * sz, py - 8 * sz, px + g * 8 * sz + Math.sin(now * 0.002 + k + g) * 2, py - (12 + (g & 1) * 4) * sz);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
      }
    }
  }

  function drawMarkers() {
    var from = Math.floor((cam.x - 6) / 100), to = Math.ceil((cam.x + W / S + 6) / 100);
    for (var k = from; k <= to; k++) {
      if (k <= 0) continue;
      var mx = k * 100;
      var px = (mx - cam.x) * S;
      if (px < -100 || px > W + 100) continue;
      var baseY = screenY(terrain(mx) + 0.15);
      ctx.fillStyle = 'rgba(50,20,22,.45)';
      ctx.beginPath(); ctx.ellipse(px + 5, baseY, 12, 3.5, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = '#3c2018'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, baseY); ctx.lineTo(px, baseY - 62); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#ffe1b0'; rr(px - 4, baseY - 88, 54, 28, 6); ctx.fill();
      ctx.strokeStyle = '#3c2018'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#5b2a1c'; ctx.font = '800 14px ui-sans-serif,system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(k * 100 + ' m', px + 3, baseY - 73);
      ctx.fillStyle = '#ffb066'; ctx.beginPath(); ctx.moveTo(px, baseY - 62); ctx.lineTo(px + 16, baseY - 57); ctx.lineTo(px, baseY - 50); ctx.closePath(); ctx.fill();
    }
    ctx.textBaseline = 'alphabetic';
  }

  function drawPickups(now) {
    for (var i = 0; i < pickups.length; i++) {
      var p = pickups[i];
      if (p.got || p.x < cam.x - 4 || p.x > cam.x + W / S + 4) continue;
      var px = (p.x - cam.x) * S, py = screenY(terrain(p.x) + 1.2);
      var bob = Math.sin(now * 0.005 + i) * 4;
      var nitro = p.type === 'nitro';
      ctx.save(); ctx.translate(px, py + bob);
      var g = ctx.createRadialGradient(0, -14, 2, 0, -14, 36);
      g.addColorStop(0, nitro ? 'rgba(255,214,90,.6)' : 'rgba(255,170,120,.42)');
      g.addColorStop(1, nitro ? 'rgba(255,170,40,0)' : 'rgba(255,140,100,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -14, 36, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(40,16,20,.35)'; ctx.beginPath(); ctx.ellipse(0, 26 - bob, 13, 4, 0, 0, 6.283); ctx.fill();
      var grad = ctx.createLinearGradient(-10, -32, 12, 0);
      if (nitro) { grad.addColorStop(0, '#7df0ff'); grad.addColorStop(1, '#1f7fa8'); }
      else { grad.addColorStop(0, '#ff6b5c'); grad.addColorStop(1, '#b32636'); }
      ctx.fillStyle = grad; rr(-11, -30, 22, 30, 4); ctx.fill();
      ctx.strokeStyle = nitro ? '#0b3a52' : '#5c1420'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = nitro ? '#0b3a52' : '#5c1420'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, -30); ctx.lineTo(-5, -37); ctx.lineTo(4, -37); ctx.lineTo(5, -30); ctx.stroke();
      ctx.fillStyle = '#ffd166'; rr(-4, -31, 8, 5, 2); ctx.fill();
      ctx.fillStyle = nitro ? '#0b3a52' : '#7a1420'; rr(4, -35, 6, 8, 2); ctx.fill();
      ctx.strokeStyle = nitro ? 'rgba(255,240,150,.9)' : 'rgba(255,230,190,.75)'; ctx.lineWidth = 2.5;
      if (nitro) {
        /* lightning bolt */
        ctx.beginPath(); ctx.moveTo(2, -25); ctx.lineTo(-4, -16); ctx.lineTo(0, -16); ctx.lineTo(-2, -8); ctx.lineTo(5, -18); ctx.lineTo(1, -18); ctx.closePath(); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(-4, -24); ctx.lineTo(4, -10); ctx.moveTo(4, -24); ctx.lineTo(-4, -10); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.25)'; rr(-8, -27, 4, 20, 2); ctx.fill();
      ctx.restore();
    }
  }

  var PLAYER_COLORS = {
    top: '#ff7a5e', mid: '#ef3b52', low: '#a31734', cage: '#2a2233', helmet: '#ffd166', glass: 'rgba(160,225,255,.78)',
    outline: 'rgba(30,6,16,.6)', rim: '#d9d2e4', rimDark: '#8b8499', tyre: '#15121b', head: '#fff3c4', num: '7'
  };

  function drawRig(rig, c, shakeAmt, tag) {
    var px = (rig.x - cam.x) * S, py = screenY(rig.y);
    if (px < -280 || px > W + 280) return;
    var shx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 6 : 0;
    var shy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 5 : 0;
    if (tag) {
      ctx.save();
      ctx.font = '800 11px ui-sans-serif,system-ui,sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var tw = ctx.measureText(tag).width + 16;
      ctx.fillStyle = 'rgba(8,18,28,.72)';
      rr(px - tw / 2, py - 2.2 * S - 14, tw, 19, 7); ctx.fill();
      ctx.fillStyle = c.top;
      ctx.fillText(tag, px, py - 2.2 * S - 4.5);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(px + shx, py + shy);
    ctx.rotate(-rig.ang);
    var u = S;
    var s = rig.susp || 0;
    var boostGlow = (rig.boost || 0) > 0;
    function wheel(wx, spin) {
      ctx.save(); ctx.translate(wx * u, 0.55 * u); ctx.rotate(-spin);
      ctx.fillStyle = c.tyre;
      ctx.beginPath(); ctx.arc(0, 0, 0.6 * u, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#252a38';
      for (var t = 0; t < 10; t++) {
        var a = t / 10 * 6.283;
        ctx.save(); ctx.rotate(a); ctx.fillRect(-0.09 * u, -0.6 * u, 0.18 * u, 0.13 * u); ctx.restore();
      }
      ctx.fillStyle = '#2b2f3d'; ctx.beginPath(); ctx.arc(0, 0, 0.42 * u, 0, 6.283); ctx.fill();
      ctx.fillStyle = c.rim; ctx.beginPath(); ctx.arc(0, 0, 0.3 * u, 0, 6.283); ctx.fill();
      ctx.strokeStyle = c.rimDark; ctx.lineWidth = 0.07 * u;
      for (var sp = 0; sp < 5; sp++) {
        var sa = sp / 5 * 6.283;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(sa) * 0.27 * u, Math.sin(sa) * 0.27 * u); ctx.stroke();
      }
      ctx.fillStyle = '#f6f2e8'; ctx.beginPath(); ctx.arc(0, 0, 0.1 * u, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    /* axle arms */
    ctx.strokeStyle = c.cage; ctx.lineWidth = 0.12 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-1.25 * u, 0.5 * u); ctx.lineTo(-0.7 * u, 0.28 * u + s * 0.1 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1.3 * u, 0.5 * u); ctx.lineTo(0.78 * u, 0.28 * u + s * 0.1 * u); ctx.stroke();
    ctx.lineCap = 'butt';
    wheel(-1.25, rig.wheel); wheel(1.3, rig.wheel);
    /* body dips on the suspension */
    ctx.save();
    ctx.translate(0, s * 0.14 * u);
    ctx.beginPath();
    ctx.moveTo(-2.05 * u, 0.08 * u);
    ctx.lineTo(-2.0 * u, -0.52 * u);
    ctx.lineTo(-1.5 * u, -0.78 * u);
    ctx.lineTo(-0.62 * u, -0.86 * u);
    ctx.lineTo(-0.3 * u, -1.32 * u);
    ctx.lineTo(0.5 * u, -1.38 * u);
    ctx.lineTo(1.05 * u, -0.92 * u);
    ctx.lineTo(1.62 * u, -0.7 * u);
    ctx.lineTo(1.95 * u, -0.36 * u);
    ctx.lineTo(1.95 * u, 0.06 * u);
    ctx.lineTo(1.45 * u, 0.34 * u);
    ctx.lineTo(-1.5 * u, 0.34 * u);
    ctx.closePath();
    var bg = ctx.createLinearGradient(0, -1.4 * u, 0, 0.4 * u);
    bg.addColorStop(0, c.top); bg.addColorStop(0.5, c.mid); bg.addColorStop(1, c.low);
    ctx.fillStyle = bg; ctx.fill();
    ctx.strokeStyle = c.outline; ctx.lineWidth = 0.055 * u; ctx.stroke();
    /* rocker panel */
    ctx.fillStyle = c.low; rr(-1.42 * u, 0.06 * u, 2.78 * u, 0.26 * u, 0.1 * u); ctx.fill();
    /* rear bed + spare wheel */
    ctx.fillStyle = c.cage; rr(-2.0 * u, -0.86 * u, 0.92 * u, 0.34 * u, 0.08 * u); ctx.fill();
    ctx.fillStyle = c.tyre; ctx.beginPath(); ctx.arc(-1.62 * u, -0.82 * u, 0.34 * u, 0, 6.283); ctx.fill();
    ctx.fillStyle = c.rim; ctx.beginPath(); ctx.arc(-1.62 * u, -0.82 * u, 0.17 * u, 0, 6.283); ctx.fill();
    /* hood scoop + bull bar */
    ctx.fillStyle = c.cage; rr(1.15 * u, -0.86 * u, 0.36 * u, 0.16 * u, 0.05 * u); ctx.fill();
    ctx.strokeStyle = c.rimDark; ctx.lineWidth = 0.09 * u; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(1.95 * u, -0.42 * u); ctx.lineTo(2.16 * u, -0.36 * u); ctx.lineTo(2.2 * u, 0.02 * u); ctx.lineTo(1.95 * u, 0.1 * u); ctx.stroke();
    /* roll cage */
    ctx.strokeStyle = c.cage; ctx.lineWidth = 0.13 * u;
    ctx.beginPath();
    ctx.moveTo(-0.42 * u, -0.86 * u); ctx.lineTo(0.02 * u, -1.62 * u);
    ctx.lineTo(0.72 * u, -1.6 * u); ctx.lineTo(1.18 * u, -0.9 * u);
    ctx.moveTo(0.16 * u, -1.6 * u); ctx.lineTo(0.3 * u, -0.88 * u);
    ctx.stroke();
    /* driver */
    ctx.fillStyle = '#27405c'; rr(0.26 * u, -1.34 * u, 0.42 * u, 0.46 * u, 0.14 * u); ctx.fill();
    ctx.fillStyle = c.helmet; ctx.beginPath(); ctx.arc(0.5 * u, -1.37 * u, 0.24 * u, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(20,30,52,.85)'; rr(0.56 * u, -1.45 * u, 0.2 * u, 0.14 * u, 0.05 * u); ctx.fill();
    ctx.strokeStyle = '#27405c'; ctx.lineWidth = 0.12 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0.58 * u, -1.18 * u); ctx.lineTo(0.86 * u, -1.02 * u); ctx.stroke(); ctx.lineCap = 'butt';
    /* windshield */
    ctx.fillStyle = c.glass;
    ctx.beginPath(); ctx.moveTo(0.42 * u, -0.88 * u); ctx.lineTo(0.72 * u, -1.28 * u); ctx.lineTo(1.06 * u, -1.24 * u); ctx.lineTo(1.22 * u, -0.84 * u); ctx.closePath(); ctx.fill();
    /* side stripe + roundel */
    ctx.strokeStyle = 'rgba(255,255,255,.32)'; ctx.lineWidth = 0.07 * u;
    ctx.beginPath(); ctx.moveTo(-1.95 * u, -0.34 * u); ctx.lineTo(1.4 * u, -0.44 * u); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(-0.15 * u, -0.3 * u, 0.26 * u, 0, 6.283); ctx.fill();
    ctx.fillStyle = c.mid; ctx.font = '900 ' + Math.max(8, 0.32 * u).toFixed(0) + 'px ui-sans-serif,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(rig.num || '7', -0.15 * u, -0.27 * u);
    ctx.textBaseline = 'alphabetic';
    /* headlight, beam, tail light */
    ctx.fillStyle = c.head; ctx.beginPath(); ctx.arc(1.86 * u, -0.32 * u, 0.15 * u, 0, 6.283); ctx.fill();
    var beam = ctx.createLinearGradient(1.95 * u, 0, 3.4 * u, 0);
    beam.addColorStop(0, 'rgba(255,240,190,.3)'); beam.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(1.95 * u, -0.4 * u); ctx.lineTo(3.5 * u, -0.86 * u); ctx.lineTo(3.5 * u, 0.12 * u); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5a5a'; rr(-2.08 * u, -0.5 * u, 0.16 * u, 0.28 * u, 0.04 * u); ctx.fill();
    /* exhaust + nitro flame */
    ctx.fillStyle = '#2b2f3d'; rr(-2.12 * u, -0.18 * u, 0.3 * u, 0.12 * u, 0.05 * u); ctx.fill();
    if (boostGlow) {
      var fl = 0.22 + Math.random() * 0.16;
      ctx.fillStyle = 'rgba(255,180,70,.95)';
      ctx.beginPath(); ctx.moveTo(-2.12 * u, -0.14 * u); ctx.lineTo(-2.12 * u - fl * u * 2.2, -0.06 * u + (Math.random() - 0.5) * 0.1 * u); ctx.lineTo(-2.12 * u, 0.02 * u); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(160,235,255,.85)';
      ctx.beginPath(); ctx.moveTo(-2.12 * u, -0.1 * u); ctx.lineTo(-2.12 * u - fl * u * 1.2, -0.06 * u); ctx.lineTo(-2.12 * u, -0.02 * u); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }
  function drawCar() { drawRig(car, PLAYER_COLORS, shake, ''); }
  function drawRival() {
    if (!rivalOn || !rival) return;
    drawRig(rival, RIVAL_COLORS, 0, rival.done ? 'RIVAL · OUT' : 'RIVAL');
  }

  function drawParticles() {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var px = (p.x - cam.x) * S, py = screenY(p.y);
      if (px < -40 || px > W + 40) continue;
      var a = Math.max(0, Math.min(0.65, p.life / (p.max || 1) * 0.65));
      ctx.globalAlpha = a;
      ctx.fillStyle = p.col;
      var rad = Math.max(1, (p.r || 0.2) * S * (p.kind === 'smoke' ? 1.2 : 0.6));
      ctx.beginPath(); ctx.arc(px, py, rad, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPops(dt) {
    for (var i = pops.length - 1; i >= 0; i--) {
      var p = pops[i];
      p.age += dt; p.life -= dt;
      if (p.life <= 0) { pops.splice(i, 1); continue; }
      var px = (p.x - cam.x) * S, py = screenY(p.y) - p.age * 46;
      if (px < -180 || px > W + 180) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.6);
      ctx.textAlign = 'center';
      var fs = Math.round(Math.min(30, Math.max(16, W * 0.022)));
      ctx.font = '900 ' + fs + 'px ui-sans-serif,system-ui,sans-serif';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(24,8,18,.78)'; ctx.lineJoin = 'round';
      ctx.strokeText(p.text, px, py);
      ctx.fillStyle = p.col;
      ctx.fillText(p.text, px, py);
      ctx.restore();
    }
  }

  /* ---------------- pause + loop ---------------- */
  function togglePause() {
    if (mode === 'play') {
      mode = 'pause'; pauseEl.classList.remove('hide');
      engineSound(0, false);
      input.gas = input.brake = input.left = input.right = false;
    } else if (mode === 'pause') {
      pauseEl.classList.add('hide'); mode = 'play';
      blip(520, 0.08, 0.04);
    }
  }

  var last = 0, menuT = 0;
  function frame(now) {
    var dt = last ? Math.min(0.04, (now - last) / 1000) : 0.016;
    last = now;
    if (mode === 'play') {
      update(dt);
      if (mode === 'play') {
        var lookAhead = Math.min(3.4, Math.max(0, car.vx) * 0.11);
        var tx = car.x - (W * 0.3) / S + lookAhead;
        var ty = car.y + (H * 0.2) / S;
        var k = 1 - Math.exp(-dt * 6);
        cam.x += (tx - cam.x) * k;
        cam.y += (ty - cam.y) * k;
      }
    } else if (mode === 'menu') {
      menuT += dt * 5.4;
      car.x = menuT;
      car.y = terrain(car.x) + 1.1;
      car.ang = slopeAt(car.x);
      car.wheel += dt * 6.2;
      car.suspV += (-car.susp * 95 - car.suspV * 13) * dt;
      car.susp += car.suspV * dt;
      var frac = W > 760 ? 0.67 : 0.5;
      var txm = car.x - (W * frac) / S;
      var tym = terrain(car.x) + 2.05;
      var km = Math.min(1, dt * 5);
      cam.x += (txm - cam.x) * km;
      cam.y += (tym - cam.y) * km;
    }
    if (shake > 0.01 && mode === 'play') {
      cam.x += (Math.random() - 0.5) * shake * 0.16;
      cam.y += (Math.random() - 0.5) * shake * 0.1;
    }
    updateMusic();
    drawSky(now);
    drawClouds(now);
    drawMesas();
    drawGround();
    drawProps(now);
    drawMarkers();
    drawPickups(now);
    if (mode === 'menu') drawCar();
    else { drawRival(); drawCar(); }
    drawParticles();
    drawPops(dt);
    /* speed streaks */
    if (mode === 'play' && Math.abs(car.vx) > 15) {
      var t = Math.min(1, (Math.abs(car.vx) - 15) / 14);
      ctx.strokeStyle = 'rgba(255,235,200,' + (0.2 * t).toFixed(2) + ')';
      ctx.lineWidth = 2;
      for (var i = 0; i < 14; i++) {
        var yy = (i * 97 + (now * 0.35) % 97) % H;
        var len = 30 + 70 * t;
        ctx.beginPath(); ctx.moveTo(W - 16, yy); ctx.lineTo(W - 16 - len, yy); ctx.stroke();
      }
    }
    if (flash > 0) { ctx.fillStyle = 'rgba(' + flashCol + ',' + Math.min(0.3, 0.3 * flash).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
    if (comboT > 0) { comboT -= dt; if (comboT <= 0) comboEl.classList.remove('on'); }
    requestAnimationFrame(frame);
  }

  /* ---------------- controls ---------------- */
  function key(e, down) {
    var k = e.key.toLowerCase();
    if (k === 'escape' || k === 'p') { if (down) togglePause(); return; }
    if (k === 'enter' && down) {
      if (mode === 'menu' || mode === 'over') { start(); return; }
      if (mode === 'pause') { togglePause(); return; }
    }
    if (k === 'r' && down && (mode === 'play' || mode === 'over' || mode === 'pause')) { start(); return; }
    if (mode !== 'play') return;
    if (k === 'arrowright' || k === 'd') input.right = down;
    else if (k === 'arrowleft' || k === 'a') input.left = down;
    else if (k === ' ' || k === 'arrowup' || k === 'w') { input.gas = down; e.preventDefault(); }
    else if (k === 'arrowdown' || k === 's') { input.brake = down; e.preventDefault(); }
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
  hold('bl', 'left'); hold('br', 'right'); hold('bg', 'gas');

  $('startBtn').onclick = start;
  $('againBtn').onclick = start;
  $('menuBtn').onclick = goMenu;
  $('resumeBtn').onclick = function () { togglePause(); };
  $('pauseRestart').onclick = start;
  $('pauseMenu').onclick = goMenu;
  var pauseBtn = $('pauseBtn');
  if (pauseBtn) pauseBtn.onclick = function () { togglePause(); };
  var muteBtn = $('mute');
  function syncMute() { muteBtn.textContent = muted ? '🔇' : '♪'; }
  muteBtn.onclick = function () {
    muted = !muted; syncMute();
    try { localStorage.setItem('canyonFlip.mute', muted ? '1' : '0'); } catch (e) {}
    initSound();
    updateMusic();
  };
  syncMute();
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && mode === 'play') togglePause();
  });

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
  resetMenu();
  cam.x = car.x - (W * 0.67) / S;
  cam.y = terrain(0) + 2.05;
  bestEl.textContent = best + ' m';
  renderRivalBtns();
  window.__canyonFlip = {
    car: car,
    get rival() { return rival; },
    get rivalOn() { return rivalOn; },
    setRival: function (on) { rivalOn = !!on; try { localStorage.setItem('canyonFlip.rival', rivalOn ? '1' : '0'); } catch (err) {} renderRivalBtns(); },
    get mode() { return mode; },
    get score() { return score; },
    get pickups() { return pickups; },
    start: start,
    reset: reset,
    pause: togglePause,
    input: input
  };
  requestAnimationFrame(frame);
})();

/* Starlift Program — 2D orbital flight simulation. Original code.
   Units: metres, seconds, kilograms, newtons. Verdant is at (0,0); the pad is at (0,R). */
(function () {
  "use strict";
  var D = (typeof window !== "undefined" && window.SLData) || (typeof require !== "undefined" ? require("./data.js") : null);
  var C = D.CONST, PARTS = D.PARTS;
  var FIXED = 1 / 120;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function len(x, y) { return Math.sqrt(x * x + y * y); }

  function SLSim(design) {
    this.design = D.cloneDesign(design);
    this.info = D.computeStages(this.design);
    this.stages = this.info.stages;
    this.boosters = this.info.boosters.map(function (b) {
      var p = PARTS[b.id];
      return { uid: b.uid, id: b.id, dry: p.dry, fuel: p.fuel, fuelMax: p.fuel, thrust: p.thrust, isp: p.isp, alive: true };
    });
    this.stageFuel = this.stages.map(function (s) { return s.fuel; });
    this.stageFuelMax = this.stages.map(function (s) { return s.fuel; });
    this.crew = this.design.stack.reduce(function (a, q) { var p = PARTS[q.id]; return a + (p && p.crew ? p.crew : 0); }, 0);
    this.hasChute = this.design.stack.some(function (q) { return q.id === "chute"; });
    this.fins = this.design.radials.filter(function (q) { return q.id === "fin"; }).length;
    this.stackCount = this.design.stack.length;
    this.reset();
  }

  SLSim.prototype.reset = function () {
    this.x = 0; this.y = C.R; this.vx = 0; this.vy = 0;
    this.angle = 0; this.omega = 0;
    this.throttle = 0; this.sasOn = true; this.warp = 1; this.autoStage = true;
    this.stageIndex = 0;
    for (var i = 0; i < this.stageFuel.length; i++) this.stageFuel[i] = this.stageFuelMax[i];
    for (var b = 0; b < this.boosters.length; b++) { this.boosters[b].alive = true; this.boosters[b].fuel = this.boosters[b].fuelMax; }
    this.chuteDeployed = false; this.chuteOpen = 0;
    this.active = false; this.landed = false; this.crashed = false; this.airborne = false;
    this.result = null; this.landedOn = null; this.flagPlanted = false;
    this.missionTime = 0; this.maxAlt = 0; this.maxSpeed = 0; this.orbitHold = 0;
    this.inCinderSOI = false; this.landingAssist = false; this.assistActive = false;
    this.rotInput = 0; this.accumulator = 0; this.events = [];
    this.lastImpact = 0; this.liftoffTime = -1;
    this.moonPos = this.moonPosition(0);
    this.moonVel = this.moonVelocity(0);
  };

  SLSim.prototype.moonPosition = function (t) {
    var a = C.MOON_ANGLE0 + C.MOON_OMEGA * (t || 0);
    return { x: Math.cos(a) * C.MOON_ORBIT, y: Math.sin(a) * C.MOON_ORBIT };
  };
  SLSim.prototype.moonVelocity = function (t) {
    var a = C.MOON_ANGLE0 + C.MOON_OMEGA * (t || 0);
    var v = C.MOON_ORBIT * C.MOON_OMEGA;
    return { x: -Math.sin(a) * v, y: Math.cos(a) * v };
  };

  SLSim.prototype.mass = function () {
    var m = 0, i;
    for (i = this.stageIndex; i < this.stages.length; i++) m += this.stages[i].dry + this.stageFuel[i];
    for (i = 0; i < this.boosters.length; i++) if (this.boosters[i].alive) m += this.boosters[i].dry + this.boosters[i].fuel;
    return m * 1000;
  };

  SLSim.prototype.engineInfo = function () {
    var core = this.stages[this.stageIndex];
    var coreOn = !!(core && core.thrust > 0 && this.stageFuel[this.stageIndex] > 0.00001);
    var coreThrust = coreOn ? core.thrust : 0;
    var coreIsp = coreOn ? core.isp : 0;
    var bThrust = 0, bIspSum = 0, bAlive = 0;
    for (var i = 0; i < this.boosters.length; i++) {
      var b = this.boosters[i];
      if (b.alive && b.fuel > 0.00001) { bThrust += b.thrust; bIspSum += b.thrust / b.isp; bAlive++; }
    }
    var thrust = coreThrust + bThrust;
    var isp = thrust > 0 ? thrust / ((coreOn ? coreThrust / coreIsp : 0) + bIspSum) : 0;
    return { coreOn: coreOn, coreThrust: coreThrust, coreIsp: coreIsp, boosterThrust: bThrust, boosterAlive: bAlive, thrust: thrust, isp: isp };
  };

  SLSim.prototype.altitude = function () { return len(this.x, this.y) - C.R; };
  SLSim.prototype.speed = function () { return len(this.vx, this.vy); };
  SLSim.prototype.relativeToMoon = function () {
    var mp = this.moonPosition(this.missionTime), mv = this.moonVelocity(this.missionTime);
    var rx = this.x - mp.x, ry = this.y - mp.y, rvx = this.vx - mv.x, rvy = this.vy - mv.y;
    var d = len(rx, ry);
    return { x: rx, y: ry, vx: rvx, vy: rvy, dist: d, alt: d - C.MOON_R, speed: len(rvx, rvy), mx: mp.x, my: mp.y, mvx: mv.x, mvy: mv.y };
  };

  SLSim.prototype.dropBoosters = function () {
    var any = false;
    for (var i = 0; i < this.boosters.length; i++) if (this.boosters[i].alive) { this.boosters[i].alive = false; any = true; }
    if (any) this.events.push({ type: "boosterDrop" });
    return any;
  };

  SLSim.prototype.advanceStage = function () {
    this.dropBoosters();
    if (this.stageIndex < this.stages.length - 1) {
      this.stageIndex++;
      this.events.push({ type: "stage", index: this.stageIndex });
      return true;
    }
    return false;
  };

  SLSim.prototype.nextStage = function () {
    if (!this.active) return false;
    for (var i = 0; i < this.boosters.length; i++) if (this.boosters[i].alive) { this.dropBoosters(); return true; }
    return this.advanceStage();
  };

  SLSim.prototype.deployChute = function (manual) {
    if (this.chuteDeployed || !this.hasChute || this.landed || this.crashed || !this.active) return false;
    if (this.inCinderSOI) return false;
    var alt = this.altitude(), sp = this.speed();
    if (alt > (manual ? 3000 : 900) || alt < 0) return false;
    if (sp > (manual ? 900 : 800)) return false;
    if (!manual && this.vy > 0) return false;
    this.chuteDeployed = true;
    this.events.push({ type: "chute" });
    return true;
  };

  SLSim.prototype.burnFuel = function (dt, throttle) {
    var info = this.engineInfo();
    if (throttle <= 0 || info.thrust <= 0) return 0;
    var core = this.stages[this.stageIndex];
    if (info.coreOn) {
      var mdotCore = (info.coreThrust * 1000) / (info.coreIsp * C.G0) * throttle;
      this.stageFuel[this.stageIndex] = Math.max(0, this.stageFuel[this.stageIndex] - mdotCore * dt / 1000);
    }
    for (var i = 0; i < this.boosters.length; i++) {
      var b = this.boosters[i];
      if (b.alive && b.fuel > 0.00001) {
        var mdotB = (b.thrust * 1000) / (b.isp * C.G0) * throttle;
        b.fuel = Math.max(0, b.fuel - mdotB * dt / 1000);
      }
    }
    return info.thrust * 1000 * throttle;
  };

  SLSim.prototype.autoStageCheck = function () {
    if (!this.autoStage) return;
    var anyB = false, allDry = true;
    for (var i = 0; i < this.boosters.length; i++) if (this.boosters[i].alive) { anyB = true; if (this.boosters[i].fuel > 0.00001) allDry = false; }
    if (anyB && allDry) this.dropBoosters();
    var guard = 0;
    while (this.stageIndex < this.stages.length - 1 && this.stageFuel[this.stageIndex] <= 0.00001 && guard++ < 8) {
      this.advanceStage();
    }
  };

  SLSim.prototype.step = function (dt) {
    if (!this.active) return;
    this.missionTime += dt;
    var mp = this.moonPosition(this.missionTime), mv = this.moonVelocity(this.missionTime);
    this.moonPos = mp; this.moonVel = mv;
    var rx = this.x - mp.x, ry = this.y - mp.y, distM = len(rx, ry);
    this.inCinderSOI = distM < C.MOON_SOI;
    var alt = this.altitude();
    var mass = this.mass();
    var info = this.engineInfo();
    var thrustN = 0;
    if (this.throttle > 0 && info.thrust > 0) thrustN = this.burnFuel(dt, this.throttle);
    this.autoStageCheck();
    // Engine thrust
    var ax = 0, ay = 0;
    if (thrustN > 0) {
      var dirx = Math.sin(this.angle), diry = Math.cos(this.angle);
      ax += dirx * thrustN / mass; ay += diry * thrustN / mass;
    }
    // Gravity: Verdant + Cinder
    var r = len(this.x, this.y) || 1;
    var gP = C.MU / (r * r);
    ax += -this.x / r * gP; ay += -this.y / r * gP;
    if (distM > 1) {
      var gM = C.MOON_MU / (distM * distM);
      ax += -rx / distM * gM; ay += -ry / distM * gM;
    }
    // Atmosphere drag (Verdant only)
    var speed = len(this.vx, this.vy);
    var dragAcc = 0;
    if (!this.inCinderSOI && alt < C.ATMO && alt > -20) {
      var rho = C.RHO0 * Math.exp(-Math.max(alt, 0) / C.SCALE_H);
      var CdA = 0.22 + 0.012 * this.stackCount + 0.035 * this.fins;
      if (this.chuteOpen > 0) CdA += 0.19 * mass * this.chuteOpen;
      if (speed > 0.01) {
        var dragN = 0.5 * rho * speed * speed * CdA;
        dragAcc = dragN / mass;
        ax += -this.vx / speed * dragAcc; ay += -this.vy / speed * dragAcc;
      }
    }
    // Landing assist near Cinder: gentle powered descent, uses real fuel.
    this.assistActive = false;
    var uprightTarget = null;
    if (this.landingAssist && this.inCinderSOI && this.airborne && !this.landed && !this.crashed) {
      var rel = this.relativeToMoon();
      var rhatx = rel.x / rel.dist, rhaty = rel.y / rel.dist;
      if (rel.alt < 900) uprightTarget = Math.atan2(rhatx, rhaty);
      var tanx = -rhaty, tany = rhatx;
      var vr = rel.vx * rhatx + rel.vy * rhaty;
      var vt = rel.vx * tanx + rel.vy * tany;
      var wantR = rel.alt > 2000 ? -120 : (rel.alt > 300 ? -30 : -6.5), wantT = 0;
      var aRx = (wantR - vr) * 1.4, aTx = (wantT - vt) * 1.1;
      var desx = rhatx * aRx + tanx * aTx, desy = rhaty * aRx + tany * aTx;
      var maxA = info.thrust > 0 ? (info.thrust * 1000 / mass) * 0.92 : 0;
      var dm = len(desx, desy);
      if (dm > maxA && dm > 0) { desx *= maxA / dm; desy *= maxA / dm; }
      if (info.thrust > 0 && this.remainingFuel() > 0.00001) {
        this.burnFuel(dt, 1);
        ax += desx; ay += desy;
        this.assistActive = true;
      }
    }
    // Attitude control
    if (!this.airborne) {
      this.omega = 0; this.angle = 0;
      // Sit on the pad until thrust beats weight.
      var dirx0 = 0, diry0 = 1;
      var thrustAcc0 = thrustN > 0 ? thrustN / mass : 0;
      if (thrustAcc0 > gP + 0.05) {
        this.airborne = true; this.liftoffTime = this.missionTime;
        this.events.push({ type: "liftoff" });
        this.vx += 0; this.vy += (thrustAcc0 - gP) * dt;
        this.y += this.vy * dt;
      } else {
        this.x = 0; this.y = C.R; this.vx = 0; this.vy = 0;
      }
    } else {
      var alpha = 0;
      var spd = speed;
      if (this.rotInput !== 0) {
        alpha = this.rotInput * 2.2;
      } else if (uprightTarget !== null) {
        alpha = 4.5 * wrap(uprightTarget - this.angle) - 3.2 * this.omega;
      } else if (this.sasOn) {
        var target = spd > 8 ? Math.atan2(this.vx, this.vy) : 0;
        var err = wrap(target - this.angle);
        alpha = 2.6 * err - 2.3 * this.omega;
      }
      if (!this.inCinderSOI && alt < C.ATMO && spd > 35) {
        var aerr = wrap(Math.atan2(this.vx, this.vy) - this.angle);
        alpha += (0.22 + 0.14 * this.fins) * aerr * clamp(spd / 300, 0, 1.6);
      }
      alpha -= 0.35 * this.omega;
      this.omega = clamp(this.omega + alpha * dt, -1.5, 1.5);
      this.angle = wrap(this.angle + this.omega * dt);
      // Integrate velocity and position
      this.vx += ax * dt; this.vy += ay * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
    }
    // Chute opening animation and auto-deploy
    if (this.chuteDeployed) this.chuteOpen = Math.min(1, this.chuteOpen + dt / 1.15);
    else if (this.hasChute && this.airborne && !this.inCinderSOI && alt < 900 && alt > 20 && this.vy < 0 && speed < 800) {
      this.deployChute(false);
    }
    // Landing checks
    var newAlt = this.altitude();
    var rel2 = this.relativeToMoon();
    this.inCinderSOI = rel2.dist < C.MOON_SOI;
    if (this.airborne && !this.landed && !this.crashed) {
      if (this.inCinderSOI && rel2.alt <= 0) {
        var rhatx2 = rel2.x / rel2.dist, rhaty2 = rel2.y / rel2.dist;
        var relRad = rel2.vx * rhatx2 + rel2.vy * rhaty2;
        if (relRad < 0) {
          this.lastImpact = rel2.speed;
          if (rel2.speed < 8 && this.crew > 0) {
            this.landed = true; this.active = false; this.landedOn = "cinder"; this.flagPlanted = true;
            this.angle = wrap(Math.atan2(rhatx2, rhaty2)); this.omega = 0;
            this.result = "cinder_landed"; this.events.push({ type: "landed", on: "cinder", speed: rel2.speed });
          } else if (rel2.speed < 8) {
            this.landed = true; this.active = false; this.landedOn = "cinder"; this.result = "probe_landed";
            this.events.push({ type: "landed", on: "cinder", speed: rel2.speed, uncrewed: true });
          } else {
            this.crashed = true; this.active = false; this.landedOn = "cinder"; this.result = "crashed";
            this.events.push({ type: "crashed", on: "cinder", speed: rel2.speed });
          }
        }
      } else if (!this.inCinderSOI && newAlt <= 0) {
        var r2 = len(this.x, this.y) || 1;
        var radV = (this.vx * this.x + this.vy * this.y) / r2;
        if (radV < 0) {
          var impact = len(this.vx, this.vy);
          this.lastImpact = impact;
          if (impact < 10) {
            this.landed = true; this.active = false; this.landedOn = "verdant"; this.result = "recovered";
            this.angle = wrap(Math.atan2(this.x / r2, this.y / r2)); this.omega = 0;
            this.events.push({ type: "landed", on: "verdant", speed: impact });
          } else {
            this.crashed = true; this.active = false; this.landedOn = "verdant"; this.result = "crashed";
            this.events.push({ type: "crashed", on: "verdant", speed: impact });
          }
        }
      }
    }
    if (newAlt > this.maxAlt) this.maxAlt = newAlt;
    if (speed > this.maxSpeed) this.maxSpeed = speed;
    if (this.warp > 1 && !this.canWarp()) this.warp = 1;
    if (this.chuteDeployed && this.warp > 5) this.warp = 5;
    if (this.landingAssist && this.warp > 50) this.warp = 50;
  };

  SLSim.prototype.advance = function (realDt) {
    if (!this.active) return;
    realDt = clamp(realDt, 0, 0.1);
    if (this.warp > 1 && this.canWarp()) {
      var total = realDt * this.warp, guard = 0;
      while (total > 0.0001 && this.active && guard++ < 400) {
        var st = Math.min(total, 0.25);
        this.step(st);
        total -= st;
      }
      this.accumulator = 0;
      return;
    }
    this.accumulator += realDt;
    var steps = 0;
    while (this.accumulator >= FIXED && steps < 14 && this.active) {
      this.step(FIXED); this.accumulator -= FIXED; steps++;
    }
    if (this.accumulator > FIXED * 14) this.accumulator = 0;
  };

  SLSim.prototype.canWarp = function () {
    if (!this.active || this.landed || this.crashed || this.throttle > 0.001) return false;
    if (this.landingAssist) return this.inCinderSOI && this.relativeToMoon().alt > 120;
    if (this.inCinderSOI) return this.relativeToMoon().alt > 12000;
    if (this.chuteDeployed) return this.altitude() > 90;
    return this.altitude() > C.ATMO;
  };

  SLSim.prototype.cycleWarp = function (dir) {
    var factors = [1, 5, 50, 500], i = factors.indexOf(this.warp);
    if (i < 0) i = 0;
    var maxI = this.landingAssist ? 2 : (this.chuteDeployed ? 1 : factors.length - 1);
    var ni = clamp(i + dir, 0, maxI);
    if (ni > 0 && !this.canWarp()) ni = 0;
    this.warp = factors[ni];
    return this.warp;
  };

  SLSim.prototype.remainingFuel = function () {
    var f = 0, i;
    for (i = this.stageIndex; i < this.stages.length; i++) f += this.stageFuel[i];
    for (i = 0; i < this.boosters.length; i++) if (this.boosters[i].alive) f += this.boosters[i].fuel;
    return f;
  };

  SLSim.prototype.deltaVRemaining = function () {
    var m = this.mass(), dv = 0;
    for (var i = this.stageIndex; i < this.stages.length; i++) {
      var s = this.stages[i];
      var f = this.stageFuel[i], th = s.thrust, ispSum = s.thrust > 0 ? s.thrust / s.isp : 0, dry = s.dry;
      if (i === this.stageIndex) {
        for (var b = 0; b < this.boosters.length; b++) if (this.boosters[b].alive) {
          var bo = this.boosters[b]; f += bo.fuel; th += bo.thrust; ispSum += bo.thrust / bo.isp; dry += bo.dry;
        }
      }
      var isp = th > 0 ? th / ispSum : 0;
      var m1 = m - f * 1000;
      if (f > 0 && th > 0 && m1 > 1) dv += isp * C.G0 * Math.log(m / m1);
      m = m1 - dry * 1000;
      if (m < 1) m = 1;
    }
    return dv;
  };

  SLSim.prototype.elements = function (body) {
    var rx, ry, vx, vy, mu, radius;
    if (body === "cinder") {
      var rel = this.relativeToMoon();
      rx = rel.x; ry = rel.y; vx = rel.vx; vy = rel.vy; mu = C.MOON_MU; radius = C.MOON_R;
    } else {
      rx = this.x; ry = this.y; vx = this.vx; vy = this.vy; mu = C.MU; radius = C.R;
    }
    var r = len(rx, ry) || 1, v2 = vx * vx + vy * vy;
    var h = rx * vy - ry * vx;
    var rv = rx * vx + ry * vy;
    var ex = ((v2 - mu / r) * rx - rv * vx) / mu;
    var ey = ((v2 - mu / r) * ry - rv * vy) / mu;
    var e = len(ex, ey);
    var energy = v2 / 2 - mu / r;
    var a = Math.abs(energy) > 1e-12 ? -mu / (2 * energy) : Infinity;
    var apo, pe;
    if (energy < 0) { apo = a * (1 + e) - radius; pe = a * (1 - e) - radius; }
    else { apo = Infinity; pe = a * (1 - e) - radius; }
    var period = energy < 0 ? 2 * Math.PI * Math.sqrt(Math.pow(a, 3) / mu) : Infinity;
    return { e: e, a: a, apo: apo, pe: pe, period: period, escape: energy >= 0, argPeri: Math.atan2(ey, ex), energy: energy, r: r, h: h };
  };

  SLSim.prototype.setFuel = function (stageIdx, frac) {
    frac = clamp(frac, 0, 1);
    if (stageIdx === "boosters" || stageIdx === "all") {
      for (var b = 0; b < this.boosters.length; b++) this.boosters[b].fuel = this.boosters[b].fuelMax * frac;
    }
    if (stageIdx === "all") {
      for (var i = 0; i < this.stageFuel.length; i++) this.stageFuel[i] = this.stageFuelMax[i] * frac;
      return true;
    }
    if (typeof stageIdx === "number" && stageIdx >= 0 && stageIdx < this.stageFuel.length) {
      this.stageFuel[stageIdx] = this.stageFuelMax[stageIdx] * frac; return true;
    }
    return false;
  };

  SLSim.prototype.summary = function () {
    var alt = this.altitude(), sp = this.speed(), rel = this.relativeToMoon();
    var body = this.inCinderSOI ? "cinder" : "verdant";
    var el = this.elements(body);
    var info = this.engineInfo();
    return {
      x: this.x, y: this.y, vx: this.vx, vy: this.vy, angle: this.angle, omega: this.omega,
      alt: alt, speed: sp, vs: (this.vx * this.x + this.vy * this.y) / (len(this.x, this.y) || 1),
      apo: el.apo, pe: el.pe, ecc: el.e, escape: el.escape, period: el.period, body: body,
      inCinderSOI: this.inCinderSOI, relAlt: rel.alt, relSpeed: rel.speed,
      throttle: this.throttle, sasOn: this.sasOn, warp: this.warp, autoStage: this.autoStage,
      stageIndex: this.stageIndex, stageCount: this.stages.length, stageFuel: this.stageFuel.slice(),
      stageFuelMax: this.stageFuelMax.slice(), boosters: this.boosters.map(function (b) { return { alive: b.alive, fuel: b.fuel, fuelMax: b.fuelMax }; }),
      fuelRemaining: this.remainingFuel(), dvRemaining: this.deltaVRemaining(),
      thrust: info.thrust, mass: this.mass(), gForce: info.thrust > 0 && this.throttle > 0 ? (info.thrust * 1000 * this.throttle / this.mass()) / C.G0 : 0,
      chuteDeployed: this.chuteDeployed, chuteOpen: this.chuteOpen, landingAssist: this.landingAssist, assistActive: this.assistActive,
      active: this.active, landed: this.landed, crashed: this.crashed, airborne: this.airborne, result: this.result, landedOn: this.landedOn,
      flagPlanted: this.flagPlanted, missionTime: this.missionTime, maxAlt: this.maxAlt, maxSpeed: this.maxSpeed,
      orbitHold: this.orbitHold, crew: this.crew, hasChute: this.hasChute, lastImpact: this.lastImpact
    };
  };

  var API = { SLSim: SLSim, FIXED: FIXED, clamp: clamp, wrap: wrap, len: len };
  if (typeof window !== "undefined") window.SLPhysics = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})();

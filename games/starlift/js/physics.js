/* Starlift Program — 2D orbital flight simulation with five bodies, EVA, docking and maneuver nodes. Original code.
   Units: metres, seconds, kilograms, newtons. Verdant is at (0,0); the pad is at (0,R). */
(function () {
  "use strict";
  var D = (typeof window !== "undefined" && window.SLData) || (typeof require !== "undefined" ? require("./data.js") : null);
  var C = D.CONST, PARTS = D.PARTS, BODIES = D.BODIES, BODY = D.BODY;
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
    var self = this;
    this.crew = this.design.stack.reduce(function (a, q) { var p = PARTS[q.id]; return a + (p && p.crew ? p.crew : 0); }, 0);
    this.crewCap = this.crew;
    this.hasChute = this.design.stack.some(function (q) { return q.id === "chute"; });
    this.fins = this.design.radials.filter(function (q) { return q.id === "fin"; }).length;
    this.stackCount = this.design.stack.length;
    this.partsList = this.design.stack.concat(this.design.radials);
    this.hasDock = this.partsList.some(function (q) { var p = PARTS[q.id]; return p && p.docking; });
    this.hasRcs = this.partsList.some(function (q) { var p = PARTS[q.id]; return p && p.rcs; });
    this.hasAntenna = this.partsList.some(function (q) { var p = PARTS[q.id]; return p && p.antenna; });
    this.hasHeatShield = this.partsList.some(function (q) { var p = PARTS[q.id]; return p && p.heatShield; });
    this.hasLegs = this.partsList.some(function (q) { var p = PARTS[q.id]; return p && p.legs; });
    this.hasRover = this.partsList.some(function (q) { var p = PARTS[q.id]; return p && p.rover; });
    this.hasLadder = this.partsList.some(function (q) { var p = PARTS[q.id]; return p && p.ladder; });
    this.wingCount = this.design.radials.filter(function (q) { var p = PARTS[q.id]; return p && p.wing; }).length;
    this.fairingCount = this.design.stack.filter(function (q) { var p = PARTS[q.id]; return p && p.fairing; }).length;
    this.ablatorMax = 0;
    this.partsList.forEach(function (q) { var p = PARTS[q.id]; if (p && p.ablator) self.ablatorMax += p.ablator; });
    this.stageJet = this.stages.map(function (st) {
      var jt = 0, ji = 0;
      for (var k = 0; k < st.parts.length; k++) { var p = PARTS[st.parts[k].id]; if (p && p.airBreathing) { jt += p.thrust || 0; ji += (p.thrust || 0) / (p.isp || 1); } }
      return { t: jt, i: ji };
    });
    var sci = [];
    this.partsList.forEach(function (q) { var p = PARTS[q.id]; if (p && p.science) sci.push(p.science); });
    this.scienceParts = sci;
    this.ecMax = 40;
    this.solarGen = 0;
    this.partsList.forEach(function (q) { var p = PARTS[q.id]; if (p && p.ec) self.ecMax += p.ec; if (p && p.gen) self.solarGen += p.gen; });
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
    this.orbitHoldBy = {};
    this.inCinderSOI = false; this.body = "verdant"; this.landingAssist = false; this.assistActive = false;
    this.rotInput = 0; this.accumulator = 0; this.events = [];
    this.lastImpact = 0; this.liftoffTime = -1;
    this.moonPos = this.moonPosition(0);
    this.moonVel = this.moonVelocity(0);
    this.visited = {}; this.flags = []; this.eva = null; this.evaSpace = false; this.evaBodies = {};
    this.docked = false; this.heat = 0; this.charge = this.ecMax; this.chargeMax = this.ecMax;
    this.ablator = this.ablatorMax || 0; this.rov = null;
    this.scienceData = []; this.scienceRuns = {}; this.node = null; this.landedEvent = null;
    this.landAngle = 0; this.recoveredScience = null; this.surfaceSampleDone = false;
  };

  /* ---------------------------------------------------------- bodies */
  SLSim.prototype.moonPosition = function (t) { return D.bodyPos("cinder", t || 0); };
  SLSim.prototype.moonVelocity = function (t) { return D.bodyVel("cinder", t || 0); };
  SLSim.prototype.soiBody = function () {
    var best = "verdant", bestRatio = 1;
    for (var i = 1; i < BODIES.length; i++) {
      var b = BODIES[i], p = D.bodyPos(b, this.missionTime);
      var d = len(this.x - p.x, this.y - p.y);
      var ratio = d / b.soi;
      if (ratio < 1 && ratio < bestRatio) { bestRatio = ratio; best = b.id; }
    }
    return best;
  };
  SLSim.prototype.bodyObj = function () { return BODY[this.body] || BODY.verdant; };
  SLSim.prototype.relativeToBody = function (id) {
    var b = BODY[id || this.body] || BODY.verdant;
    var mp = D.bodyPos(b, this.missionTime), mv = D.bodyVel(b, this.missionTime);
    var rx = this.x - mp.x, ry = this.y - mp.y, rvx = this.vx - mv.x, rvy = this.vy - mv.y;
    var d = len(rx, ry);
    return { x: rx, y: ry, vx: rvx, vy: rvy, dist: d, alt: d - b.radius, speed: len(rvx, rvy), mx: mp.x, my: mp.y, mvx: mv.x, mvy: mv.y, body: b };
  };
  SLSim.prototype.relativeToMoon = function () { return this.relativeToBody("cinder"); };
  SLSim.prototype.stationPosition = function (t) {
    var a = C.STATION_ANGLE0 + C.STATION_OMEGA * (t || 0);
    return { x: Math.cos(a) * C.STATION_R, y: Math.sin(a) * C.STATION_R };
  };
  SLSim.prototype.stationRelative = function () {
    var sp = this.stationPosition(this.missionTime);
    var v = C.STATION_R * C.STATION_OMEGA, a = C.STATION_ANGLE0 + C.STATION_OMEGA * this.missionTime;
    var svx = -Math.sin(a) * v, svy = Math.cos(a) * v;
    var rx = this.x - sp.x, ry = this.y - sp.y, rvx = this.vx - svx, rvy = this.vy - svy;
    return { x: rx, y: ry, dist: len(rx, ry), relSpeed: len(rvx, rvy), sx: sp.x, sy: sp.y };
  };
  SLSim.prototype.altitude = function () { return len(this.x, this.y) - C.R; };
  SLSim.prototype.relAltitude = function () {
    if (this.body === "verdant") return this.altitude();
    var rel = this.relativeToBody(this.body); return rel.alt;
  };
  SLSim.prototype.relSpeed = function () {
    if (this.body === "verdant") return this.speed();
    return this.relativeToBody(this.body).speed;
  };
  SLSim.prototype.speed = function () { return len(this.vx, this.vy); };
  SLSim.prototype.radialSpeed = function () {
    var rel = this.relativeToBody(this.body);
    return rel.dist > 0 ? (rel.vx * rel.x + rel.vy * rel.y) / rel.dist : 0;
  };

  /* ---------------------------------------------------------- engines and fuel */
  SLSim.prototype.mass = function () {
    var m = 0, i;
    for (i = this.stageIndex; i < this.stages.length; i++) m += this.stages[i].dry + this.stageFuel[i];
    for (i = 0; i < this.boosters.length; i++) if (this.boosters[i].alive) m += this.boosters[i].dry + this.boosters[i].fuel;
    return m * 1000;
  };
  SLSim.prototype.engineInfo = function () {
    var core = this.stages[this.stageIndex];
    var sj = (this.stageJet && this.stageJet[this.stageIndex]) || { t: 0, i: 0 };
    /* air-breathing engines (Zephyr jet) only push inside an atmosphere below 22 km */
    var jetOn = sj.t > 0 && this.airborne && !this.landed && this.bodyObj().atmo > 0 && this.relAltitude() < 22000;
    var rawT = core ? core.thrust : 0, rawI = core && core.thrust > 0 ? core.thrust / core.isp : 0;
    var coreT = rawT, coreI = rawI;
    if (sj.t > 0 && !jetOn) { coreT = Math.max(0, rawT - sj.t); coreI = Math.max(0, rawI - sj.i); }
    var coreOn = !!(core && coreT > 0.001 && this.stageFuel[this.stageIndex] > 0.00001);
    var coreThrust = coreOn ? coreT : 0;
    var coreIsp = coreOn && coreI > 0 ? coreT / coreI : 0;
    var bThrust = 0, bIspSum = 0, bAlive = 0;
    for (var i = 0; i < this.boosters.length; i++) {
      var b = this.boosters[i];
      if (b.alive && b.fuel > 0.00001) { bThrust += b.thrust; bIspSum += b.thrust / b.isp; bAlive++; }
    }
    var thrust = coreThrust + bThrust;
    var isp = thrust > 0 ? thrust / ((coreOn ? coreThrust / coreIsp : 0) + bIspSum) : 0;
    return { coreOn: coreOn, coreThrust: coreThrust, coreIsp: coreIsp, boosterThrust: bThrust, boosterAlive: bAlive, thrust: thrust, isp: isp };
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
    if (!this.active || this.crashed || this.landed) return false;
    for (var i = 0; i < this.boosters.length; i++) if (this.boosters[i].alive) { this.dropBoosters(); return true; }
    return this.advanceStage();
  };
  SLSim.prototype.deployChute = function (manual) {
    if (this.chuteDeployed || !this.hasChute || this.crashed || !this.active) return false;
    var b = this.bodyObj();
    if (!b.atmo) return false;
    var alt = this.relAltitude(), sp = this.relSpeed();
    if (alt > (manual ? 3500 : 1100) || alt < 0) return false;
    if (sp > (manual ? 2600 : 2200)) return false;
    if (!manual && this.radialSpeed() > 0) return false;
    this.chuteDeployed = true;
    this.events.push({ type: "chute" });
    return true;
  };
  SLSim.prototype.holdBoosters = function (hold) {
    for (var i = 0; i < this.boosters.length; i++) this.boosters[i].held = !!hold;
  };
  SLSim.prototype.burnFuel = function (dt, throttle) {
    var info = this.engineInfo();
    if (throttle <= 0 || info.thrust <= 0) return 0;
    if (info.coreOn) {
      var mdotCore = (info.coreThrust * 1000) / (info.coreIsp * C.G0) * throttle;
      this.stageFuel[this.stageIndex] = Math.max(0, this.stageFuel[this.stageIndex] - mdotCore * dt / 1000);
    }
    for (var i = 0; i < this.boosters.length; i++) {
      var b = this.boosters[i];
      if (b.alive && b.fuel > 0.00001 && !b.held) {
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

  /* ---------------------------------------------------------- physics step */
  SLSim.prototype.gravityAt = function (x, y, t, skipBody) {
    var ax = 0, ay = 0, i;
    var r = len(x, y) || 1;
    var gP = C.MU / (r * r);
    ax += -x / r * gP; ay += -y / r * gP;
    for (i = 1; i < BODIES.length; i++) {
      var b = BODIES[i]; if (b.id === skipBody) continue;
      var p = D.bodyPos(b, t), dx = x - p.x, dy = y - p.y, d = len(dx, dy);
      if (d < 1) continue;
      if (d < b.soi) { var gM = b.mu / (d * d); ax += -dx / d * gM; ay += -dy / d * gM; }
    }
    return { x: ax, y: ay };
  };

  SLSim.prototype.step = function (dt) {
    if (!this.active) return;
    this.missionTime += dt;
    this.body = this.soiBody();
    this.inCinderSOI = this.body === "cinder";
    var b = this.bodyObj();
    var bp = D.bodyPos(b, this.missionTime), bv = D.bodyVel(b, this.missionTime);
    this.moonPos = D.bodyPos("cinder", this.missionTime); this.moonVel = D.bodyVel("cinder", this.missionTime);
    // charge and solar
    this.charge = Math.min(this.ecMax, this.charge + this.solarGen * dt - 0.15 * dt);
    if (this.charge < 0) this.charge = 0;

    // EVA cadet update always runs while on a spacewalk
    if (this.eva) this.stepEva(dt, b);

    if (this.landed) {
      var la = this.landAngle;
      this.x = bp.x + Math.sin(la) * b.radius; this.y = bp.y + Math.cos(la) * b.radius;
      this.vx = bv.x; this.vy = bv.y; this.angle = la; this.omega = 0; this.throttle = 0;
      this.assistActive = false;
      if (this.rov) this.stepRover(dt);
      this.checkDock();
      return;
    }

    var rel = this.relativeToBody(this.body);
    var alt = rel.alt;
    if (this.visited[this.body] == null) { this.visited[this.body] = true; if (this.body !== "verdant" && this.airborne) this.events.push({ type: "enterSOI", body: this.body }); }
    var mass = this.mass();
    var info = this.engineInfo();
    var thrustN = 0;
    var throttle = this.eva ? 0 : this.throttle;
    if (throttle > 0 && info.thrust > 0) thrustN = this.burnFuel(dt, throttle);
    this.autoStageCheck();
    // Engine thrust
    var ax = 0, ay = 0;
    if (thrustN > 0) {
      var dirx = Math.sin(this.angle), diry = Math.cos(this.angle);
      ax += dirx * thrustN / mass; ay += diry * thrustN / mass;
    }
    // Gravity: Verdant plus the body whose sphere we are in
    var r = len(this.x, this.y) || 1;
    var gP = C.MU / (r * r);
    ax += -this.x / r * gP; ay += -this.y / r * gP;
    if (this.body !== "verdant") {
      var gM = b.mu / (rel.dist * rel.dist);
      ax += -rel.x / rel.dist * gM; ay += -rel.y / rel.dist * gM;
      /* a moon of another planet: keep the parent planet's pull (Verdant's pull is already added above) */
      var parB = b.parent && b.parent !== "verdant" ? BODY[b.parent] : null;
      if (parB) {
        var parP = D.bodyPos(parB, this.missionTime), pdx = this.x - parP.x, pdy = this.y - parP.y, pd = len(pdx, pdy) || 1;
        var gPar = parB.mu / (pd * pd);
        ax += -pdx / pd * gPar; ay += -pdy / pd * gPar;
      }
    }
    // Atmosphere drag on the current body
    var speed = len(this.vx, this.vy);
    var inAtmo = b.atmo > 0 && alt < b.atmo && alt > -40;
    if (inAtmo) {
      var rho = b.rho0 * Math.exp(-Math.max(alt, 0) / b.scaleH);
      var CdA = 0.22 + 0.012 * this.stackCount + 0.035 * this.fins + 0.02 * (this.wingCount || 0) - 0.06 * (this.fairingCount || 0);
      if (CdA < 0.1) CdA = 0.1;
      if (this.chuteOpen > 0) CdA += 0.32 * mass * this.chuteOpen;
      if (speed > 0.01) {
        var dragN = 0.5 * rho * speed * speed * CdA;
        var dragAcc = dragN / mass;
        ax += -this.vx / speed * dragAcc; ay += -this.vy / speed * dragAcc;
        /* wings: pitch up against the flight path to trade speed for lift */
        if (this.wingCount > 0 && speed > 25) {
          var aoa = clamp(wrap(Math.atan2(this.vx, this.vy) - this.angle), -0.5, 0.5);
          var liftA = 0.000016 * this.wingCount * rho * speed * speed * aoa;
          ax += -(this.vy / speed) * liftA; ay += (this.vx / speed) * liftA;
        }
      }
      // Re-entry heating and ablator
      var relSp = rel.speed;
      var dense = clamp(1 - alt / b.atmo, 0, 1);
      var heatRate = dense * Math.pow(relSp / 2600, 3) * (b.id === "ember" ? 1.6 : 1);
      if (relSp > 1400) {
        var dh = heatRate * dt * 0.45;
        if (dh > 0 && this.heat <= 0.15 && this.heat + dh > 0.15) this.events.push({ type: "reentry" });
        this.heat = Math.min(2, this.heat + dh);
        if (this.ablatorMax > 0 && this.ablator > 0 && this.heat > 0.1) this.ablator = Math.max(0, this.ablator - heatRate * dt * 2.2);
      } else this.heat = Math.max(0, this.heat - dt * 0.25);
      var burnSpeed = b.id === "ember" ? 2100 : 3000;
      if (this.heat > 1 && relSp > burnSpeed && this.ablator <= 0) {
        this.crashed = true; this.active = false; this.landedOn = this.body; this.result = "burned";
        this.events.push({ type: "crashed", on: this.body, speed: relSp, burned: true });
        return;
      }
    } else if (this.heat > 0) this.heat = Math.max(0, this.heat - dt * 0.3);

    // Landing assist near any airless or thin-air body below 900 m
    this.assistActive = false;
    var uprightTarget = null;
    if (this.landingAssist && this.body !== "verdant" && this.airborne && !this.crashed) {
      var rhatx = rel.x / rel.dist, rhaty = rel.y / rel.dist;
      if (rel.alt < 900) uprightTarget = Math.atan2(rhatx, rhaty);
      var tanx = -rhaty, tany = rhatx;
      var vr = rel.vx * rhatx + rel.vy * rhaty;
      var vt = rel.vx * tanx + rel.vy * tany;
      /* descent rate follows a braking curve from the stage's own thrust; the assist never thrusts downward and only brakes */
      var aMaxNow = info.thrust > 0 ? (info.thrust * 1000 / mass) : 0;
      var gRad = rel.dist > 1 ? b.mu / (rel.dist * rel.dist) : 0;
      var safeV = Math.sqrt(Math.max(0, 2 * aMaxNow * 0.5 * Math.max(0, rel.alt - 12)));
      var wantR = -clamp(safeV * 0.64, 1.6, 340), wantT = 0;
      var aRx = (wantR - vr) * 3.4 + gRad;
      if (aRx < 0) aRx = 0;
      var aTx = (wantT - vt) * 2.2;
      var desx = rhatx * aRx + tanx * aTx, desy = rhaty * aRx + tany * aTx;
      var maxA = info.thrust > 0 ? (info.thrust * 1000 / mass) * 0.92 : 0;
      var dm = len(desx, desy);
      if (dm > maxA && dm > 0) { desx *= maxA / dm; desy *= maxA / dm; }
      /* only burn what the guidance asks for: no fuel is spent when the ship is coasting or hovering */
      var demand = maxA > 0 ? clamp(dm / maxA, 0, 1) : 0;
      if (demand > 0.01 && info.thrust > 0 && this.remainingFuel() > 0.00001) {
        this.burnFuel(dt, Math.min(1, demand * 1.06));
        ax += desx; ay += desy;
        this.assistActive = true;
      }
    }

    // Attitude control
    if (!this.airborne) {
      this.omega = 0; this.angle = 0;
      var thrustAcc0 = thrustN > 0 ? thrustN / mass : 0;
      if (thrustAcc0 > gP + 0.05) {
        this.airborne = true; this.liftoffTime = this.missionTime;
        this.events.push({ type: "liftoff" });
        this.vy += (thrustAcc0 - gP) * dt;
        this.y += this.vy * dt;
      } else {
        this.x = 0; this.y = C.R; this.vx = 0; this.vy = 0;
      }
    } else {
      var alpha = 0;
      var spd = speed;
      if (this.eva) {
        // ship holds attitude during EVA
        alpha = -3.0 * this.omega;
      } else if (this.rotInput !== 0) {
        alpha = this.rotInput * 2.2;
      } else if (uprightTarget !== null) {
        alpha = 4.5 * wrap(uprightTarget - this.angle) - 3.2 * this.omega;
      } else if (this.sasOn) {
        var target = spd > 8 ? Math.atan2(this.vx, this.vy) : 0;
        var err = wrap(target - this.angle);
        alpha = 2.6 * err - 2.3 * this.omega;
      }
      if (inAtmo && spd > 35) {
        var aerr = wrap(Math.atan2(this.vx, this.vy) - this.angle);
        alpha += (0.22 + 0.14 * this.fins) * aerr * clamp(spd / 300, 0, 1.6);
      }
      alpha -= 0.35 * this.omega;
      this.omega = clamp(this.omega + alpha * dt, -1.5, 1.5);
      this.angle = wrap(this.angle + this.omega * dt);
      this.vx += ax * dt; this.vy += ay * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
    }
    // Chute opening animation and auto-deploy
    if (this.chuteDeployed) this.chuteOpen = Math.min(1, this.chuteOpen + dt / 1.15);
    else if (this.hasChute && this.airborne && b.atmo > 0 && this.body === "verdant" && alt < 1100 && alt > 20 && rel.vy < 0 && rel.speed < 2200) {
      this.deployChute(false);
    }
    // Landing and crash checks
    var rel2 = this.relativeToBody(this.body);
    if (this.airborne && this.active) {
      if (b.landable && rel2.alt <= 0) {
        var rhatx2 = rel2.x / rel2.dist, rhaty2 = rel2.y / rel2.dist;
        var relRad = rel2.vx * rhatx2 + rel2.vy * rhaty2;
        if (relRad < 0) {
          this.lastImpact = rel2.speed;
          if (rel2.speed < b.landMax) {
            this.landed = true; this.airborne = false; this.landedOn = this.body;
            this.landAngle = Math.atan2(rhatx2, rhaty2);
            this.angle = this.landAngle; this.omega = 0; this.vx = bv.x; this.vy = bv.y;
            this.x = bp.x + rhatx2 * b.radius; this.y = bp.y + rhaty2 * b.radius;
            this.throttle = 0;
            if (this.crew > 0) this.flagPlanted = true;
            this.result = this.body === "verdant" ? "recovered" : (this.crew > 0 ? "landed_" + this.body : "probe_landed_" + this.body);
            this.landedEvent = { on: this.body, speed: rel2.speed, uncrewed: this.crew <= 0, crewed: this.crew > 0 };
            this.events.push({ type: "landed", on: this.body, speed: rel2.speed, uncrewed: this.crew <= 0 });
          } else {
            this.crashed = true; this.active = false; this.landedOn = this.body; this.result = "crashed";
            this.landedEvent = { on: this.body, speed: rel2.speed, crashed: true };
            this.events.push({ type: "crashed", on: this.body, speed: rel2.speed });
          }
        }
      } else if (!b.landable && rel2.dist < b.radius * 1.12) {
        this.crashed = true; this.active = false; this.landedOn = this.body; this.result = "crashed";
        this.landedEvent = { on: this.body, speed: rel2.speed, crashed: true };
        this.events.push({ type: "crashed", on: this.body, speed: rel2.speed });
      }
    }
    // Orbit holding per body (coasting without thrust)
    if (this.orbitHoldBy == null) this.orbitHoldBy = {};
    if (this.airborne && !this.crashed) {
      var el = this.elements(this.body);
      var minPe = this.body === "verdant" ? 70000 : BODY[this.body].radius * 0.22;
      var reason = this.body === "verdant" ? (!el.escape && el.pe >= 70000 && el.apo >= 70000) : (!el.escape && el.pe >= minPe);
      if (reason && throttle <= 0.001 && !this.landingAssist) this.orbitHoldBy[this.body] = (this.orbitHoldBy[this.body] || 0) + dt;
      else if (throttle > 0.02) this.orbitHoldBy[this.body] = 0;
      this.orbitHold = this.orbitHoldBy.verdant || 0;
    }
    this.checkDock();
    var newAlt = alt;
    if (newAlt > this.maxAlt) this.maxAlt = newAlt;
    if (speed > this.maxSpeed) this.maxSpeed = speed;
    if (this.warp > 1 && !this.canWarp()) this.warp = 1;
    if (this.chuteDeployed && this.warp > 5) this.warp = 5;
    if (this.landingAssist && this.warp > 50) this.warp = 50;
    if (this.heat > 0.4 && this.warp > 5) this.warp = 5;
  };

  SLSim.prototype.checkDock = function () {
    if (this.docked || !this.hasDock || !this.airborne) return;
    var sr = this.stationRelative();
    if (sr.dist < 65 && sr.relSpeed < 6.5) {
      this.docked = true;
      this.events.push({ type: "docked", speed: sr.relSpeed });
    }
  };

  /* ---------------------------------------------------------- EVA */
  SLSim.prototype.startEva = function () {
    if (this.eva || this.crew <= 0 || !this.active || this.crashed) return false;
    var b = this.bodyObj();
    var rel = this.relativeToBody(this.body);
    var rhatx = rel.x / rel.dist, rhaty = rel.y / rel.dist;
    if (this.landed) {
      this.eva = {
        body: this.body, rx: rhatx * b.radius + (-rhaty) * 3.2, ry: rhaty * b.radius + rhatx * 3.2,
        vx: 0, vy: 0, prop: 25, onGround: true, ax: 0, ay: 0, facing: 0
      };
    } else {
      this.eva = {
        body: this.body, rx: rel.x + rhatx * 16, ry: rel.y + rhaty * 16,
        vx: rel.vx - rhaty * 1.5, vy: rel.vy + rhatx * 1.5,
        prop: 25, onGround: false, ax: 0, ay: 0, facing: 0
      };
    }
    if (!this.landed) { this.evaSpace = true; }
    if (this.landed && this.body !== "verdant") this.evaBodies[this.body] = true;
    this.events.push({ type: "eva", body: this.body });
    return true;
  };
  SLSim.prototype.evaDistance = function () {
    if (!this.eva) return 0;
    var b = BODY[this.eva.body], bp = D.bodyPos(b, this.missionTime), bv = D.bodyVel(b, this.missionTime);
    return len((this.x - bp.x) - this.eva.rx, (this.y - bp.y) - this.eva.ry);
  };
  SLSim.prototype.boardEva = function (force) {
    if (!this.eva) return false;
    var ladderWalk = !!(this.hasLadder && this.eva.onGround && this.eva.body === this.body);
    if (!force && this.evaDistance() > 30 && !ladderWalk) return false;
    if (this.eva.onGround && this.body !== this.eva.body) return false;
    this.eva = null; this.events.push({ type: "boarded" });
    return true;
  };
  SLSim.prototype.stepEva = function (dt, shipBody) {
    var ev = this.eva, b = BODY[ev.body];
    var bp = D.bodyPos(b, this.missionTime), bv = D.bodyVel(b, this.missionTime);
    var d = len(ev.rx, ev.ry) || 1;
    var mu = b.mu;
    if (ev.ax || ev.ay) {
      var mag = len(ev.ax, ev.ay);
      if (ev.prop > 0) {
        ev.vx += ev.ax * dt; ev.vy += ev.ay * dt;
        if (!ev.onGround) ev.prop = Math.max(0, ev.prop - mag * dt);
      }
    }
    // gravity of the cadet's body
    ev.vx += -ev.rx / d * mu / (d * d) * dt; ev.vy += -ev.ry / d * mu / (d * d) * dt;
    ev.rx += ev.vx * dt; ev.ry += ev.vy * dt;
    d = len(ev.rx, ev.ry) || 1;
    if (d <= b.radius) {
      // stand on the surface: remove the radial velocity, keep tangential walking
      var nx = ev.rx / d, ny = ev.ry / d, tx = -ny, ty = nx;
      var vt = ev.vx * tx + ev.vy * ty;
      vt *= Math.exp(-6 * dt);
      if (ev.onGround) { vt += (ev.ax * tx + ev.ay * ty) * dt; }
      ev.vx = tx * vt; ev.vy = ty * vt;
      ev.rx = nx * b.radius; ev.ry = ny * b.radius;
      ev.onGround = true;
    } else {
      if (d > b.radius + 1.5) ev.onGround = false;
    }
    // tether to ship if too far
    var sx = this.x - bp.x, sy = this.y - bp.y;
    var dx = ev.rx - sx, dy = ev.ry - sy, sd = len(dx, dy);
    if (!isFinite(sd)) sd = 0;
    if (sd > 140) {
      var k = 140 / sd;
      ev.rx = sx + dx * k; ev.ry = sy + dy * k;
      var nx2 = dx / sd, ny2 = dy / sd;
      var vr = ev.vx * nx2 + ev.vy * ny2;
      if (vr > 0) { ev.vx -= nx2 * vr; ev.vy -= ny2 * vr; }
    }
    if (ev.onGround && b.id !== "verdant") this.evaBodies[b.id] = true;
  };
  SLSim.prototype.evaWorld = function () {
    if (!this.eva) return null;
    var ev = this.eva, b = BODY[ev.body], bp = D.bodyPos(b, this.missionTime), bv = D.bodyVel(b, this.missionTime);
    return { x: bp.x + ev.rx, y: bp.y + ev.ry, vx: ev.vx + bv.x, vy: ev.vy + bv.y, onGround: ev.onGround, prop: ev.prop, body: ev.body };
  };
  /* ---------------------------------------------------------- rover */
  SLSim.prototype.canDeployRover = function () {
    return !!(this.hasRover && !this.rov && this.landed && !this.crashed && this.active);
  };
  SLSim.prototype.deployRover = function () {
    if (!this.canDeployRover()) return false;
    this.rov = { body: this.body, ang: wrap(this.landAngle + 0.03), rv: 0, drive: 0, odo: 0, battery: 100, head: this.landAngle, wheel: 0 };
    this.events.push({ type: "rover" });
    return true;
  };
  SLSim.prototype.recallRover = function () {
    if (!this.rov) return false;
    this.rov = null; this.events.push({ type: "roverStow" });
    return true;
  };
  SLSim.prototype.stepRover = function (dt) {
    var r = this.rov; if (!r) return;
    var b = BODY[r.body] || BODY.verdant;
    var drive = clamp(r.drive || 0, -1, 1);
    var power = r.battery > 0.01 ? 1 : 0;
    if (drive !== 0 && power) r.battery = Math.max(0, r.battery - (0.05 + 0.22 * Math.abs(drive)) * dt);
    else r.battery = Math.min(100, r.battery + 0.55 * dt);
    var maxV = 10 + Math.min(12, b.g * 2);
    var accel = drive !== 0 && power ? drive * (5 + Math.min(7, b.g)) : 0;
    r.rv += accel * dt;
    if (drive === 0 && power) r.rv *= Math.exp(-1.4 * dt);
    if (!power) r.rv *= Math.exp(-0.5 * dt);
    r.rv = clamp(r.rv, -maxV, maxV);
    if (Math.abs(r.rv) < 0.02 && drive === 0) r.rv = 0;
    r.ang = wrap(r.ang + (r.rv / b.radius) * dt);
    r.odo = (r.odo || 0) + Math.abs(r.rv) * dt;
    r.wheel = (r.wheel || 0) + (r.rv * dt) / 0.24;
    r.head = r.ang;
  };
  SLSim.prototype.roverWorld = function () {
    if (!this.rov) return null;
    var b = BODY[this.rov.body] || BODY.verdant, bp = D.bodyPos(b, this.missionTime);
    return { x: bp.x + Math.sin(this.rov.ang) * b.radius, y: bp.y + Math.cos(this.rov.ang) * b.radius, body: b.id };
  };

  SLSim.prototype.plantFlag = function () {
    if (!this.eva && !this.landed) return false;
    var b = this.bodyObj();
    if (this.eva && !this.eva.onGround && !this.landed) return false;
    var rel;
    if (this.eva) rel = { x: this.eva.rx, y: this.eva.ry };
    else { var r = this.relativeToBody(this.body); rel = { x: r.x, y: r.y }; }
    var d = len(rel.x, rel.y) || 1;
    var ex = rel.x / d * (b.radius + 0.5), ey = rel.y / d * (b.radius + 0.5);
    this.flags.push({ body: this.body, rx: ex, ry: ey, x: D.bodyPos(b, this.missionTime).x + ex, y: D.bodyPos(b, this.missionTime).y + ey });
    this.flagPlanted = true;
    this.events.push({ type: "flag", body: this.body });
    return true;
  };

  /* ---------------------------------------------------------- science */
  SLSim.prototype.scienceContext = function () {
    var b = this.bodyObj();
    var landed = !!(this.landed || (this.eva && this.eva.onGround && this.eva.body === this.body));
    var alt = this.relAltitude();
    var sit = D.situationFor(b, alt, landed);
    var rel = this.relativeToBody(this.body);
    var biome = D.biomeFor(b, rel.x, rel.y, alt);
    return { body: b, bodyId: b.id, situation: sit, biome: biome, landed: landed, alt: alt };
  };
  SLSim.prototype.roverContext = function () {
    if (!this.rov) return null;
    var b = BODY[this.rov.body] || BODY.verdant;
    var rx = Math.sin(this.rov.ang) * b.radius, ry = Math.cos(this.rov.ang) * b.radius;
    return { body: b, bodyId: b.id, situation: "landed", biome: D.biomeFor(b, rx, ry, 0), landed: true, alt: 0 };
  };
  SLSim.prototype.expAvailable = function (expId) {
    var e = D.EXP[expId]; if (!e) return { ok: false, reason: "Unknown experiment." };
    if (!this.active || this.crashed) return { ok: false, reason: "The ship is not flying." };
    var ctx = e.rover ? this.roverContext() : this.scienceContext();
    if (e.rover && !ctx) return { ok: false, reason: "Deploy the Pebble Rover on a surface first (H)." };
    if (e.crew && this.crew <= 0) return { ok: false, reason: "Needs a crew aboard." };
    if (e.part && this.scienceParts.indexOf(e.part) === -1) return { ok: false, reason: "Bring a " + (PARTS[e.part] ? PARTS[e.part].name : "science part") + " aboard." };
    if (e.eva) {
      if (!this.eva) return { ok: false, reason: e.ground ? "Step outside on the surface first (V)." : "Send a cadet outside first (V)." };
      if (e.ground && !this.eva.onGround) return { ok: false, reason: "Stand on the surface first." };
    }
    if (expId === "sample" && !ctx.landed) return { ok: false, reason: "Land on the surface first." };
    if ((expId === "seismo" || expId === "drill") && !ctx.landed) return { ok: false, reason: "Land on the surface first." };
    if (expId === "telescope" && ctx.situation !== "lowSpace" && ctx.situation !== "highSpace") return { ok: false, reason: "The telescope needs clear space." };
    var key = expId + "|" + ctx.bodyId + "|" + ctx.biome + "|" + ctx.situation;
    var times = this.scienceRuns[key] || 0;
    if (times >= 3) return { ok: false, reason: "No new data here — try another biome or body." };
    var value = D.scienceValue(expId, ctx.bodyId, ctx.situation, times);
    return { ok: true, key: key, value: value, exp: e, ctx: ctx, times: times };
  };
  SLSim.prototype.collectScience = function (expId) {
    var a = this.expAvailable(expId);
    if (!a.ok) return a;
    this.scienceRuns[a.key] = a.times + 1;
    var entry = { id: expId, name: a.exp.name, icon: a.exp.icon, body: a.ctx.bodyId, biome: a.ctx.biome, situation: a.ctx.situation, value: a.value, key: a.key };
    this.scienceData.push(entry);
    this.events.push({ type: "science", entry: entry });
    return { ok: true, entry: entry, total: this.scienceData.reduce(function (s, e) { return s + e.value; }, 0) };
  };
  SLSim.prototype.scienceTotal = function () { return this.scienceData.reduce(function (s, e) { return s + e.value; }, 0); };
  SLSim.prototype.transmitScience = function (index) {
    if (index == null || index < 0 || index >= this.scienceData.length) return 0;
    if (!this.hasAntenna) return -1;
    var e = this.scienceData[index];
    var amount = Math.max(1, Math.round(e.value * 0.5));
    this.scienceData.splice(index, 1);
    this.events.push({ type: "transmit", amount: amount, entry: e });
    return amount;
  };
  SLSim.prototype.recoverScience = function () {
    var total = 0, byBody = {};
    for (var i = 0; i < this.scienceData.length; i++) {
      var e = this.scienceData[i]; total += e.value;
      byBody[e.body] = (byBody[e.body] || 0) + e.value;
    }
    var entries = this.scienceData.slice();
    this.recoveredScience = { total: total, byBody: byBody, entries: entries };
    this.scienceData = [];
    return this.recoveredScience;
  };

  /* ---------------------------------------------------------- maneuver nodes */
  SLSim.prototype.setNode = function (t, dvPro, dvRad) {
    if (!this.active || this.landed || this.crashed) return null;
    if (t == null) t = this.missionTime + 60;
    if (t < this.missionTime + 2) t = this.missionTime + 2;
    // project the current state forward to the node time to get the local velocity frame
    var p = this.propagate(this.missionTime, t, null, 20)[0];
    if (!p) return null;
    var sp = len(p.vx, p.vy) || 1;
    var px = p.vx / sp, py = p.vy / sp, rx = p.x / (len(p.x, p.y) || 1), ry = p.y / (len(p.x, p.y) || 1);
    var dvx = px * (dvPro || 0) + rx * (dvRad || 0), dvy = py * (dvPro || 0) + ry * (dvRad || 0);
    this.node = { t: t, dvPro: dvPro || 0, dvRad: dvRad || 0, dvx: dvx, dvy: dvy, burnTime: 0 };
    return this.node;
  };
  SLSim.prototype.nodeDv = function () { return this.node ? len(this.node.dvx, this.node.dvy) : 0; };
  SLSim.prototype.executeNode = function () {
    if (!this.node) return { ok: false, reason: "No maneuver node." };
    var dv = len(this.node.dvx, this.node.dvy);
    if (dv < 0.01) { this.node = null; return { ok: false, reason: "The node has no burn." }; }
    var info = this.engineInfo();
    if (info.thrust <= 0) return { ok: false, reason: "No engine is burning on this stage." };
    var isp = info.isp, m0 = this.mass();
    var ve = isp * C.G0;
    var m1 = m0 * Math.exp(-dv / ve);
    var fuelKg = m0 - m1;
    var availKg = this.remainingFuel() * 1000;
    var fraction = 1;
    if (fuelKg > availKg) { fraction = availKg / fuelKg; fuelKg = availKg; }
    this.node.burnTime = isp * C.G0 > 0 ? Math.round(fuelKg / ((info.thrust * 1000) / ve)) : 0;
    // take the fuel from the current stage and boosters first
    var needT = fuelKg / 1000;
    var sf = this.stageFuel[this.stageIndex];
    var take = Math.min(sf, needT); this.stageFuel[this.stageIndex] = sf - take; needT -= take;
    for (var i = 0; i < this.boosters.length && needT > 0; i++) {
      var b = this.boosters[i]; if (!b.alive) continue;
      var t2 = Math.min(b.fuel, needT); b.fuel -= t2; needT -= t2;
    }
    for (var s = this.stageIndex + 1; s < this.stages.length && needT > 0; s++) {
      var t3 = Math.min(this.stageFuel[s], needT); this.stageFuel[s] -= t3; needT -= t3;
    }
    var k = fraction;
    this.vx += this.node.dvx * k; this.vy += this.node.dvy * k;
    // reflect the burn in attitude for visuals
    var dirx = this.node.dvx / dv, diry = this.node.dvy / dv;
    if (dirx * Math.sin(this.angle) + diry * Math.cos(this.angle) < 0) dirx = -dirx, diry = -diry;
    this.angle = Math.atan2(dirx, diry);
    var used = dv * k;
    this.node = null;
    this.events.push({ type: "nodeBurn", dv: used, full: fraction >= 0.999 });
    return { ok: true, dv: used, full: fraction >= 0.999, fuel: fuelKg / 1000 };
  };

  /* ---------------------------------------------------------- propagation and orbits */
  SLSim.prototype.propagate = function (fromT, toT, dv, dt) {
    // Returns sampled points from fromT to toT. dv (optional) is applied at the start.
    var x = this.x, y = this.y, vx = this.vx, vy = this.vy;
    if (dv) { vx += dv.x; vy += dv.y; }
    var out = [];
    var dtStep = dt || 20, steps = Math.min(400, Math.max(1, Math.ceil((toT - fromT) / dtStep)));
    dtStep = (toT - fromT) / steps;
    var t = fromT;
    for (var i = 0; i < steps; i++) {
      // find dominant SOI
      var bodyId = "verdant", bestRatio = 1;
      for (var k = 1; k < BODIES.length; k++) {
        var bb = BODIES[k], bp = D.bodyPos(bb, t), dd = len(x - bp.x, y - bp.y), rr = dd / bb.soi;
        if (rr < 1 && rr < bestRatio) { bestRatio = rr; bodyId = bb.id; }
      }
      var b = BODY[bodyId];
      var mu = b.mu, bx = 0, by = 0;
      if (bodyId !== "verdant") { var bp2 = D.bodyPos(b, t), bv2 = D.bodyVel(b, t); bx = bp2.x; by = bp2.y; vx -= 0; }
      // sub-step twice with gravity of verdant + body
      for (var sub = 0; sub < 2; sub++) {
        var h = dtStep / 2, r = len(x, y) || 1, ax = -C.MU / (r * r * r) * x, ay = -C.MU / (r * r * r) * y;
        if (bodyId !== "verdant") {
          var dx = x - bx, dy = y - by, db = len(dx, dy) || 1;
          ax += -mu / (db * db * db) * dx; ay += -mu / (db * db * db) * dy;
        }
        vx += ax * h; vy += ay * h; x += vx * h; y += vy * h;
      }
      t += dtStep;
      var np = D.bodyPos(b, t);
      // stop if we hit a surface
      var hit = false;
      if (bodyId === "verdant" && len(x, y) < C.R) hit = true;
      else if (bodyId !== "verdant" && len(x - np.x, y - np.y) < b.radius) hit = true;
      if (hit) { out.push({ x: x, y: y, vx: vx, vy: vy, t: t, hit: true }); break; }
      out.push({ x: x, y: y, vx: vx, vy: vy, t: t });
      if (len(x, y) > 60000000) break;
    }
    return out;
  };
  SLSim.prototype.predictPoints = function (node, steps, dt) {
    // Whole-flight prediction including an optional maneuver node burn.
    var pts = [], x = this.x, y = this.y, vx = this.vx, vy = this.vy, t = this.missionTime;
    if (node && node.t <= t + 0.5 && node.dvx != null) { vx += node.dvx; vy += node.dvy; }
    var nodeDone = !node || node.t <= t + 0.5;
    var step = dt || 26, count = steps || 560;
    for (var i = 0; i < count; i++) {
      if (!nodeDone && t + step >= node.t) {
        var frac = clamp((node.t - t) / step, 0, 1);
        // integrate the partial step to the node, apply dv, then the rest
        for (var q = 0; q < 2; q++) {
          var h = step * (q === 0 ? frac : 1 - frac) / 2;
          if (q === 1) { vx += node.dvx; vy += node.dvy; nodeDone = true; }
          if (h <= 0) continue;
          var g = this.gravityAt(x, y, t, null);
          vx += g.x * h; vy += g.y * h; x += vx * h; y += vy * h;
        }
        t += step;
      } else {
        for (var s = 0; s < 2; s++) {
          var hh = step / 2, g2 = this.gravityAt(x, y, t, null);
          vx += g2.x * hh; vy += g2.y * hh; x += vx * hh; y += vy * hh;
        }
        t += step;
      }
      // surface collision
      var hitBody = null;
      if (len(x, y) < C.R) hitBody = BODY.verdant;
      for (var k = 1; k < BODIES.length; k++) {
        var bb = BODIES[k]; if (!bb.landable) continue;
        var bp = D.bodyPos(bb, t), d = len(x - bp.x, y - bp.y);
        if (d < bb.radius + 2000) { hitBody = bb; }
      }
      pts.push({ x: x, y: y, t: t, hit: !!hitBody });
      if (hitBody) break;
      if (len(x, y) > 60000000) break;
    }
    return pts;
  };
  SLSim.prototype.elements = function (bodyId) {
    var b = BODY[bodyId || this.body] || BODY.verdant;
    var rel = bodyId === "verdant" || bodyId == null && this.body === "verdant" ? { x: this.x, y: this.y, vx: this.vx, vy: this.vy } : this.relativeToBody(b.id);
    if (bodyId === "verdant") rel = { x: this.x, y: this.y, vx: this.vx, vy: this.vy };
    var rx = rel.x, ry = rel.y, vx = rel.vx, vy = rel.vy, mu = b.mu, radius = b.radius;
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
    return { e: e, a: a, apo: apo, pe: pe, period: period, escape: energy >= 0, argPeri: Math.atan2(ey, ex), energy: energy, r: r, h: h, body: b.id, mu: mu };
  };
  /* Time to the next apoapsis / periapsis for the HUD orbital clock. */
  SLSim.prototype.orbitTiming = function (bodyId) {
    var b = BODY[bodyId || this.body] || BODY.verdant;
    var rel = b.id === "verdant" ? { x: this.x, y: this.y, vx: this.vx, vy: this.vy } : this.relativeToBody(b.id);
    var r = len(rel.x, rel.y) || 1, v2 = rel.vx * rel.vx + rel.vy * rel.vy, mu = b.mu;
    var energy = v2 / 2 - mu / r;
    if (energy >= 0) return { escape: true, apo: Infinity, pe: Infinity, period: Infinity, tAp: Infinity, tPe: Infinity, a: Infinity, e: 1 };
    var a = -mu / (2 * energy);
    var el = this.elements(b.id);
    var e = el.e, rv = rel.x * rel.vx + rel.y * rel.vy;
    var n = Math.sqrt(mu / (a * a * a));
    if (!(n > 0)) return { escape: true, apo: el.apo, pe: el.pe, period: Infinity, tAp: Infinity, tPe: Infinity, a: a, e: e };
    var E;
    if (e < 1e-5) E = Math.atan2(rv / Math.sqrt(mu * a), r / a - 1);
    else {
      var cosE = clamp((1 - r / a) / e, -1, 1), sinE = clamp(rv / (e * Math.sqrt(mu * a)), -1, 1);
      E = Math.atan2(sinE, cosE);
    }
    var TWO = Math.PI * 2, M = E - e * Math.sin(E);
    var dAp = (Math.PI - M) % TWO; if (dAp < 0) dAp += TWO;
    var dPe = (TWO - M) % TWO; if (dPe < 0) dPe += TWO;
    return { escape: false, apo: el.apo, pe: el.pe, period: TWO / n, tAp: dAp / n, tPe: dPe / n, a: a, e: e, n: n };
  };

  /* ---------------------------------------------------------- stepping with time warp */
  SLSim.prototype.advance = function (realDt) {
    if (!this.active) return;
    realDt = clamp(realDt, 0, 0.1);
    if (this.warp > 1 && this.canWarp()) {
      var total = realDt * this.warp, guard = 0;
      while (total > 0.0001 && this.active && guard++ < 500) {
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
    if (!this.active || this.crashed || this.throttle > 0.001 || this.eva) return false;
    var b = this.bodyObj();
    if (this.landed) return false;
    if (this.landingAssist) return this.body !== "verdant" && this.relAltitude() > 120;
    if (b.atmo > 0 && this.relAltitude() < b.atmo) return false;
    if (b.atmo > 0 && this.relAltitude() < b.atmo + 5000 && this.relSpeed() > 500) return false;
    return true;
  };
  SLSim.prototype.cycleWarp = function (dir) {
    var factors = [1, 5, 50, 500, 5000], i = factors.indexOf(this.warp);
    if (i < 0) i = 0;
    var maxI = this.landingAssist ? 2 : (this.chuteDeployed ? 1 : (this.body === "verdant" && this.altitude() < 100000 ? 2 : factors.length - 1));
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
  SLSim.prototype.teleportRelative = function (bodyId, alt, circular, retro) {
    var b = BODY[bodyId] || BODY.verdant;
    var bp = D.bodyPos(b, this.missionTime), bv = D.bodyVel(b, this.missionTime);
    var r = b.radius + alt;
    this.x = bp.x; this.y = bp.y + r; this.angle = 0; this.omega = 0;
    this.throttle = 0; this.warp = 1; this.chuteDeployed = false; this.chuteOpen = 0;
    this.landed = false; this.airborne = true; this.crashed = false; this.result = null; this.landedOn = null; this.landedEvent = null;
    this.flagPlanted = false; this.landingAssist = false; this.docked = false; this.heat = 0; this.node = null;
    this.rov = null; this.ablator = this.ablatorMax || 0;
    this.eva = null; this.orbitHold = 0; this.orbitHoldBy = {}; this.inCinderSOI = bodyId === "cinder"; this.body = bodyId;
    if (b.atmo > 0 && alt < b.atmo) {
      this.vx = bv.x; this.vy = bv.y - (retro ? 30 : 0);
    } else {
      var v = Math.sqrt(b.mu / r) * (circular === false ? 0.86 : 1);
      this.vx = bv.x + (retro ? -v : v); this.vy = bv.y;
    }
    this.events = [];
    return this;
  };

  SLSim.prototype.summary = function () {
    var alt = this.altitude(), sp = this.speed();
    var rel = this.relativeToBody(this.body);
    var el = this.elements(this.body);
    var info = this.engineInfo();
    var vb = this.bodyObj();
    var rho = (vb.atmo > 0 && rel.alt < vb.atmo) ? ((vb.rho0 || 1.225) * Math.exp(-Math.max(0, rel.alt) / (vb.scaleH || 8500))) : 0;
    var mNow = this.mass();
    return {
      rho: rho, q: 0.5 * rho * rel.speed * rel.speed, mach: rel.speed / 300,
      twr: mNow > 0 ? (info.thrust * 1000 * this.throttle) / (mNow * C.G0) : 0,
      x: this.x, y: this.y, vx: this.vx, vy: this.vy, angle: this.angle, omega: this.omega,
      alt: alt, relAlt: rel.alt, relSpeed: rel.speed, body: this.body, bodyName: vb.name,
      speed: sp, vs: (rel.vx * rel.x + rel.vy * rel.y) / (rel.dist || 1),
      apo: el.apo, pe: el.pe, ecc: el.e, escape: el.escape, period: el.period,
      inCinderSOI: this.body === "cinder", inBodySOI: this.body !== "verdant",
      throttle: this.throttle, sasOn: this.sasOn, warp: this.warp, autoStage: this.autoStage,
      stageIndex: this.stageIndex, stageCount: this.stages.length, stageFuel: this.stageFuel.slice(),
      stageFuelMax: this.stageFuelMax.slice(), boosters: this.boosters.map(function (b) { return { alive: b.alive, fuel: b.fuel, fuelMax: b.fuelMax }; }),
      fuelRemaining: this.remainingFuel(), dvRemaining: this.deltaVRemaining(),
      thrust: info.thrust, mass: this.mass(), gForce: info.thrust > 0 && this.throttle > 0 ? (info.thrust * 1000 * this.throttle / this.mass()) / C.G0 : 0,
      chuteDeployed: this.chuteDeployed, chuteOpen: this.chuteOpen, landingAssist: this.landingAssist, assistActive: this.assistActive,
      active: this.active, landed: this.landed, crashed: this.crashed, airborne: this.airborne, result: this.result, landedOn: this.landedOn,
      flagPlanted: this.flagPlanted, missionTime: this.missionTime, maxAlt: this.maxAlt, maxSpeed: this.maxSpeed,
      orbitHold: this.orbitHold, crew: this.crew, hasChute: this.hasChute, lastImpact: this.lastImpact,
      heat: this.heat, ablator: this.ablator || 0, ablatorMax: this.ablatorMax || 0, charge: this.charge, chargeMax: this.chargeMax, docked: this.docked,
      hasRover: !!this.hasRover, hasLadder: !!this.hasLadder, canDeployRover: this.canDeployRover ? this.canDeployRover() : false,
      rov: this.rov ? { body: this.rov.body, ang: this.rov.ang, rv: this.rov.rv, odo: this.rov.odo || 0, battery: this.rov.battery, head: this.rov.head || 0 } : null,
      eva: this.eva ? this.evaWorld() : null, evaDist: this.eva ? this.evaDistance() : 0,
      scienceCount: this.scienceData.length, scienceTotal: this.scienceTotal(), hasAntenna: this.hasAntenna, hasDock: this.hasDock,
      node: this.node ? { t: this.node.t, dv: this.nodeDv(), dvPro: this.node.dvPro, dvRad: this.node.dvRad, in: this.node.t - this.missionTime } : null,
      flags: this.flags.length, visited: Object.keys(this.visited)
    };
  };

  var API = { SLSim: SLSim, FIXED: FIXED, clamp: clamp, wrap: wrap, len: len };
  if (typeof window !== "undefined") window.SLPhysics = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})();

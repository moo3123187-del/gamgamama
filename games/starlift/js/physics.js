/* Starlift Program — 3D patched-conic flight simulation.
   Full 3D position, velocity and attitude (quaternion), thrust, staging, drag, lift, re-entry heat,
   spheres of influence, 3D orbits and maneuver nodes, EVA, docking, rovers and flags. Original code.
   Units: metres, seconds, kilograms, newtons. Flight frame: Verdant at (0,0,0), pad at (0,R,0).
   Ecliptic plane is XY; +Z is ecliptic north. */
(function () {
  "use strict";
  var D = (typeof window !== "undefined" && window.SLData) || (typeof require !== "undefined" ? require("./data.js") : null);
  var C = D.CONST, PARTS = D.PARTS, BODIES = D.BODIES, BODY = D.BODY;
  var FIXED = 1 / 120;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
  function len(x, y) { return Math.sqrt(x * x + y * y); }
  function len3(x, y, z) { return Math.sqrt(x * x + y * y + z * z); }
  function dot3(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  function cross3(a, b) { return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }; }
  function norm3(v) { var l = len3(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; }
  function addScaled(a, b, k) { return { x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k }; }
  function gravVec(mu, dx, dy, dz) { var d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || 1, g = mu / (d2 * d); return { x: -dx * g, y: -dy * g, z: -dz * g }; }

  /* ------------------------------------------------------------ quaternions [x, y, z, w] (body -> world) */
  function qMul(a, b) {
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
    ];
  }
  function qNorm(q) { var l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; }
  function qConj(q) { return [-q[0], -q[1], -q[2], q[3]]; }
  function qRot(q, v) {
    var ux = q[0], uy = q[1], uz = q[2], w = q[3];
    var tx = 2 * (uy * v.z - uz * v.y), ty = 2 * (uz * v.x - ux * v.z), tz = 2 * (ux * v.y - uy * v.x);
    return { x: v.x + w * tx + (uy * tz - uz * ty), y: v.y + w * ty + (uz * tx - ux * tz), z: v.z + w * tz + (ux * ty - uy * tx) };
  }
  function qFromAxis(ax, ay, az, ang) {
    var l = len3(ax, ay, az) || 1, s = Math.sin(ang / 2) / l;
    return [ax * s, ay * s, az * s, Math.cos(ang / 2)];
  }
  /* Shortest rotation that turns vector a toward vector b. */
  function qFromTo(a, b) {
    var d = dot3(a, b);
    if (d > 0.999999) return [0, 0, 0, 1];
    if (d < -0.999999) {
      var px = Math.abs(a.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
      var c = cross3(a, px); var cl = len3(c.x, c.y, c.z) || 1;
      return [c.x / cl, c.y / cl, c.z / cl, 0];
    }
    var ax = cross3(a, b);
    return qNorm([ax.x, ax.y, ax.z, 1 + d]);
  }
  /* Apply a world-space angular velocity to an attitude quaternion (q' = 0.5 * w * q). */
  function qApplyW(q, w, dt) {
    var dq = qMul([w.x, w.y, w.z, 0], q);
    return qNorm([q[0] + dq[0] * 0.5 * dt, q[1] + dq[1] * 0.5 * dt, q[2] + dq[2] * 0.5 * dt, q[3] + dq[3] * 0.5 * dt]);
  }
  function uprightQuat(up) {
    return qFromTo({ x: 0, y: 1, z: 0 }, norm3(up));
  }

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
    this.x = 0; this.y = C.R; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0;
    this.q = [0, 0, 0, 1]; this.wx = 0; this.wy = 0; this.wz = 0;
    this.angle = 0; this.omega = 0;
    this.landDir = { x: 0, y: 1, z: 0 }; this.landAngle = 0; this.heading = { x: 1, y: 0, z: 0 };
    this.throttle = 0; this.sasOn = true; this.sasMode = "prograde"; this.warp = 1; this.autoStage = true;
    this.stageIndex = 0;
    this.rotInput = 0; this.yawInput = 0; this.rollInput = 0;
    for (var i = 0; i < this.stageFuel.length; i++) this.stageFuel[i] = this.stageFuelMax[i];
    for (var b = 0; b < this.boosters.length; b++) { this.boosters[b].alive = true; this.boosters[b].fuel = this.boosters[b].fuelMax; }
    this.chuteDeployed = false; this.chuteOpen = 0;
    this.active = false; this.landed = false; this.crashed = false; this.airborne = false;
    this.result = null; this.landedOn = null; this.flagPlanted = false;
    this.missionTime = 0; this.maxAlt = 0; this.maxSpeed = 0; this.orbitHold = 0;
    this.orbitHoldBy = {};
    this.inCinderSOI = false; this.body = "verdant"; this.landingAssist = false; this.assistActive = false; this.assistTarget = null;
    this.rotInput = 0; this.accumulator = 0; this.events = [];
    this.lastImpact = 0; this.liftoffTime = -1;
    this.moonPos = this.moonPosition(0);
    this.moonVel = this.moonVelocity(0);
    this.visited = {}; this.flags = []; this.eva = null; this.evaSpace = false; this.evaBodies = {};
    this.docked = false; this.heat = 0; this.charge = this.ecMax; this.chargeMax = this.ecMax;
    this.ablator = this.ablatorMax || 0; this.rov = null;
    this.scienceData = []; this.scienceRuns = {}; this.node = null; this.landedEvent = null;
    this.surfaceSampleDone = false; this.recoveredScience = null;
  };

  /* ---------------------------------------------------------- bodies (3D, flight frame) */
  SLSim.prototype.moonPosition = function (t) { return D.bodyPos("cinder", t || 0); };
  SLSim.prototype.moonVelocity = function (t) { return D.bodyVel("cinder", t || 0); };
  /* Sphere-of-influence lookup in 3D: pick the planet whose SOI holds the ship (smallest SOI first,
     so a planet that passes near Verdant's lane still captures), then the moon of that planet. */
  SLSim.prototype.bodyAt = function (x, y, z, t) {
    var planets = [], moons = [], i, b, p, d;
    for (i = 0; i < BODIES.length; i++) {
      b = BODIES[i];
      if (b.star || !b.parent || !isFinite(b.soi)) continue;
      if (b.parent === "solace") planets.push(b); else moons.push(b);
    }
    planets.sort(function (a, c) { return a.soi - c.soi; });
    var chosen = "solace";
    for (i = 0; i < planets.length; i++) {
      b = planets[i]; p = D.bodyPos(b, t);
      d = len3(x - p.x, y - p.y, z - (p.z || 0));
      if (d < b.soi) { chosen = b.id; break; }
    }
    if (chosen !== "solace") {
      for (i = 0; i < moons.length; i++) {
        b = moons[i]; if (b.parent !== chosen) continue;
        p = D.bodyPos(b, t);
        d = len3(x - p.x, y - p.y, z - (p.z || 0));
        if (d < b.soi) { chosen = b.id; break; }
      }
    }
    return chosen;
  };
  SLSim.prototype.soiBody = function () { return this.bodyAt(this.x, this.y, this.z, this.missionTime); };
  SLSim.prototype.bodyObj = function () { return BODY[this.body] || BODY.verdant; };
  SLSim.prototype.relativeToBody = function (id) {
    var b = BODY[id || this.body] || BODY.verdant;
    var mp = D.bodyPos(b, this.missionTime), mv = D.bodyVel(b, this.missionTime);
    var rx = this.x - mp.x, ry = this.y - mp.y, rz = this.z - (mp.z || 0);
    var rvx = this.vx - mv.x, rvy = this.vy - mv.y, rvz = this.vz - (mv.z || 0);
    var d = len3(rx, ry, rz);
    return { x: rx, y: ry, z: rz, vx: rvx, vy: rvy, vz: rvz, dist: d, alt: d - b.radius, speed: len3(rvx, rvy, rvz), mx: mp.x, my: mp.y, mz: mp.z, mvx: mv.x, mvy: mv.y, mvz: mv.z, body: b };
  };
  SLSim.prototype.relativeToMoon = function () { return this.relativeToBody("cinder"); };
  SLSim.prototype.stationPosition = function (t) {
    var a = C.STATION_ANGLE0 + C.STATION_OMEGA * (t || 0);
    return { x: Math.cos(a) * C.STATION_R, y: Math.sin(a) * C.STATION_R, z: 0 };
  };
  SLSim.prototype.stationRelative = function () {
    var sp = this.stationPosition(this.missionTime);
    var v = C.STATION_R * C.STATION_OMEGA, a = C.STATION_ANGLE0 + C.STATION_OMEGA * this.missionTime;
    var svx = -Math.sin(a) * v, svy = Math.cos(a) * v;
    var rx = this.x - sp.x, ry = this.y - sp.y, rz = this.z - sp.z, rvx = this.vx - svx, rvy = this.vy - svy, rvz = this.vz;
    return { x: rx, y: ry, z: rz, vx: rvx, vy: rvy, vz: rvz, dist: len3(rx, ry, rz), relSpeed: len3(rvx, rvy, rvz), sx: sp.x, sy: sp.y, sz: sp.z };
  };
  SLSim.prototype.altitude = function () { return len3(this.x, this.y, this.z) - C.R; };
  SLSim.prototype.relAltitude = function () {
    if (this.body === "verdant") return this.altitude();
    var rel = this.relativeToBody(this.body); return rel.alt;
  };
  SLSim.prototype.relSpeed = function () {
    if (this.body === "verdant" || this.body === "solace") return this.speed();
    return this.relativeToBody(this.body).speed;
  };
  SLSim.prototype.speed = function () { return len3(this.vx, this.vy, this.vz); };
  SLSim.prototype.radialSpeed = function () {
    if (this.body === "verdant") { var r = len3(this.x, this.y, this.z) || 1; return (this.x * this.vx + this.y * this.vy + this.z * this.vz) / r; }
    var rel = this.relativeToBody(this.body);
    return rel.dist > 0 ? (rel.vx * rel.x + rel.vy * rel.y + rel.vz * rel.z) / rel.dist : 0;
  };
  SLSim.prototype.noseDir = function () { return qRot(this.q || [0, 0, 0, 1], { x: 0, y: 1, z: 0 }); };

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

  /* ---------------------------------------------------------- gravity (patched conics, 3D) */
  /* The pull of a body's primary on the body itself, moved into the flight frame. Inside a moon's SOI
     the ship must share the moon's fall around its planet, or the moon would seem to push it away. */
  SLSim.prototype.frameAccel = function (id, t) {
    var b = BODY[id] || BODY.solace;
    var vp = D.systemPos("verdant", t), gv = gravVec(BODY.solace.mu, vp.x, vp.y, vp.z || 0);
    if (b.star) return { x: -gv.x, y: -gv.y, z: -gv.z };
    var ax = 0, ay = 0, az = 0, c = b, guard = 0;
    while (c && c.parent && guard++ < 6) {
      var par = BODY[c.parent];
      var cp = D.systemPos(c, t), pp = par.star ? { x: 0, y: 0, z: 0 } : D.systemPos(par, t);
      var g = gravVec(par.mu, cp.x - pp.x, cp.y - pp.y, (cp.z || 0) - (pp.z || 0));
      ax += g.x; ay += g.y; az += g.z;
      c = par;
    }
    return { x: ax - gv.x, y: ay - gv.y, z: az - gv.z };
  };
  SLSim.prototype.gravityAt = function (x, y, z, t) {
    var id = this.bodyAt(x, y, z, t), b = BODY[id] || BODY.solace;
    var p = D.bodyPos(b, t);
    var g = gravVec(b.mu, x - p.x, y - p.y, z - (p.z || 0));
    var fa = this.frameAccel(id, t);
    return { x: g.x + fa.x, y: g.y + fa.y, z: g.z + fa.z };
  };

  /* ---------------------------------------------------------- attitude */
  SLSim.prototype.sasTargetDir = function (rel) {
    var rhat = norm3({ x: rel.x, y: rel.y, z: rel.z });
    var vhat = rel.speed > 1 ? norm3({ x: rel.vx, y: rel.vy, z: rel.vz }) : rhat;
    if (this.landingAssist && this.airborne && this.body !== "verdant") {
      var ad = this.assistDir;
      return { dir: ad && len3(ad.x, ad.y, ad.z) > 0.5 ? ad : rhat, roll: false };
    }
    var mode = this.sasMode || "prograde";
    if (mode === "retrograde") return { dir: { x: -vhat.x, y: -vhat.y, z: -vhat.z }, roll: false };
    if (mode === "radial") return { dir: rhat, roll: false };
    if (mode === "antiradial") return { dir: { x: -rhat.x, y: -rhat.y, z: -rhat.z }, roll: false };
    if (mode === "normal" || mode === "antinormal") {
      var h = cross3({ x: rel.x, y: rel.y, z: rel.z }, { x: rel.vx, y: rel.vy, z: rel.vz });
      var hl = len3(h.x, h.y, h.z);
      if (hl > 1e-3) { var n = { x: h.x / hl, y: h.y / hl, z: h.z / hl }; return { dir: mode === "normal" ? n : { x: -n.x, y: -n.y, z: -n.z }, roll: false }; }
      return { dir: rhat, roll: false };
    }
    if (mode === "node" && this.node) {
      var dv = len3(this.node.dvx, this.node.dvy, this.node.dvz || 0);
      if (dv > 0.05) return { dir: { x: this.node.dvx / dv, y: this.node.dvy / dv, z: (this.node.dvz || 0) / dv }, roll: false };
      return { dir: rhat, roll: false };
    }
    if (mode === "stability") return { dir: this.noseDir(), roll: false, stability: true };
    /* prograde: hold the velocity vector (point up at rest) */
    if (rel.speed > 8) return { dir: vhat, roll: false };
    return { dir: rhat, roll: false };
  };
  SLSim.prototype.stepAttitude = function (dt, rel, speed, inAtmo) {
    var b = this.bodyObj();
    var nose = this.noseDir();
    var w = { x: this.wx, y: this.wy, z: this.wz };
    var pi = this.rotInput || 0, yi = this.yawInput || 0, ri = this.rollInput || 0;
    var manual = (pi !== 0 || yi !== 0 || ri !== 0);
    var acc = { x: 0, y: 0, z: 0 }, i, ax;
    if (manual) {
      /* pilot torque about the body axes: pitch about right->back, yaw about the right axis, roll about the nose */
      var pAx = qRot(this.q, { x: 0, y: 0, z: -1 }), yAx = qRot(this.q, { x: 1, y: 0, z: 0 });
      acc = addScaled(acc, pAx, pi * 2.2); acc = addScaled(acc, yAx, yi * 2.2); acc = addScaled(acc, nose, ri * 2.6);
      acc = addScaled(acc, w, -0.35);
    } else if (this.sasOn) {
      var tg = this.sasTargetDir(rel);
      var axis = cross3(nose, tg.dir);
      var dotN = clamp(dot3(nose, tg.dir), -1, 1);
      var err = Math.acos(dotN);
      var al = len3(axis.x, axis.y, axis.z);
      if (err > 1e-4 && al > 1e-6) {
        var kp = tg.stability ? 0 : (err > 1.4 ? 2.6 : 3.0), kd = tg.stability ? 3.2 : 2.5;
        acc = addScaled(acc, { x: axis.x / al, y: axis.y / al, z: axis.z / al }, Math.min(err, 1.0) * kp);
        acc = addScaled(acc, w, -kd);
      } else acc = addScaled(acc, w, -3.0);
      if (!tg.roll) { var wr = dot3(w, nose); acc = addScaled(acc, nose, -wr * 2.0); }
      acc = addScaled(acc, w, -0.15);
    } else acc = addScaled(acc, w, -0.25);
    /* aerodynamic weathercocking toward the relative wind */
    if (inAtmo && speed > 35) {
      var relv = { x: rel.vx, y: rel.vy, z: rel.vz };
      var fdir = norm3(relv);
      var ae = cross3(nose, fdir);
      acc = addScaled(acc, ae, (0.22 + 0.14 * this.fins) * clamp(speed / 300, 0, 1.6));
      acc = addScaled(acc, w, -0.35);
    }
    w.x += acc.x * dt; w.y += acc.y * dt; w.z += acc.z * dt;
    var wl = len3(w.x, w.y, w.z), wmax = 1.6;
    if (wl > wmax) { var k = wmax / wl; w.x *= k; w.y *= k; w.z *= k; }
    this.wx = w.x; this.wy = w.y; this.wz = w.z;
    this.q = qApplyW(this.q, w, dt);
    var nose2 = this.noseDir();
    var prev = this.angle || 0;
    var a2 = Math.atan2(nose2.x, nose2.y);
    this.omega = dt > 0 ? wrap(a2 - prev) / dt : 0;
    this.angle = a2;
  };

  /* ---------------------------------------------------------- physics step */
  SLSim.prototype.step = function (dt) {
    if (!this.active) return;
    this.missionTime += dt;
    var prevBody = this.body;
    this.body = this.soiBody();
    if (this.body !== prevBody) {
      this.assistActive = false;
    }
    this.inCinderSOI = this.body === "cinder";
    var b = this.bodyObj();
    var bp = D.bodyPos(b, this.missionTime), bv = D.bodyVel(b, this.missionTime);
    this.moonPos = D.bodyPos("cinder", this.missionTime); this.moonVel = D.bodyVel("cinder", this.missionTime);
    /* charge and solar */
    this.charge = Math.min(this.ecMax, this.charge + this.solarGen * dt - 0.15 * dt);
    if (this.charge < 0) this.charge = 0;

    /* EVA cadet update always runs while on a spacewalk */
    if (this.eva) this.stepEva(dt);

    if (this.landed) {
      var ld = this.landDir || { x: 0, y: 1, z: 0 };
      this.x = bp.x + ld.x * b.radius; this.y = bp.y + ld.y * b.radius; this.z = (bp.z || 0) + ld.z * b.radius;
      this.vx = bv.x; this.vy = bv.y; this.vz = bv.z || 0;
      this.q = uprightQuat(ld); this.wx = this.wy = this.wz = 0; this.throttle = 0; this.assistActive = false;
      this.angle = Math.atan2(ld.x, ld.y); this.omega = 0;
      if (this.rov) this.stepRover(dt);
      this.checkDock();
      return;
    }

    var rel = this.relativeToBody(this.body);
    var d = rel.dist || 1;
    var alt = rel.alt;
    if (this.visited[this.body] == null) { this.visited[this.body] = true; if (this.body !== "verdant" && this.airborne) this.events.push({ type: "enterSOI", body: this.body }); }
    var mass = this.mass();
    var info = this.engineInfo();
    var thrustN = 0;
    var throttle = this.eva ? 0 : this.throttle;
    if (throttle > 0 && info.thrust > 0) thrustN = this.burnFuel(dt, throttle);
    this.autoStageCheck();
    var nose = this.noseDir();
    var acc = { x: 0, y: 0, z: 0 };
    /* thrust along the nose */
    if (thrustN > 0) acc = addScaled(acc, nose, thrustN / mass);
    /* gravity of the body whose sphere of influence holds the ship, plus the fall of that body's frame */
    var fa = this.frameAccel(this.body, this.missionTime);
    var gSelf = gravVec(b.mu, rel.x, rel.y, rel.z);
    acc.x += gSelf.x + fa.x; acc.y += gSelf.y + fa.y; acc.z += gSelf.z + fa.z;
    /* atmosphere drag and lift (air-relative velocity) */
    var relv = { x: rel.vx, y: rel.vy, z: rel.vz };
    var speed = len3(relv.x, relv.y, relv.z);
    var inAtmo = b.atmo > 0 && alt < b.atmo && alt > -40;
    var rho = 0;
    if (inAtmo) {
      rho = b.rho0 * Math.exp(-Math.max(alt, 0) / b.scaleH);
      var CdA = 0.22 + 0.012 * this.stackCount + 0.035 * this.fins + 0.02 * (this.wingCount || 0) - 0.06 * (this.fairingCount || 0);
      if (CdA < 0.1) CdA = 0.1;
      if (this.chuteOpen > 0) CdA += 0.32 * mass * this.chuteOpen;
      if (speed > 0.01) {
        var dragN = 0.5 * rho * speed * speed * CdA;
        var dragAcc = dragN / mass;
        acc.x += -relv.x / speed * dragAcc; acc.y += -relv.y / speed * dragAcc; acc.z += -relv.z / speed * dragAcc;
        /* wings and fins: lift against the angle of attack, turning speed into lift */
        if ((this.wingCount > 0 || this.fins > 0) && speed > 25) {
          var vdir = { x: relv.x / speed, y: relv.y / speed, z: relv.z / speed };
          var ndv = dot3(nose, vdir);
          var liftVec = { x: nose.x - vdir.x * ndv, y: nose.y - vdir.y * ndv, z: nose.z - vdir.z * ndv };
          var ll = len3(liftVec.x, liftVec.y, liftVec.z);
          var aoa = Math.acos(clamp(ndv, -1, 1));
          if (ll > 1e-4 && aoa > 0.01) {
            var liftA = (0.000016 * this.wingCount + 0.000006 * this.fins) * rho * speed * speed * clamp(aoa, 0, 0.5) * (aoa > 2.9 ? 0 : 1);
            acc.x += liftVec.x / ll * liftA; acc.y += liftVec.y / ll * liftA; acc.z += liftVec.z / ll * liftA;
          }
        }
      }
      /* Re-entry heating and ablator */
      var dense = clamp(1 - alt / b.atmo, 0, 1);
      var heatRate = dense * Math.pow(speed / 2600, 3) * (b.id === "ember" ? 1.6 : 1);
      if (speed > 1400) {
        var dh = heatRate * dt * 0.45;
        if (dh > 0 && this.heat <= 0.15 && this.heat + dh > 0.15) this.events.push({ type: "reentry" });
        this.heat = Math.min(2, this.heat + dh);
        if (this.ablatorMax > 0 && this.ablator > 0 && this.heat > 0.1) this.ablator = Math.max(0, this.ablator - heatRate * dt * 2.2);
      } else this.heat = Math.max(0, this.heat - dt * 0.25);
      var burnSpeed = b.id === "ember" ? 2100 : 3000;
      if (this.heat > 1 && speed > burnSpeed && this.ablator <= 0) {
        this.crashed = true; this.active = false; this.landedOn = this.body; this.result = "burned";
        this.events.push({ type: "crashed", on: this.body, speed: speed, burned: true });
        return;
      }
    } else if (this.heat > 0) this.heat = Math.max(0, this.heat - dt * 0.3);

    /* Landing assist: a powered descent autopilot near any airless or thin-air body. High up it brakes
       the orbital speed and drops; lower down it follows a braking curve to a soft touchdown. */
    this.assistActive = false;
    if (this.landingAssist && this.body !== "verdant" && this.airborne && !this.crashed) {
      var rhat = { x: rel.x / d, y: rel.y / d, z: rel.z / d };
      var vr = dot3(relv, rhat);
      var vtVec = { x: relv.x - rhat.x * vr, y: relv.y - rhat.y * vr, z: relv.z - rhat.z * vr };
      var aMaxNow = info.thrust > 0 ? (info.thrust * 1000 / mass) : 0;
      var gRad = b.mu / (d * d) + dot3(fa, rhat);
      var altEff = Math.max(0, alt);
      var safeV = Math.sqrt(Math.max(0, 2 * aMaxNow * 0.5 * Math.max(0, altEff - 12)));
      var wantR = -clamp(safeV * 0.64, 1.6, 560);
      var aRad = (wantR - vr) * 3.4 + gRad;
      /* high up the autopilot may thrust a little toward the body to start the dive quickly;
         near the ground it never thrusts downward */
      if (aRad < 0) aRad = alt > 1500 ? Math.max(aRad, -aMaxNow * 0.35) : 0;
      /* brake horizontally (clamped so the vertical channel keeps its share close to the ground) */
      var hMax = alt > 2000 ? 1.0 : 0.55;
      var hx = -vtVec.x * 2.2, hy = -vtVec.y * 2.2, hz = -vtVec.z * 2.2, hLen = len3(hx, hy, hz);
      var hCap = aMaxNow * hMax;
      if (hLen > hCap && hLen > 0) { hx *= hCap / hLen; hy *= hCap / hLen; hz *= hCap / hLen; }
      var des = { x: rhat.x * aRad + hx, y: rhat.y * aRad + hy, z: rhat.z * aRad + hz };
      var maxA = aMaxNow * 0.92;
      var dm = len3(des.x, des.y, des.z);
      if (dm > maxA && dm > 0) { des.x *= maxA / dm; des.y *= maxA / dm; des.z *= maxA / dm; }
      /* only burn what the guidance asks for: no fuel is spent when the ship is coasting or hovering */
      var demand = aMaxNow > 0 ? clamp(dm / aMaxNow, 0, 1) : 0;
      if (demand > 0.01 && info.thrust > 0 && this.remainingFuel() > 0.00001) {
        this.burnFuel(dt, Math.min(1, demand * 1.06));
        acc.x += des.x; acc.y += des.y; acc.z += des.z;
        this.assistActive = true;
        this.assistDir = norm3(des);
      } else {
        this.assistDir = rhat;
      }
    } else this.assistDir = null;

    /* Attitude control and integration */
    if (!this.airborne) {
      /* on the pad: locked upright, launches when thrust beats weight */
      var pad = { x: 0, y: C.R, z: 0 };
      this.x = pad.x; this.y = pad.y; this.z = pad.z; this.vx = 0; this.vy = 0; this.vz = 0;
      this.q = [0, 0, 0, 1]; this.wx = this.wy = this.wz = 0; this.angle = 0; this.omega = 0; this.landDir = { x: 0, y: 1, z: 0 };
      var thrustAcc0 = thrustN > 0 ? thrustN / mass : 0;
      var gPad = C.MU / (C.R * C.R);
      if (thrustAcc0 > gPad + 0.05) {
        this.airborne = true; this.liftoffTime = this.missionTime;
        this.events.push({ type: "liftoff" });
        this.vy += (thrustAcc0 - gPad) * dt;
        this.y += this.vy * dt;
      }
    } else {
      this.stepAttitude(dt, rel, inAtmo ? speed : rel.speed, inAtmo);
      this.vx += acc.x * dt; this.vy += acc.y * dt; this.vz += acc.z * dt;
      this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
    }
    /* Chute opening animation and auto-deploy */
    if (this.chuteDeployed) this.chuteOpen = Math.min(1, this.chuteOpen + dt / 1.15);
    else if (this.hasChute && this.airborne && b.atmo > 0 && this.body === "verdant" && alt < 1100 && alt > 20 && this.radialSpeed() < 0 && rel.speed < 2200) {
      this.deployChute(false);
    }
    /* Landing and crash checks (3D sphere contact) */
    var rel2 = this.relativeToBody(this.body);
    if (this.airborne && this.active) {
      if (b.landable && rel2.dist <= b.radius) {
        var rh2 = { x: rel2.x / (rel2.dist || 1), y: rel2.y / (rel2.dist || 1), z: rel2.z / (rel2.dist || 1) };
        var relRad = rel2.vx * rh2.x + rel2.vy * rh2.y + rel2.vz * rh2.z;
        if (relRad < 0) {
          this.lastImpact = rel2.speed;
          if (rel2.speed < b.landMax) {
            this.landed = true; this.airborne = false; this.landedOn = this.body;
            this.landDir = rh2; this.landAngle = Math.atan2(rh2.x, rh2.y);
            this.q = uprightQuat(rh2); this.wx = this.wy = this.wz = 0;
            this.angle = this.landAngle; this.omega = 0;
            this.vx = bv.x; this.vy = bv.y; this.vz = bv.z || 0;
            this.x = bp.x + rh2.x * b.radius; this.y = bp.y + rh2.y * b.radius; this.z = (bp.z || 0) + rh2.z * b.radius;
            this.throttle = 0;
            /* choose a tangent heading for the rover */
            var e0 = { x: 0, y: 0, z: 1 };
            var hd = cross3(rh2, e0); var hl2 = len3(hd.x, hd.y, hd.z);
            if (hl2 < 0.05) { hd = cross3(rh2, { x: 1, y: 0, z: 0 }); hl2 = len3(hd.x, hd.y, hd.z) || 1; }
            this.heading = { x: hd.x / hl2, y: hd.y / hl2, z: hd.z / hl2 };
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
    /* Orbit holding per body (coasting without thrust) */
    if (this.orbitHoldBy == null) this.orbitHoldBy = {};
    if (this.airborne && !this.crashed) {
      var el = this.elements(this.body);
      var minPe = this.body === "verdant" ? 70000 : (b.radius * 0.22);
      var reason = this.body !== "solace" && !el.escape && el.pe >= minPe;
      if (reason && throttle <= 0.001 && !this.landingAssist) this.orbitHoldBy[this.body] = (this.orbitHoldBy[this.body] || 0) + dt;
      else if (throttle > 0.02) this.orbitHoldBy[this.body] = 0;
      this.orbitHold = this.orbitHoldBy.verdant || 0;
    }
    this.checkDock();
    var newAlt = alt;
    if (newAlt > this.maxAlt) this.maxAlt = newAlt;
    var speedNow = this.speed();
    if (speedNow > this.maxSpeed) this.maxSpeed = speedNow;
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

  /* ---------------------------------------------------------- EVA (3D) */
  SLSim.prototype.tangentFor = function (rhat) {
    var t = cross3(rhat, { x: 0, y: 0, z: 1 }); var tl = len3(t.x, t.y, t.z);
    if (tl < 0.08) { t = cross3(rhat, { x: 1, y: 0, z: 0 }); tl = len3(t.x, t.y, t.z) || 1; }
    return { x: t.x / tl, y: t.y / tl, z: t.z / tl };
  };
  SLSim.prototype.startEva = function () {
    if (this.eva || this.crew <= 0 || !this.active || this.crashed) return false;
    var b = this.bodyObj();
    var rel = this.relativeToBody(this.body);
    var d = rel.dist || 1, rhat = { x: rel.x / d, y: rel.y / d, z: rel.z / d };
    var t = this.tangentFor(rhat);
    if (this.landed) {
      this.eva = {
        body: this.body,
        rx: (this.landDir.x * b.radius) + t.x * 3.2, ry: (this.landDir.y * b.radius) + t.y * 3.2, rz: (this.landDir.z * b.radius) + t.z * 3.2,
        vx: 0, vy: 0, vz: 0, prop: 25, onGround: true, ax: 0, ay: 0, az: 0, facing: 0
      };
    } else {
      this.eva = {
        body: this.body, rx: rel.x + rhat.x * 16, ry: rel.y + rhat.y * 16, rz: rel.z + rhat.z * 16,
        vx: rel.vx + t.x * 1.5, vy: rel.vy + t.y * 1.5, vz: rel.vz + t.z * 1.5,
        prop: 25, onGround: false, ax: 0, ay: 0, az: 0, facing: 0
      };
    }
    if (!this.landed) { this.evaSpace = true; }
    if (this.landed && this.body !== "verdant") this.evaBodies[this.body] = true;
    this.events.push({ type: "eva", body: this.body });
    return true;
  };
  SLSim.prototype.evaDistance = function () {
    if (!this.eva) return 0;
    var ev = this.eva, b = BODY[ev.body], bp = D.bodyPos(b, this.missionTime);
    return len3((this.x - bp.x) - ev.rx, (this.y - bp.y) - ev.ry, (this.z - (bp.z || 0)) - ev.rz);
  };
  SLSim.prototype.boardEva = function (force) {
    if (!this.eva) return false;
    var ladderWalk = !!(this.hasLadder && this.eva.onGround && this.eva.body === this.body);
    if (!force && this.evaDistance() > 30 && !ladderWalk) return false;
    if (this.eva.onGround && this.body !== this.eva.body) return false;
    this.eva = null; this.events.push({ type: "boarded" });
    return true;
  };
  SLSim.prototype.stepEva = function (dt) {
    var ev = this.eva, b = BODY[ev.body];
    if (!b) { this.eva = null; return; }
    var bp = D.bodyPos(b, this.missionTime), bv = D.bodyVel(b, this.missionTime);
    var d = len3(ev.rx, ev.ry, ev.rz) || 1;
    var rhat = { x: ev.rx / d, y: ev.ry / d, z: ev.rz / d };
    var mu = b.mu;
    var inp = { x: ev.ax || 0, y: ev.ay || 0, z: ev.az || 0 };
    var mag = len3(inp.x, inp.y, inp.z);
    if (mag > 0 && (ev.prop > 0 || ev.onGround)) {
      ev.vx += inp.x * dt; ev.vy += inp.y * dt; ev.vz += inp.z * dt;
      if (!ev.onGround) ev.prop = Math.max(0, ev.prop - mag * dt);
    }
    /* gravity of the cadet's body */
    var gm = mu / (d * d * d);
    ev.vx -= ev.rx * gm * dt; ev.vy -= ev.ry * gm * dt; ev.vz -= ev.rz * gm * dt;
    ev.rx += ev.vx * dt; ev.ry += ev.vy * dt; ev.rz += ev.vz * dt;
    d = len3(ev.rx, ev.ry, ev.rz) || 1;
    if (d <= b.radius) {
      /* stand on the surface: remove the radial velocity, keep tangential walking */
      rhat = { x: ev.rx / d, y: ev.ry / d, z: ev.rz / d };
      var vr = ev.vx * rhat.x + ev.vy * rhat.y + ev.vz * rhat.z;
      ev.vx -= rhat.x * vr; ev.vy -= rhat.y * vr; ev.vz -= rhat.z * vr;
      var fr = Math.exp(-6 * dt);
      ev.vx *= fr; ev.vy *= fr; ev.vz *= fr;
      if (ev.onGround) {
        /* walking: only the tangent part of the input pushes the cadet */
        var dotI = inp.x * rhat.x + inp.y * rhat.y + inp.z * rhat.z;
        ev.vx += (inp.x - rhat.x * dotI) * dt; ev.vy += (inp.y - rhat.y * dotI) * dt; ev.vz += (inp.z - rhat.z * dotI) * dt;
      }
      ev.rx = rhat.x * b.radius; ev.ry = rhat.y * b.radius; ev.rz = rhat.z * b.radius;
      ev.onGround = true;
    } else {
      if (d > b.radius + 1.5) ev.onGround = false;
    }
    /* tether to ship if too far */
    var sx = this.x - bp.x, sy = this.y - bp.y, sz = this.z - (bp.z || 0);
    var dx = ev.rx - sx, dy = ev.ry - sy, dz = ev.rz - sz, sd = len3(dx, dy, dz);
    if (!isFinite(sd)) sd = 0;
    if (sd > 140) {
      var k = 140 / sd;
      ev.rx = sx + dx * k; ev.ry = sy + dy * k; ev.rz = sz + dz * k;
      var nx2 = dx / sd, ny2 = dy / sd, nz2 = dz / sd;
      var vrad = ev.vx * nx2 + ev.vy * ny2 + ev.vz * nz2;
      if (vrad > 0) { ev.vx -= nx2 * vrad; ev.vy -= ny2 * vrad; ev.vz -= nz2 * vrad; }
    }
    if (ev.onGround && b.id !== "verdant") this.evaBodies[b.id] = true;
  };
  SLSim.prototype.evaWorld = function () {
    if (!this.eva) return null;
    var ev = this.eva, b = BODY[ev.body], bp = D.bodyPos(b, this.missionTime), bv = D.bodyVel(b, this.missionTime);
    return { x: bp.x + ev.rx, y: bp.y + ev.ry, z: (bp.z || 0) + ev.rz, vx: ev.vx + bv.x, vy: ev.vy + bv.y, vz: ev.vz + (bv.z || 0), onGround: ev.onGround, prop: ev.prop, body: ev.body, rx: ev.rx, ry: ev.ry, rz: ev.rz, ax: ev.ax || 0, ay: ev.ay || 0, az: ev.az || 0 };
  };

  /* ---------------------------------------------------------- rover (drives over the sphere) */
  SLSim.prototype.canDeployRover = function () {
    return !!(this.hasRover && !this.rov && this.landed && !this.crashed && this.active);
  };
  SLSim.prototype.deployRover = function () {
    if (!this.canDeployRover()) return false;
    var dir = norm3(this.landDir || { x: 0, y: 1, z: 0 });
    var t = this.tangentFor(dir);
    var ang = Math.atan2(dir.x, dir.y);
    this.rov = { body: this.body, dir: dir, head: t, ang: ang + 0.03, headAng: Math.atan2(t.x, t.y), rv: 0, drive: 0, odo: 0, battery: 100, wheel: 0 };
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
    if (!r.dir) { r.dir = norm3(this.landDir || { x: 0, y: 1, z: 0 }); r.head = this.tangentFor(r.dir); }
    /* roll along the great circle in the heading direction */
    var step = (r.rv * dt) / b.radius;
    var nd = norm3({ x: r.dir.x + r.head.x * step, y: r.dir.y + r.head.y * step, z: r.dir.z + r.head.z * step });
    var hd = { x: r.head.x - nd.x * dot3(r.head, nd), y: r.head.y - nd.y * dot3(r.head, nd), z: r.head.z - nd.z * dot3(r.head, nd) };
    var hl = len3(hd.x, hd.y, hd.z) || 1;
    r.dir = nd; r.head = { x: hd.x / hl, y: hd.y / hl, z: hd.z / hl };
    r.ang = Math.atan2(nd.x, nd.y); r.headAng = Math.atan2(r.head.x, r.head.y);
    r.odo = (r.odo || 0) + Math.abs(r.rv) * dt;
    r.wheel = (r.wheel || 0) + (r.rv * dt) / 0.24;
  };
  SLSim.prototype.roverWorld = function () {
    if (!this.rov) return null;
    var b = BODY[this.rov.body] || BODY.verdant, bp = D.bodyPos(b, this.missionTime);
    var dir = this.rov.dir || norm3(this.landDir || { x: 0, y: 1, z: 0 });
    return { x: bp.x + dir.x * b.radius, y: bp.y + dir.y * b.radius, z: (bp.z || 0) + dir.z * b.radius, body: b.id };
  };

  SLSim.prototype.plantFlag = function () {
    if (!this.eva && !this.landed) return false;
    var b = this.bodyObj();
    if (this.eva && !this.eva.onGround && !this.landed) return false;
    var rel;
    if (this.eva) rel = { x: this.eva.rx, y: this.eva.ry, z: this.eva.rz };
    else { var r = this.relativeToBody(this.body); rel = { x: r.x, y: r.y, z: r.z }; }
    var d = len3(rel.x, rel.y, rel.z) || 1;
    var ex = rel.x / d * (b.radius + 0.5), ey = rel.y / d * (b.radius + 0.5), ez = rel.z / d * (b.radius + 0.5);
    var bp = D.bodyPos(b, this.missionTime);
    this.flags.push({ body: this.body, rx: ex, ry: ey, rz: ez, x: bp.x + ex, y: bp.y + ey, z: (bp.z || 0) + ez });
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
    var biome = D.biomeFor(b, rel.x, rel.y, alt, rel.z);
    return { body: b, bodyId: b.id, situation: sit, biome: biome, landed: landed, alt: alt };
  };
  SLSim.prototype.roverContext = function () {
    if (!this.rov) return null;
    var b = BODY[this.rov.body] || BODY.verdant;
    var dir = this.rov.dir || { x: 0, y: 1, z: 0 };
    var rx = dir.x * b.radius, ry = dir.y * b.radius, rz = dir.z * b.radius;
    return { body: b, bodyId: b.id, situation: "landed", biome: D.biomeFor(b, rx, ry, 0, rz), landed: true, alt: 0 };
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

  /* ---------------------------------------------------------- maneuver nodes (3D: prograde, radial, normal) */
  SLSim.prototype.setNode = function (t, dvPro, dvRad, dvNor) {
    if (!this.active || this.landed || this.crashed) return null;
    if (t == null) t = this.missionTime + 60;
    if (t < this.missionTime + 2) t = this.missionTime + 2;
    /* propagate the current state forward to the node time to get the local frame there */
    var arr = this.propagate(this.missionTime, t, null, 20);
    var st = arr.length ? arr[arr.length - 1] : null;
    if (!st) return null;
    var bid = this.bodyAt(st.x, st.y, st.z, t), bb = BODY[bid] || BODY.solace;
    var bp = D.bodyPos(bb, t), bv = D.bodyVel(bb, t);
    var rx = st.x - bp.x, ry = st.y - bp.y, rz = st.z - (bp.z || 0);
    var sx = st.vx - bv.x, sy = st.vy - bv.y, sz = st.vz - (bv.z || 0);
    var rl = len3(rx, ry, rz) || 1, sl = len3(sx, sy, sz) || 1;
    var pro = { x: sx / sl, y: sy / sl, z: sz / sl };
    var rad = { x: rx / rl, y: ry / rl, z: rz / rl };
    var h = cross3(rad, pro), hl = len3(h.x, h.y, h.z);
    var nor = hl > 1e-5 ? { x: h.x / hl, y: h.y / hl, z: h.z / hl } : { x: 0, y: 0, z: 1 };
    var a = dvPro || 0, b = dvRad || 0, c = dvNor || 0;
    var dvx = pro.x * a + rad.x * b + nor.x * c;
    var dvy = pro.y * a + rad.y * b + nor.y * c;
    var dvz = pro.z * a + rad.z * b + nor.z * c;
    this.node = { t: t, dvPro: a, dvRad: b, dvNor: c, dvx: dvx, dvy: dvy, dvz: dvz, burnTime: 0 };
    return this.node;
  };
  SLSim.prototype.nodeDv = function () { return this.node ? len3(this.node.dvx, this.node.dvy, this.node.dvz || 0) : 0; };
  SLSim.prototype.executeNode = function () {
    if (!this.node) return { ok: false, reason: "No maneuver node." };
    var node = this.node;
    var dv = len3(node.dvx, node.dvy, node.dvz || 0);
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
    node.burnTime = isp * C.G0 > 0 ? Math.round(fuelKg / ((info.thrust * 1000) / ve)) : 0;
    /* take the fuel from the current stage and boosters first */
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
    this.vx += node.dvx * k; this.vy += node.dvy * k; this.vz += (node.dvz || 0) * k;
    /* point the nose along the burn for the visuals */
    var dir = { x: node.dvx / dv, y: node.dvy / dv, z: (node.dvz || 0) / dv };
    this.q = qFromTo({ x: 0, y: 1, z: 0 }, dir); this.wx = this.wy = this.wz = 0;
    var nose = this.noseDir(); this.angle = Math.atan2(nose.x, nose.y); this.omega = 0;
    var used = dv * k;
    this.node = null;
    this.events.push({ type: "nodeBurn", dv: used, full: fraction >= 0.999 });
    return { ok: true, dv: used, full: fraction >= 0.999, fuel: fuelKg / 1000 };
  };

  /* ---------------------------------------------------------- propagation and 3D orbits */
  SLSim.prototype.propagate = function (fromT, toT, dv, dt) {
    /* Returns sampled points from fromT to toT. dv (optional) is applied at the start. */
    var x = this.x, y = this.y, z = this.z, vx = this.vx, vy = this.vy, vz = this.vz;
    if (dv) { vx += dv.x || 0; vy += dv.y || 0; vz += dv.z || 0; }
    var out = [];
    var dtStep = dt || 20, steps = Math.min(400, Math.max(1, Math.ceil((toT - fromT) / dtStep)));
    dtStep = (toT - fromT) / steps;
    var t = fromT;
    for (var i = 0; i < steps; i++) {
      for (var sub = 0; sub < 2; sub++) {
        var h = dtStep / 2, g = this.gravityAt(x, y, z, t + h * sub);
        vx += g.x * h; vy += g.y * h; vz += g.z * h;
        x += vx * h; y += vy * h; z += vz * h;
      }
      t += dtStep;
      var hit = false;
      for (var k = 0; k < BODIES.length; k++) {
        var bb = BODIES[k]; if (!bb.landable) continue;
        var bp = D.bodyPos(bb, t), d = len3(x - bp.x, y - bp.y, z - (bp.z || 0));
        if (d < bb.radius + 2000) { hit = true; break; }
      }
      out.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, t: t, hit: hit });
      if (hit) break;
      if (len3(x, y, z) > 400000000) break;
    }
    return out;
  };
  SLSim.prototype.predictPoints = function (node, steps, dt) {
    /* Whole-flight prediction including an optional maneuver node burn. */
    var pts = [], x = this.x, y = this.y, z = this.z, vx = this.vx, vy = this.vy, vz = this.vz, t = this.missionTime;
    var hasNode = !!(node && node.dvx != null);
    if (hasNode && node.t <= t + 0.5) { vx += node.dvx; vy += node.dvy; vz += (node.dvz || 0); hasNode = false; }
    var step = dt || 26, count = steps || 560;
    for (var i = 0; i < count; i++) {
      if (hasNode && t + step >= node.t) {
        var frac = clamp((node.t - t) / step, 0, 1);
        for (var q = 0; q < 2; q++) {
          var h = step * (q === 0 ? frac : 1 - frac) / 2;
          if (q === 1) { vx += node.dvx; vy += node.dvy; vz += (node.dvz || 0); hasNode = false; }
          if (h <= 0) continue;
          var g = this.gravityAt(x, y, z, t + step * (q === 0 ? 0 : frac));
          vx += g.x * h; vy += g.y * h; vz += g.z * h; x += vx * h; y += vy * h; z += vz * h;
        }
        t += step;
      } else {
        for (var s = 0; s < 2; s++) {
          var hh = step / 2, g2 = this.gravityAt(x, y, z, t + hh * s);
          vx += g2.x * hh; vy += g2.y * hh; vz += g2.z * hh;
          x += vx * hh; y += vy * hh; z += vz * hh;
        }
        t += step;
      }
      /* surface collision */
      var hitBody = null;
      for (var k = 0; k < BODIES.length; k++) {
        var bb = BODIES[k]; if (!bb.landable) continue;
        var bp = D.bodyPos(bb, t), d = len3(x - bp.x, y - bp.y, z - (bp.z || 0));
        if (d < bb.radius + 1000) { hitBody = bb; break; }
      }
      pts.push({ x: x, y: y, z: z, t: t, hit: !!hitBody });
      if (hitBody) break;
      if (len3(x, y, z) > 400000000) break;
    }
    return pts;
  };
  SLSim.prototype.elements = function (bodyId) {
    var b = BODY[bodyId || this.body] || BODY.verdant;
    var rel = this.relativeToBody(b.id);
    var rx = rel.x, ry = rel.y, rz = rel.z, vx = rel.vx, vy = rel.vy, vz = rel.vz, mu = b.mu, radius = b.radius;
    var r = len3(rx, ry, rz) || 1, v2 = vx * vx + vy * vy + vz * vz;
    var h = cross3({ x: rx, y: ry, z: rz }, { x: vx, y: vy, z: vz });
    var hmag = len3(h.x, h.y, h.z);
    var rv = rx * vx + ry * vy + rz * vz;
    var ex = ((v2 - mu / r) * rx - rv * vx) / mu;
    var ey = ((v2 - mu / r) * ry - rv * vy) / mu;
    var ez = ((v2 - mu / r) * rz - rv * vz) / mu;
    var e = len3(ex, ey, ez);
    var energy = v2 / 2 - mu / r;
    var a = Math.abs(energy) > 1e-12 ? -mu / (2 * energy) : Infinity;
    var apo, pe;
    if (energy < 0) { apo = a * (1 + e) - radius; pe = a * (1 - e) - radius; }
    else { apo = Infinity; pe = a * (1 - e) - radius; }
    var period = energy < 0 ? 2 * Math.PI * Math.sqrt(Math.pow(a, 3) / mu) : Infinity;
    var inc = hmag > 1e-9 ? Math.acos(clamp(Math.abs(h.z) / hmag, 0, 1)) : 0;
    var peDir = e > 1e-6 ? { x: ex / e, y: ey / e, z: ez / e } : { x: rx / r, y: ry / r, z: rz / r };
    return {
      e: e, a: a, apo: apo, pe: pe, period: period, escape: energy >= 0, argPeri: Math.atan2(ey, ex),
      inc: inc, incDeg: inc * 180 / Math.PI, h: hmag, hvec: h, evec: { x: ex, y: ey, z: ez }, peDir: peDir,
      energy: energy, r: r, body: b.id, mu: mu
    };
  };
  /* Time to the next apoapsis / periapsis for the HUD orbital clock. */
  SLSim.prototype.orbitTiming = function (bodyId) {
    var b = BODY[bodyId || this.body] || BODY.verdant;
    var rel = this.relativeToBody(b.id);
    var r = len3(rel.x, rel.y, rel.z) || 1, v2 = rel.vx * rel.vx + rel.vy * rel.vy + rel.vz * rel.vz, mu = b.mu;
    var energy = v2 / 2 - mu / r;
    if (energy >= 0) return { escape: true, apo: Infinity, pe: Infinity, period: Infinity, tAp: Infinity, tPe: Infinity, a: Infinity, e: 1 };
    var a = -mu / (2 * energy);
    var el = this.elements(b.id);
    var e = el.e, rv = rel.x * rel.vx + rel.y * rel.vy + rel.z * rel.vz;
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
    this.x = bp.x; this.y = bp.y + r; this.z = bp.z || 0;
    this.q = [0, 0, 0, 1]; this.wx = this.wy = this.wz = 0; this.angle = 0; this.omega = 0;
    this.landDir = { x: 0, y: 1, z: 0 }; this.landAngle = 0; this.heading = { x: 1, y: 0, z: 0 };
    this.throttle = 0; this.warp = 1; this.chuteDeployed = false; this.chuteOpen = 0;
    this.landed = false; this.airborne = true; this.crashed = false; this.result = null; this.landedOn = null; this.landedEvent = null;
    this.flagPlanted = false; this.landingAssist = false; this.docked = false; this.heat = 0; this.node = null;
    this.rov = null; this.ablator = this.ablatorMax || 0;
    this.eva = null; this.orbitHold = 0; this.orbitHoldBy = {}; this.inCinderSOI = bodyId === "cinder"; this.body = bodyId;
    if (b.atmo > 0 && alt < b.atmo) {
      this.vx = bv.x; this.vy = bv.y - (retro ? 30 : 0); this.vz = bv.z || 0;
    } else {
      var v = Math.sqrt(b.mu / r) * (circular === false ? 0.86 : 1);
      this.vx = bv.x + (retro ? -v : v); this.vy = bv.y; this.vz = bv.z || 0;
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
    var nose = this.noseDir();
    var inBody = this.body !== "verdant" && this.body !== "solace";
    var relShow = this.body === "solace" ? { speed: sp, alt: alt } : rel;
    return {
      rho: rho, q: 0.5 * rho * relShow.speed * relShow.speed, mach: relShow.speed / 300,
      twr: mNow > 0 ? (info.thrust * 1000 * this.throttle) / (mNow * C.G0) : 0,
      x: this.x, y: this.y, z: this.z, vx: this.vx, vy: this.vy, vz: this.vz,
      angle: this.angle, omega: this.omega, wx: this.wx, wy: this.wy, wz: this.wz,
      pitchDeg: Math.atan2(nose.x, nose.y) * 180 / Math.PI, yawDeg: Math.atan2(nose.z, Math.hypot(nose.x, nose.y)) * 180 / Math.PI,
      nose: nose, sasMode: this.sasMode || "prograde", incDeg: el.incDeg || 0,
      alt: alt, relAlt: relShow.alt, relSpeed: relShow.speed, body: this.body, bodyName: vb.name,
      speed: sp, vs: (rel.vx * rel.x + rel.vy * rel.y + rel.vz * rel.z) / (rel.dist || 1),
      apo: el.apo, pe: el.pe, ecc: el.e, escape: el.escape, period: el.period,
      inCinderSOI: this.body === "cinder", inBodySOI: inBody,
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
      rov: this.rov ? { body: this.rov.body, ang: this.rov.ang, rv: this.rov.rv, odo: this.rov.odo || 0, battery: this.rov.battery, head: this.rov.headAng || 0, dir: this.rov.dir, heading: this.rov.head } : null,
      eva: this.eva ? this.evaWorld() : null, evaDist: this.eva ? this.evaDistance() : 0,
      scienceCount: this.scienceData.length, scienceTotal: this.scienceTotal(), hasAntenna: this.hasAntenna, hasDock: this.hasDock,
      node: this.node ? { t: this.node.t, dv: this.nodeDv(), dvPro: this.node.dvPro, dvRad: this.node.dvRad, dvNor: this.node.dvNor || 0, in: this.node.t - this.missionTime } : null,
      flags: this.flags.length, visited: Object.keys(this.visited)
    };
  };

  var API = { SLSim: SLSim, FIXED: FIXED, clamp: clamp, wrap: wrap, len: len };
  if (typeof window !== "undefined") window.SLPhysics = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})();

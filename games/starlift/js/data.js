/* Starlift Program — parts, contracts and shared constants. Original game data. */
(function () {
  "use strict";

  var PARTS = {
    pod: {
      id: "pod", name: "Kestrel MK1", short: "Kestrel Pod", kind: "Command", stack: true,
      dry: 0.8, fuel: 0, cost: 1000, crew: 1, h: 2.2,
      desc: "A snug one-seat command pod with a round porthole and a heat-shielded belly."
    },
    probe: {
      id: "probe", name: "Wren Core", short: "Wren Probe", kind: "Command", stack: true,
      dry: 0.3, fuel: 0, cost: 500, crew: 0, h: 1.4, unlock: "reach_space",
      desc: "A tiny uncrewed brain box. Lighter than a pod, but it cannot sign for a landing."
    },
    dove: {
      id: "dove", name: "Dove T100", short: "Dove T100", kind: "Tank", stack: true,
      dry: 0.25, fuel: 1.0, cost: 150, h: 2.2,
      desc: "A slim aluminium tank for short hops and upper stages."
    },
    sparrow: {
      id: "sparrow", name: "Sparrow T200", short: "Sparrow T200", kind: "Tank", stack: true,
      dry: 0.4, fuel: 2.5, cost: 300, h: 3.0,
      desc: "The dependable middle-weight tank. Pairs well with the Pip engine."
    },
    albatross: {
      id: "albatross", name: "Albatross T400", short: "Albatross T400", kind: "Tank", stack: true,
      dry: 0.8, fuel: 5.0, cost: 500, h: 4.0, unlock: "reach_space",
      desc: "A tall core tank with five tonnes of propellant and a striped waist."
    },
    pip: {
      id: "pip", name: "Pip Engine", short: "Pip Engine", kind: "Engine", stack: true,
      dry: 0.3, fuel: 0, cost: 600, thrust: 75, isp: 320, h: 1.4,
      desc: "A small liquid engine. Throttleable, restartable and gentle on fuel."
    },
    skipper: {
      id: "skipper", name: "Skipper Engine", short: "Skipper Engine", kind: "Engine", stack: true,
      dry: 1.2, fuel: 0, cost: 1500, thrust: 210, isp: 330, h: 1.8, unlock: "reach_space",
      desc: "A broad-bell core engine that lifts heavy stacks off the pad."
    },
    heron: {
      id: "heron", name: "Heron Vac Engine", short: "Heron Vac", kind: "Engine", stack: true,
      dry: 0.8, fuel: 0, cost: 1400, thrust: 95, isp: 380, h: 1.8, unlock: "cinder_flyby",
      desc: "A long vacuum bell. Thirsty at sea level, brilliant in space."
    },
    alder: {
      id: "alder", name: "Alder Booster", short: "Alder Booster", kind: "Booster", radial: true,
      dry: 0.6, fuel: 3.0, cost: 900, thrust: 240, isp: 220, h: 3.4, unlock: "orbit_verdant",
      desc: "A strap-on solid booster. Fires at liftoff and drops away when empty."
    },
    chute: {
      id: "chute", name: "Canopy Chute", short: "Canopy Chute", kind: "Recovery", stack: true,
      dry: 0.1, fuel: 0, cost: 200, h: 0.9,
      desc: "A bright recovery canopy. Deploys low and slow to bring the crew home."
    },
    clamp: {
      id: "clamp", name: "Clamp Decoupler", short: "Clamp Ring", kind: "Stage", stack: true,
      dry: 0.15, fuel: 0, cost: 200, h: 0.55,
      desc: "A ring that lets a spent lower stage fall away cleanly."
    },
    fin: {
      id: "fin", name: "Kestrel Fin", short: "Kestrel Fin", kind: "Aero", radial: true,
      dry: 0.05, fuel: 0, cost: 100, h: 1.3,
      desc: "A pair of swept fins. Keeps the rocket pointed along its path in air."
    }
  };

  var PART_ORDER = ["pod", "probe", "dove", "sparrow", "albatross", "pip", "skipper", "heron", "alder", "chute", "clamp", "fin"];

  var BASE_UNLOCKED = ["pod", "dove", "sparrow", "pip", "chute", "clamp", "fin"];

  var CONTRACTS = [
    {
      id: "first_flight", name: "First Flight", reward: 1500, unlock: [],
      goal: "Reach 5,000 m and bring a crewed pod home safely.",
      detail: "A gentle hop above the clouds. Light the engine, let the rocket climb past 5 km, then cut the throttle and let the Canopy Chute lower you to a soft landing under 10 m/s."
    },
    {
      id: "reach_space", name: "Reach Space", reward: 2500, unlock: ["probe", "albatross", "skipper"],
      goal: "Carry a rocket above the 70 km space line.",
      detail: "The sky turns black at 70,000 m. A Skipper engine and an Albatross tank are now on the catalogue — build a taller stack and push through the upper air."
    },
    {
      id: "orbit_verdant", name: "Orbit Verdant", reward: 4000, unlock: ["alder"],
      goal: "Hold a stable orbit with apoapsis and periapsis above 70 km.",
      detail: "Climb out of the air, then pitch over and burn sideways. Watch the map: when both apoapsis and periapsis rise above 70 km, coast for a moment to prove the orbit. Alder boosters are unlocked."
    },
    {
      id: "cinder_flyby", name: "Cinder Flyby", reward: 5000, unlock: ["heron"],
      goal: "Enter the gravity sphere of Cinder, the pale moon.",
      detail: "Cinder circles Verdant far beyond low orbit. Raise your apoapsis until the path crosses Cinder's orbit, then coast and warp time. The Heron vacuum engine is unlocked."
    },
    {
      id: "cinder_landing", name: "Cinder Landing", reward: 8000, unlock: [],
      goal: "Soft-land a crewed pod on Cinder and plant the flag.",
      detail: "Arrive at Cinder, slow below 8 m/s and touch down. Landing Assist can hold a gentle descent if you have fuel. Plant the flag and bring the Starlift Programme its greatest headline."
    }
  ];

  var CONST = {
    R: 600000,
    G0: 9.80665,
    ATMO: 70000,
    RHO0: 1.225,
    SCALE_H: 8500,
    MOON_R: 90000,
    MOON_ORBIT: 2100000,
    MOON_G: 1.6,
    MOON_SOI: 180000,
    MOON_ANGLE0: 0.62,
    START_FUNDS: 6000,
    MIN_FUNDS: 2500,
    MAX_WARP: 500
  };
  CONST.MU = CONST.G0 * CONST.R * CONST.R;
  CONST.MOON_MU = CONST.MOON_G * CONST.MOON_R * CONST.MOON_R;
  CONST.MOON_PERIOD = 2 * Math.PI * Math.sqrt(Math.pow(CONST.MOON_ORBIT, 3) / CONST.MU);
  CONST.MOON_OMEGA = 2 * Math.PI / CONST.MOON_PERIOD;

  function cloneDesign(d) {
    d = d || {};
    return {
      stack: (d.stack || []).map(function (p) { return { uid: p.uid, id: p.id }; }),
      radials: (d.radials || []).map(function (p) { return { uid: p.uid, id: p.id, anchor: p.anchor == null ? 0 : p.anchor }; })
    };
  }

  function starterDesign() {
    return {
      stack: [
        { uid: "s1", id: "chute" },
        { uid: "s2", id: "pod" },
        { uid: "s3", id: "sparrow" },
        { uid: "s4", id: "pip" }
      ],
      radials: []
    };
  }

  function orbitDesign() {
    return {
      stack: [
        { uid: "o1", id: "chute" },
        { uid: "o2", id: "pod" },
        { uid: "o3", id: "sparrow" },
        { uid: "o4", id: "pip" },
        { uid: "o5", id: "clamp" },
        { uid: "o6", id: "albatross" },
        { uid: "o7", id: "skipper" }
      ],
      radials: []
    };
  }

  function isUnlocked(partId, unlocked) {
    var p = PARTS[partId];
    if (!p) return false;
    if (!p.unlock) return true;
    return (unlocked || []).indexOf(partId) !== -1;
  }

  function computeStages(design) {
    var stack = (design && design.stack) || [];
    var radials = (design && design.radials) || [];
    var segs = [], cur = [];
    for (var i = 0; i < stack.length; i++) {
      cur.push(stack[i]);
      if (stack[i].id === "clamp") { segs.push(cur); cur = []; }
    }
    if (cur.length) segs.push(cur);
    // Bottom-up stages: the last segment is stage 0.
    var stages = [];
    for (var s = segs.length - 1; s >= 0; s--) {
      var seg = segs[s], engines = [], fuel = 0, dry = 0, thrust = 0, ispSum = 0, hasClamp = false;
      for (var k = 0; k < seg.length; k++) {
        var p = PARTS[seg[k].id];
        if (!p) continue;
        dry += p.dry;
        fuel += p.fuel || 0;
        if (p.thrust) { engines.push(seg[k]); thrust += p.thrust; ispSum += p.thrust / p.isp; }
        if (seg[k].id === "clamp") hasClamp = true;
      }
      stages.push({
        index: stages.length, parts: seg.slice(), engines: engines, fuel: fuel, dry: dry,
        thrust: thrust, isp: thrust > 0 ? thrust / ispSum : 0, hasClamp: hasClamp
      });
    }
    var boosters = [];
    for (var r = 0; r < radials.length; r++) {
      if (radials[r].id === "alder") boosters.push(radials[r]);
    }
    return { stages: stages, boosters: boosters };
  }

  function designStats(design, unlocked, sandbox) {
    var stack = (design && design.stack) || [];
    var radials = (design && design.radials) || [];
    var cost = 0, dry = 0, fuel = 0, crew = 0, hasEngine = false, hasPod = false, hasChute = false, fins = 0;
    var i, p;
    for (i = 0; i < stack.length; i++) {
      p = PARTS[stack[i].id]; if (!p) continue;
      cost += p.cost; dry += p.dry; fuel += p.fuel || 0; crew += p.crew || 0;
      if (p.thrust) hasEngine = true;
      if (p.crew) hasPod = true;
      if (p.id === "chute") hasChute = true;
    }
    for (i = 0; i < radials.length; i++) {
      p = PARTS[radials[i].id]; if (!p) continue;
      cost += p.cost; dry += p.dry; fuel += p.fuel || 0;
      if (p.thrust) hasEngine = true;
      if (p.id === "fin") fins++;
    }
    var st = computeStages(design);
    var stages = st.stages;
    var boosters = st.boosters;
    var bDry = 0, bFuel = 0, bThrust = 0, bIspSum = 0;
    for (i = 0; i < boosters.length; i++) {
      p = PARTS[boosters[i].id];
      bDry += p.dry; bFuel += p.fuel; bThrust += p.thrust; bIspSum += p.thrust / p.isp;
    }
    var totalMass = dry + fuel;
    var liftoffThrust = (stages[0] ? stages[0].thrust : 0) + bThrust;
    var twr = totalMass > 0 ? liftoffThrust / (totalMass * CONST.G0) : 0;
    // Delta-v by staging, bottom-up. Boosters burn with stage 0.
    var dv = 0, m = totalMass, stageDv = [];
    for (i = 0; i < stages.length; i++) {
      var s = stages[i];
      var f = s.fuel + (i === 0 ? bFuel : 0);
      var th = s.thrust + (i === 0 ? bThrust : 0);
      var isp = th > 0 ? th / ((s.thrust > 0 ? s.thrust / s.isp : 0) + (i === 0 ? bIspSum : 0)) : 0;
      var m0 = m, m1 = m - f;
      var d = (f > 0 && th > 0 && m1 > 0) ? isp * CONST.G0 * Math.log(m0 / m1) : 0;
      stageDv.push(d); dv += d;
      m = m1 - s.dry - (i === 0 ? bDry : 0);
      if (m < 0.001) m = 0.001;
    }
    var errors = [];
    if (!hasPod) errors.push("Add a command pod or probe core.");
    if (!hasEngine) errors.push("Add an engine.");
    if (stack.length === 0) errors.push("The pad is empty.");
    if (twr < 1.05 && hasEngine) errors.push("Liftoff thrust is too low (TWR " + twr.toFixed(2) + "). Add an engine or lighter tanks.");
    return {
      cost: cost, dry: dry, fuel: fuel, totalMass: totalMass, crew: crew, hasEngine: hasEngine,
      hasPod: hasPod, hasChute: hasChute, fins: fins, twr: twr, dv: dv, stageDv: stageDv,
      stages: stages, boosters: boosters, errors: errors, valid: errors.length === 0,
      height: stack.reduce(function (a, q) { var pp = PARTS[q.id]; return a + (pp ? pp.h : 0); }, 0)
    };
  }

  var API = {
    PARTS: PARTS, PART_ORDER: PART_ORDER, BASE_UNLOCKED: BASE_UNLOCKED, CONTRACTS: CONTRACTS, CONST: CONST,
    cloneDesign: cloneDesign, starterDesign: starterDesign, orbitDesign: orbitDesign,
    isUnlocked: isUnlocked, computeStages: computeStages, designStats: designStats
  };
  if (typeof window !== "undefined") window.SLData = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})();

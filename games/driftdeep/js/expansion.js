/* Driftdeep — story expansion: wider biomes, story script, blueprints, camps,
   precursor vault, rocket pad, biome scenery, base pieces and vehicles.
   Everything here is original and built in code; no external assets. */
(function () {
  "use strict";
  var DW = window.DDWorld, T = window.THREE, U = DW.U, G = DW.GEO;
  var clamp = U.clamp, lerp = U.lerp, smoothstep = U.smoothstep, rng = U.rng, lin = U.lin, mixc = U.mixc, TAU = U.TAU, PI = U.PI;
  var floorY = DW.floorY;
  var X = {};

  X.RES_KEYS = ["scrap", "quartz", "kelp", "bio", "copper", "lumen", "salt", "crystal"];
  X.RES_LABEL = {
    scrap: "Scrap", quartz: "Quartz", kelp: "Kelp Fiber", bio: "Bio-Gel",
    copper: "Copper", lumen: "Lumen Pod", salt: "Salt", crystal: "Deep Crystal"
  };
  X.RES_CAT = ["Survival", "Gear", "Tools", "Vehicles", "Escape"];

  /* ------------------------------------------------------------ recipes */
  X.RECIPES = [
    /* survival consumables (repeatable) */
    { id: "ration", kind: "item", item: "food", cat: "Survival", name: "Ration Pack", tag: "Eat with Z · +45 food", cost: { bio: 1, kelp: 1 },
      desc: "Pressed kelp and bio-gel. Keeps your hunger bar up on long dives." },
    { id: "water", kind: "item", item: "water", cat: "Survival", name: "Filtered Water", tag: "Drink with X · +50 water", cost: { kelp: 2 },
      desc: "Clean water wrung through kelp fibre. Thirst drains faster than hunger." },
    { id: "medkit", kind: "item", item: "med", cat: "Survival", name: "Med Kit", tag: "Heal with H · +45 health", cost: { bio: 2, kelp: 1 },
      desc: "A coagulant gel dressing. Use it fast when a predator gets through." },
    { id: "panacea", kind: "cure", cat: "Survival", name: "Panacea", tag: "Cures the Bloom infection", cost: { crystal: 2, lumen: 2, bio: 2 }, flag: "bloom",
      desc: "Brewed from the Bloom sample and lumen pods. Neutralises the Bloom in your blood." },
    /* gear */
    { id: "radio", kind: "radio", cat: "Gear", name: "Long-Range Radio", tag: "Listens for survivor signals", cost: { scrap: 2, quartz: 1, kelp: 1 },
      desc: "A boosted receiver for the lifepod mast. Picks up the emergency band from other lifepods and survivor camps." },
    { id: "tank", kind: "gear", cat: "Gear", name: "High-Capacity Tank", tag: "O2 60s → 160s", cost: { quartz: 2, kelp: 2 },
      desc: "A twin-cell rebreather strapped beside your tank. Raises your air supply to 160 seconds." },
    { id: "fins", kind: "gear", cat: "Gear", name: "Fins", tag: "+35% swim speed", cost: { kelp: 2, scrap: 1 },
      desc: "Flexible kelp-weave fins. Swim faster and turn wide getaways into easy escapes." },
    { id: "rebreather", kind: "gear", cat: "Gear", name: "Rebreather", tag: "Half oxygen use below 20 m", cost: { kelp: 2, quartz: 2, bio: 1 },
      desc: "Scrubs your exhaled air. Below 20 m your tank lasts twice as long." },
    { id: "seaglide", kind: "gear", cat: "Gear", name: "Seaglide", tag: "Faster cruise · stronger boost", cost: { scrap: 3, quartz: 2, kelp: 2 },
      desc: "A hand thruster that pulls you through open water. Faster cruise, a stronger boost and a trail of bubbles." },
    { id: "lance", kind: "gear", cat: "Gear", name: "Stun Lance", tag: "Heavier slash · Q stuns", cost: { scrap: 2, quartz: 2, bio: 1 },
      desc: "A shock lance for close work. Replaces your knife with heavier hits, and Q releases a stun burst around you." },
    { id: "suit", kind: "gear", cat: "Gear", name: "Reinforced Dive Suit", tag: "Safe below 38 m", cost: { kelp: 3, copper: 2, quartz: 2 },
      desc: "Layered pressure plating. Without it the crush below 38 m drains your health." },
    { id: "builder", kind: "gear", cat: "Tools", name: "Habitat Builder", tag: "Unlocks base building (B)", cost: { scrap: 3, quartz: 2, copper: 1 }, bp: "builder",
      desc: "A construction tool that prints seabed modules: habitat rooms, fabricators, aqua gardens and med stations." },
    /* vehicles */
    { id: "skiff", kind: "vehicle", cat: "Vehicles", name: "Skiff Submersible", tag: "Fast 1-seat sub · hull 120", cost: { scrap: 6, quartz: 4, copper: 3, lumen: 2 }, bp: "skiff",
      desc: "A nimble glass-canopy sub. It has its own air supply and carries you far faster than fins can." },
    { id: "rig", kind: "vehicle", cat: "Vehicles", name: "Rig Exosuit", tag: "Armoured diver · crush-proof", cost: { scrap: 8, quartz: 6, copper: 4, crystal: 2, lumen: 2 }, bp: "rig",
      desc: "A heavy powered suit with a drill arm. Ignores depth pressure and shrugs off bites." },
    /* the escape rocket */
    { id: "rocketHull", kind: "rocket", cat: "Escape", name: "Escape Rocket: Hull", tag: "Rocket part 1 of 4", cost: { scrap: 8, quartz: 4, copper: 4 }, bp: "rocket",
      desc: "The command capsule and heat shield. The first piece of the way home." },
    { id: "rocketDrive", kind: "rocket", cat: "Escape", name: "Escape Rocket: Drive", tag: "Rocket part 2 of 4", cost: { scrap: 6, crystal: 3, lumen: 3 }, bp: "rocket",
      desc: "Twin thrust bells built from deep crystal alloy. Enough lift to break the sky." },
    { id: "rocketFuel", kind: "rocket", cat: "Escape", name: "Escape Rocket: Fuel", tag: "Rocket part 3 of 4", cost: { salt: 3, bio: 3, crystal: 2 }, bp: "rocket",
      desc: "A solid fuel stack packed with refined salt and bio-gel." },
    { id: "rocketCore", kind: "rocket", cat: "Escape", name: "Escape Rocket: Guidance", tag: "Rocket part 4 of 4", cost: { crystal: 4, copper: 4, quartz: 4 }, bp: "rocket",
      desc: "The Precursor guidance core. It knows the way through the quarantine field." },
    /* call for rescue (first act) */
    { id: "battery", kind: "battery", cat: "Escape", name: "Beacon Battery", tag: "Calls rescue when installed", cost: { scrap: 3, quartz: 3, bio: 2 }, needCells: 2, hideUntilBp: true,
      desc: "Takes both Energy Cells and a full charge from the fabricator. Install it at the lifepod antenna." }
  ];

  /* ------------------------------------------------------------ species beyond the home shelf */
  X.SPECIES_EXTRA = [
    { id: "stalker", name: "Cinder Stalker", zone: "Blood-kelp trench · Kelp edge", trait: "Ambush pack hunter · 18 bite",
      note: "Cinder stalkers hunt in pairs, one driving prey toward the other. Their cheek fins flare right before a lunge. A complete dossier cuts their bite to 13." },
    { id: "leviathan", name: "Marrow Leviathan", zone: "Deep trenches · Ember Hollow", trait: "Apex leviathan · 34 bite",
      note: "The Marrow Leviathan is the largest thing on the shelf. It patrols its trench in long loops and strikes anything that lingers. Stay out of its line, or get behind cover. A complete dossier cuts its bite to 26." }
  ];

  /* ------------------------------------------------------------ story stages */
  X.STAGES = [
    { id: "beacon", title: "CALL FOR RESCUE", line: "Recover the two Energy Cells and light the lifepod beacon." },
    { id: "rescue", title: "RESCUE INBOUND", line: "Hold your position while the relief ship answers your beacon." },
    { id: "signals", title: "SIGNALS", line: "Build the Long-Range Radio at the fabricator and listen to the emergency band." },
    { id: "survivors", title: "SURVIVORS", line: "Find the three abandoned survivor camps: Crimson Plateau, Mushroom Groves and Grand Reef." },
    { id: "wardens", title: "THE WARDENS", line: "Follow the anomaly to the Precursor Vault in the Lost River. Bring a Reinforced Suit." },
    { id: "cure", title: "THE CURE", line: "Find the Bloom in Ember Hollow, then craft a Panacea and take it." },
    { id: "escape", title: "ESCAPE", line: "Fabricate the four Escape Rocket parts and launch from the pad by the lifepod." }
  ];

  /* ------------------------------------------------------------ blueprints */
  X.BLUEPRINTS = {
    builder: { name: "Habitat Builder", from: "Camp Alpha terminal", desc: "Lets you print seabed habitat modules with the builder (B)." },
    skiff: { name: "Skiff Submersible", from: "Camp Beta terminal", desc: "Unlocks the Skiff Submersible at the fabricator." },
    rig: { name: "Rig Exosuit", from: "Camp Gamma terminal", desc: "Unlocks the Rig Exosuit at the fabricator." },
    rocket: { name: "Escape Rocket", from: "Precursor Vault", desc: "Four rocket parts you can fabricate at the lifepod." }
  };

  /* ------------------------------------------------------------ radio script */
  X.RADIO = {
    vantage_wake: { speaker: "VANTAGE EMERGENCY BAND", title: "Lifepod 07", text: "This is the survey ship Vantage. We broke apart in the storm above the reef. You are alive in Lifepod 07. Light the beacon and someone will come for you." },
    rescue_answer: { speaker: "RESCUE RELAY · KESTREL", title: "Beacon heard", text: "Lifepod 07, this is the relief ship Kestrel. We have your beacon and we are coming down. Hold your position." },
    quarantine_fire: { speaker: "ORBITAL DEFENSE GRID", title: "The sky just fired back", text: "A beam from orbit cut the Kestrel in half before it reached the water. Something on this planet does not let ships leave. The signal comes from the north — a vault in the Lost River. Find out what is up there." },
    radio_online: { speaker: "LIFEPOD 07 · LONG-RANGE RADIO", title: "Three survivor beacons", text: "The band is full of voices. Camp Alpha on the Crimson Plateau, Camp Beta in the Mushroom Groves, and Camp Gamma out on the Grand Reef. I have marked all three on your compass." },
    camp_alpha: { speaker: "LOG · CAMP ALPHA", title: "The survey team", text: "We put down on the red grass to repair the drill. The orbital beam took our shuttle. If anyone reads this, take the Habitat Builder schematic and build a base. Do not trust the sky." },
    camp_beta: { speaker: "LOG · CAMP BETA", title: "Mushroom Groves", text: "The caps hide us from whatever circles above. We found a sunken skiff hull out here — the plans still read. Take the Skiff schematic. The trench to the south has a red glow under the kelp." },
    camp_gamma: { speaker: "LOG · CAMP GAMMA", title: "Grand Reef", text: "Deep Crystal everywhere down here. We built a heavy rig schematic but we never got to use it. Something enormous sings in the Lost River. The vault is real." },
    camps_done: { speaker: "ANOMALY SIGNAL", title: "The Lost River", text: "All three camps point the same way. A Precursor vault sits at the bottom of the Lost River, north of the kelp trench. You will need a Reinforced Suit to survive the crush." },
    vault_found: { speaker: "PRECURSOR VAULT", title: "Quarantine field", text: "The vault wakes as you enter. A quarantine field wraps the whole planet and the Bloom — a bacteria from this world — is already in your blood. The vault gives you the guidance core plans for an escape rocket. You need a cure first." },
    bloom_found: { speaker: "EMBER HOLLOW", title: "The Bloom", text: "The Bloom grows where the water burns. You seal a sample. Craft a Panacea at a fabricator: Bloom sample, two Lumen Pods and two Deep Crystal." },
    cured: { speaker: "LIFEPOD 07", title: "The Bloom is gone", text: "The infection is out of your blood. The vault launch code is unlocked. Fabricate the four Escape Rocket parts at a fabricator and launch from the pad beside the lifepod." },
    launch_ok: { speaker: "ROCKET PAD", title: "All four parts ready", text: "The Escape Rocket stands complete. Climb aboard and launch. It is time to leave Kestrel Reef." }
  };

  /* ------------------------------------------------------------ points of interest */
  X.SITES = [
    { id: "seabase1", kind: "seabase", name: "CAMP ALPHA", region: "plateau", x: 60, z: 9, yOff: 1.5, r: 5.6, log: "camp_alpha", bp: "builder" },
    { id: "seabase2", kind: "seabase", name: "CAMP BETA", region: "mushroom", x: -66, z: -57, yOff: 1.5, r: 5.6, log: "camp_beta", bp: "skiff" },
    { id: "seabase3", kind: "seabase", name: "CAMP GAMMA", region: "grandreef", x: 78, z: -70, yOff: 1.5, r: 5.6, log: "camp_gamma", bp: "rig" },
    { id: "vault", kind: "vault", name: "PRECURSOR VAULT", region: "lostriver", x: -20, z: -103, yOff: 3.2, r: 6.4, log: "vault_found", bp: "rocket" },
    { id: "bloom", kind: "bloom", name: "THE BLOOM", region: "lava", x: -74, z: -98, yOff: 1.2, r: 4.4, log: "bloom_found" },
    { id: "pad", kind: "pad", name: "ROCKET PAD", region: "shallows", x: 10, z: 27, yOff: 0.3, r: 5.2 }
  ];
  X.site = function (id) {
    for (var i = 0; i < X.SITES.length; i++) if (X.SITES[i].id === id) return X.SITES[i];
    return null;
  };
  X.siteY = function (s) { return floorY(s.x, s.z) + (s.yOff || 0); };

  /* ------------------------------------------------------------ biome scenery */
  function structMat(em, ei) {
    return DW.smat({ vertexColors: true, roughness: 0.62, metalness: 0.16, side: T.DoubleSide, emissive: new T.Color(em == null ? 0x081826 : em), emissiveIntensity: ei == null ? 0.55 : ei });
  }
  function glowMat() { return new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); }

  X.buildScenery = function (scene) {
    var R = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    var L = DW.LOW_SPEC ? 0.42 : 1;
    function cnt(n) { return Math.max(3, Math.round(n * L)); }
    function polar(reg, rad, RND) { var a = RND() * TAU, rr = Math.sqrt(RND()) * rad; return [reg.x + Math.cos(a) * rr * reg.rx, reg.z + Math.sin(a) * rr * reg.rz]; }
    function reg(id) { for (var i = 0; i < DW.REGIONS.length; i++) if (DW.REGIONS[i].id === id) return DW.REGIONS[i]; return null; }

    /* --- Crimson Plateau: red grass and copper-red seed pods --- */
    (function () {
      var r = reg("plateau"); if (!r) return; var RND = rng(3101);
      var c0 = lin(0x5e161c), c1 = lin(0xb83a2c), c2 = lin(0xffb07a);
      for (var i = 0; i < cnt(120); i++) {
        var p = polar(r, 0.9, RND), x = p[0], z = p[1], fy = floorY(x, z);
        var blades = 3 + Math.floor(RND() * 3);
        for (var b = 0; b < blades; b++) {
          var a = RND() * TAU, lean = 0.25 + RND() * 0.45, h = 0.8 + RND() * 1.3;
          R.addTube([[x, fy - 0.05, z], [x + Math.cos(a) * lean * 0.5, fy + h * 0.55, z + Math.sin(a) * lean * 0.5], [x + Math.cos(a) * lean, fy + h, z + Math.sin(a) * lean]], [0.075, 0.05, 0.012], 4, c0, c1, c2, true);
        }
      }
      for (var k = 0; k < cnt(14); k++) {
        var q = polar(r, 0.78, RND), qx = q[0], qz = q[1], qy = floorY(qx, qz);
        R.addTube([[qx, qy - 0.1, qz], [qx + 0.15, qy + 0.8, qz - 0.1], [qx + 0.05, qy + 1.5, qz]], [0.09, 0.07, 0.05], 5, c0, c1, c2, false);
        R.addBlob(qx + 0.05, qy + 1.62, qz, 0.42, 0.5, 0.42, lin(0xffc08a), lin(0x8a241c), 6, 4);
        Gl.addBlob(qx + 0.05, qy + 1.66, qz, 0.16, 0.2, 0.16, lin(0xffd27a), lin(0xff7a3c), 5, 3);
      }
    })();

    /* --- Mushroom Groves: towering violet caps with pale gills --- */
    (function () {
      var r = reg("mushroom"); if (!r) return; var RND = rng(3202);
      var caps = [lin(0xb56cff), lin(0x6f8cff), lin(0x3fc8d8), lin(0xe07ad0)];
      for (var i = 0; i < cnt(30); i++) {
        var p = polar(r, 0.9, RND), x = p[0], z = p[1], fy = floorY(x, z);
        var h = 3.2 + RND() * 5.5, w = 1.1 + RND() * 1.9, cap = caps[Math.floor(RND() * caps.length)];
        var bend = (RND() - 0.5) * 1.4;
        R.addTube([[x, fy - 0.2, z], [x + bend * 0.3, fy + h * 0.5, z + bend * 0.2], [x + bend * 0.55, fy + h, z + bend * 0.4]], [0.38 * (w * 0.5 + 0.4), 0.3 * (w * 0.5 + 0.3), 0.34 * (w * 0.5 + 0.4)], 6, lin(0x3a3158), lin(0x8f86c8), lin(0xe6e0f8), false);
        var cx = x + bend * 0.55, cz = z + bend * 0.4, cy = fy + h;
        R.addBlob(cx, cy + 0.15, cz, w, w * 0.46, w, mixc(cap, lin(0xffffff), 0.32), mixc(cap, lin(0x1a1438), 0.42), 8, 5);
        R.addBlob(cx, cy - 0.25, cz, w * 0.84, w * 0.2, w * 0.84, lin(0xe8dcff), lin(0x7a66b0), 7, 3);
        if (RND() > 0.35) {
          for (var d = 0; d < 4; d++) {
            var da = RND() * TAU, dr = RND() * w * 0.7;
            Gl.addBlob(cx + Math.cos(da) * dr, cy - 0.4, cz + Math.sin(da) * dr, 0.1, 0.14, 0.1, lin(0xd8fbff), cap, 5, 3);
          }
        }
      }
      for (var k = 0; k < cnt(30); k++) {
        var q = polar(r, 0.9, RND), qx = q[0], qz = q[1], qy = floorY(qx, qz), cw = 0.28 + RND() * 0.4;
        R.addTube([[qx, qy - 0.05, qz], [qx, qy + cw * 1.6, qz]], [0.11, 0.09], 5, lin(0x3a3158), lin(0xb8a8e8), lin(0xf0e8ff), false);
        R.addBlob(qx, qy + cw * 1.9, qz, cw, cw * 0.6, cw, mixc(caps[k % caps.length], lin(0xffffff), 0.3), lin(0x4a3a80), 6, 3);
      }
    })();

    /* --- Lantern Ravine: glow stalks with blue-violet lamps --- */
    (function () {
      var r = reg("jelly"); if (!r) return; var RND = rng(3303);
      var lampA = lin(0x5fd8ff), lampB = lin(0xa47aff), lampC = lin(0xf0e6ff);
      for (var i = 0; i < cnt(34); i++) {
        var p = polar(r, 0.86, RND), x = p[0], z = p[1], fy = floorY(x, z);
        var h = 2.2 + RND() * 5.2, sw = (RND() - 0.5) * 1.2;
        R.addTube([[x, fy - 0.1, z], [x + sw * 0.4, fy + h * 0.5, z + sw * 0.2], [x + sw, fy + h, z - sw * 0.3]], [0.17, 0.12, 0.06], 5, lin(0x1c1a44), lin(0x4e3c9c), lin(0x8f78e0), false);
        var n = 2 + Math.floor(RND() * 3);
        for (var b = 0; b < n; b++) {
          var t = 0.45 + 0.55 * (b / Math.max(1, n - 1)), bx = x + sw * t, by = fy + h * t, bz = z - sw * 0.3 * t, rr = 0.24 + RND() * 0.26;
          R.addBlob(bx + (RND() - 0.5) * 0.5, by, bz + (RND() - 0.5) * 0.5, rr, rr * 1.15, rr, lampC, b % 2 ? lampB : lampA, 6, 4);
          Gl.addBlob(bx, by, bz, rr * 0.5, rr * 0.55, rr * 0.5, lampC, b % 2 ? lampB : lampA, 5, 3);
        }
      }
    })();

    /* --- Blood-kelp Trench: tall crimson fronds --- */
    (function () {
      var r = reg("bloodkelp"); if (!r) return; var RND = rng(3404);
      var dk = lin(0x360912), md = lin(0x8f1a28), lt = lin(0xff6f7a), hot = lin(0xffc0a8);
      for (var i = 0; i < cnt(64); i++) {
        var p = polar(r, 0.92, RND), x = p[0], z = p[1], fy = floorY(x, z);
        var h = 4.5 + RND() * 6, sway = (RND() - 0.5) * 1.6, a = RND() * TAU;
        var prev = null;
        for (var s = 0; s <= 4; s++) {
          var t = s / 4, cx = x + Math.sin(t * 2.6 + a) * 0.5 * t + sway * t, cy = fy - 0.2 + t * h, cz = z + Math.cos(t * 2.2 + a) * 0.4 * t;
          var ww = 0.3 * (1 - t * 0.6) + 0.04, sx = Math.cos(a) * ww, sz = Math.sin(a) * ww;
          var cc = mixc(mixc(dk, md, t), lt, t * t * 0.8);
          var pL = [cx - sx, cy, cz - sz], pR = [cx + sx, cy, cz + sz];
          if (prev) R.quadC(prev[0], prev[1], pR, pL, prev[2], prev[2], cc, cc);
          prev = [pL, pR, cc];
        }
        R.addBlob(x + sway, fy + h, z, 0.26, 0.4, 0.26, hot, lt, 5, 3);
        if (RND() > 0.5) Gl.addBlob(x + sway, fy + h, z, 0.14, 0.2, 0.14, lin(0xffd0c0), lin(0xff5a6a), 5, 3);
      }
    })();

    /* --- The Dunes: giant ribs half-buried in the sand --- */
    (function () {
      var r = reg("dunes"); if (!r) return; var RND = rng(3505);
      var bone = lin(0xe9dfc4), boneD = lin(0x9c8f70);
      for (var k = 0; k < cnt(9); k++) {
        var p = polar(r, 0.78, RND), x = p[0], z = p[1], fy = floorY(x, z), a = RND() * TAU, len = 4 + RND() * 4, hh = 3 + RND() * 3;
        for (var rib = 0; rib < 4; rib++) {
          var off = (rib - 1.5) * 1.15, bx = x + Math.cos(a) * off, bz = z + Math.sin(a) * off;
          var pts = [[bx - Math.sin(a) * len * 0.5, fy - 0.3, bz + Math.cos(a) * len * 0.5], [bx - Math.sin(a) * len * 0.36, fy + hh * 0.8, bz + Math.cos(a) * len * 0.36], [bx, fy + hh, bz], [bx + Math.sin(a) * len * 0.36, fy + hh * 0.8, bz - Math.cos(a) * len * 0.36], [bx + Math.sin(a) * len * 0.5, fy - 0.3, bz - Math.cos(a) * len * 0.5]];
          R.addTube(pts, [0.3, 0.22, 0.18, 0.22, 0.3], 5, boneD, bone, bone, true);
        }
      }
      for (var b = 0; b < cnt(12); b++) {
        var q = polar(r, 0.85, RND), qx = q[0], qz = q[1], qy = floorY(qx, qz), rr = 0.5 + RND() * 1.1;
        R.addBlob(qx, qy + rr * 0.3, qz, rr, rr * 0.62, rr * 0.88, lin(0xb8a98a), lin(0x5c5340), 6, 4);
      }
    })();

    /* --- Grand Reef: glowing orbs, fan coral and crystal towers --- */
    (function () {
      var r = reg("grandreef"); if (!r) return; var RND = rng(3606);
      var cA = lin(0x67f6ff), cB = lin(0x7466ff), cC = lin(0xf2ffff), fan = lin(0x3fd0c0), fanD = lin(0x1a5a70);
      for (var i = 0; i < cnt(30); i++) {
        var p = polar(r, 0.86, RND), x = p[0], z = p[1], fy = floorY(x, z), h = 1.6 + RND() * 3.4, sw = (RND() - 0.5) * 0.8;
        R.addTube([[x, fy - 0.1, z], [x + sw * 0.5, fy + h * 0.6, z], [x + sw, fy + h, z]], [0.14, 0.1, 0.07], 5, lin(0x14304a), lin(0x2a7a9c), cA, false);
        R.addBlob(x + sw, fy + h + 0.2, z, 0.46, 0.52, 0.46, cC, i % 3 === 0 ? cB : cA, 6, 4);
        Gl.addBlob(x + sw, fy + h + 0.2, z, 0.24, 0.28, 0.24, cC, i % 3 === 0 ? cB : cA, 5, 3);
      }
      for (var f = 0; f < cnt(16); f++) {
        var q = polar(r, 0.84, RND), qx = q[0], qz = q[1], qy = floorY(qx, qz), a = RND() * TAU, n = 5 + Math.floor(RND() * 3);
        for (var k = 0; k < n; k++) {
          var ka = a + (k - n / 2) * 0.28, len = 1.6 + RND() * 1.8;
          R.addTube([[qx, qy - 0.1, qz], [qx + Math.cos(ka) * len * 0.5, qy + len * 0.6, qz + Math.sin(ka) * len * 0.5], [qx + Math.cos(ka) * len, qy + len, qz + Math.sin(ka) * len]], [0.12, 0.09, 0.03], 4, fanD, fan, cA, true);
        }
      }
      for (var c = 0; c < cnt(12); c++) {
        var w = polar(r, 0.8, RND), wx = w[0], wz = w[1], wy = floorY(wx, wz), ch = 2.4 + RND() * 3.8;
        R.addTube([[wx, wy - 0.3, wz], [wx + 0.1, wy + ch * 0.5, wz - 0.1], [wx - 0.05, wy + ch, wz]], [0.42, 0.34, 0.06], 5, lin(0x14405e), lin(0x3fb6d8), cC, true);
        Gl.addBlob(wx, wy + ch * 0.72, wz, 0.14, 0.3, 0.14, cC, cA, 5, 3);
      }
    })();

    /* --- The Lost River: ghost trees, mammoth ribs and green spores --- */
    (function () {
      var r = reg("lostriver"); if (!r) return; var RND = rng(3707);
      var trunk = lin(0x9fb6a8), trunkD = lin(0x3f5450), spore = lin(0x6fffb0), sporeB = lin(0x2fd8c8);
      for (var i = 0; i < cnt(22); i++) {
        var p = polar(r, 0.88, RND), x = p[0], z = p[1], fy = floorY(x, z), h = 5 + RND() * 6, sw = (RND() - 0.5) * 2;
        R.addTube([[x, fy - 0.4, z], [x + sw * 0.3, fy + h * 0.45, z + 0.2], [x + sw * 0.7, fy + h * 0.8, z], [x + sw, fy + h, z - 0.2]], [0.55, 0.38, 0.24, 0.09], 6, trunkD, trunk, lin(0xe6f4ea), true);
        var nb = 3 + Math.floor(RND() * 3);
        for (var b = 0; b < nb; b++) {
          var t = 0.45 + RND() * 0.45, bx = x + sw * t, by = fy + h * t, bz = z, ba = RND() * TAU, bl = 1.4 + RND() * 1.8;
          R.addTube([[bx, by, bz], [bx + Math.cos(ba) * bl * 0.55, by + bl * 0.42, bz + Math.sin(ba) * bl * 0.55], [bx + Math.cos(ba) * bl, by + bl * 0.72, bz + Math.sin(ba) * bl]], [0.15, 0.1, 0.035], 5, trunk, lin(0xd0e2d6), lin(0xf4fff8), true);
        }
        if (RND() > 0.4) Gl.addBlob(x + sw, fy + h + 0.15, z, 0.34, 0.4, 0.34, lin(0xd8ffe8), spore, 5, 3);
      }
      for (var k = 0; k < cnt(6); k++) {
        var q = polar(r, 0.72, RND), qx = q[0], qz = q[1], qy = floorY(qx, qz), a = RND() * TAU, len = 7 + RND() * 5, hh = 6 + RND() * 4;
        for (var rib = 0; rib < 4; rib++) {
          var off = (rib - 1.5) * 2.0, bx2 = qx + Math.cos(a) * off, bz2 = qz + Math.sin(a) * off;
          var pts = [[bx2 - Math.sin(a) * len * 0.5, qy - 0.4, bz2 + Math.cos(a) * len * 0.5], [bx2 - Math.sin(a) * len * 0.38, qy + hh * 0.85, bz2 + Math.cos(a) * len * 0.38], [bx2, qy + hh, bz2], [bx2 + Math.sin(a) * len * 0.38, qy + hh * 0.85, bz2 - Math.cos(a) * len * 0.38], [bx2 + Math.sin(a) * len * 0.5, qy - 0.4, bz2 - Math.cos(a) * len * 0.5]];
          R.addTube(pts, [0.55, 0.4, 0.32, 0.4, 0.55], 6, trunkD, mixc(trunk, lin(0x6a8a7a), 0.4), lin(0xcfdcd2), true);
        }
      }
      for (var s = 0; s < cnt(34); s++) {
        var w = polar(r, 0.9, RND), wx = w[0], wz = w[1], wy = floorY(wx, wz) + 0.3 + RND() * 3.5;
        Gl.addBlob(wx, wy, wz, 0.1, 0.12, 0.1, lin(0xe0fff0), s % 2 ? spore : sporeB, 5, 3);
      }
    })();

    /* --- Ember Hollow: heat spires and burning chimneys --- */
    (function () {
      var r = reg("lava"); if (!r) return; var RND = rng(3808);
      var dk = lin(0x2a1210), md = lin(0x6a2a1c), hot = lin(0xff8a3c), white = lin(0xffe0a0);
      for (var i = 0; i < cnt(22); i++) {
        var p = polar(r, 0.88, RND), x = p[0], z = p[1], fy = floorY(x, z), h = 2.5 + RND() * 5.5, lean = (RND() - 0.5) * 1.6;
        R.addTube([[x, fy - 0.4, z], [x + lean * 0.3, fy + h * 0.5, z + lean * 0.2], [x + lean, fy + h, z - lean * 0.2]], [0.95, 0.5, 0.12], 6, dk, md, hot, true);
        Gl.addBlob(x + lean, fy + h + 0.05, z - lean * 0.2, 0.3, 0.4, 0.3, white, hot, 5, 3);
      }
      for (var k = 0; k < cnt(16); k++) {
        var q = polar(r, 0.8, RND), qx = q[0], qz = q[1], qy = floorY(qx, qz), rr = 0.9 + RND() * 1.2, ch = 1.2 + RND() * 2.0;
        R.addBlob(qx, qy + ch * 0.4, qz, rr, ch, rr, md, dk, 7, 4);
        R.addBlob(qx, qy + ch + 0.1, qz, rr * 0.55, 0.2, rr * 0.55, lin(0x2a1210), lin(0x1a0a0a), 6, 2);
        Gl.addBlob(qx, qy + ch + 0.2, qz, rr * 0.42, 0.14, rr * 0.42, white, hot, 6, 3);
      }
      for (var e = 0; e < cnt(40); e++) {
        var w = polar(r, 0.9, RND), wx = w[0], wz = w[1];
        Gl.addBlob(wx, floorY(wx, wz) + 0.6 + RND() * 4.5, wz, 0.08, 0.1, 0.08, white, e % 2 ? hot : lin(0xff5a2a), 4, 2);
      }
    })();

    var rocks = new T.Mesh(R.geo(), structMat(0x08202c, 0.55));
    rocks.frustumCulled = false; rocks.matrixAutoUpdate = false;
    var glow = new T.Mesh(Gl.geo(), glowMat());
    glow.frustumCulled = false; glow.matrixAutoUpdate = false;
    scene.add(rocks); scene.add(glow);
    return { group: rocks, glow: glow };
  };

  /* ------------------------------------------------------------ survivor camps, vault, bloom, pad */
  function meshPair(structGb, glowGb, sEm, sEi) {
    var g = new T.Group();
    if (structGb && structGb.p.length) { var a = new T.Mesh(structGb.geo(), structMat(sEm == null ? 0x0a1826 : sEm, sEi == null ? 0.55 : sEi)); a.frustumCulled = false; g.add(a); }
    if (glowGb && glowGb.p.length) { var b = new T.Mesh(glowGb.geo(), glowMat()); b.frustumCulled = false; g.add(b); }
    return g;
  }
  var CREAM = null;
  function palette() {
    if (CREAM) return CREAM;
    CREAM = { cream: lin(0xf3ecd9), creamD: lin(0xc9bfa4), steel: lin(0x7e92a3), steelD: lin(0x33465a), navy: lin(0x26384e), gold: lin(0xffbf5e), dark: lin(0x1a2632), amber: lin(0xffb347), cyan: lin(0x62efff), mint: lin(0x74ffd4), red: lin(0xff5a4a) };
    return CREAM;
  }
  function buildCamp(site) {
    var C = palette(), S = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    /* dome habitat on a skirt with hatch, portholes and an antenna mast */
    S.addBlob(0, 0.62, 0, 2.85, 0.72, 2.85, C.steel, C.dark, 10, 4);
    S.addBlob(0, 1.9, 0, 2.45, 1.8, 2.45, C.cream, C.creamD, 10, 6);
    S.addBlob(0, 1.05, 2.42, 0.82, 0.86, 0.42, C.steelD, C.dark, 8, 4);
    S.addBlob(0, 1.08, 2.76, 0.6, 0.62, 0.16, C.gold, C.steelD, 8, 3);
    S.addBlob(0, 3.55, 0, 0.46, 0.26, 0.46, C.steelD, C.steel, 7, 3);
    S.addTube([[0, 3.65, 0], [0.12, 4.5, 0.1], [0.28, 5.25, 0.18]], [0.075, 0.06, 0.035], 5, C.steelD, C.steel, C.gold, true);
    Gl.addBlob(0.28, 5.32, 0.18, 0.14, 0.14, 0.14, C.red, C.amber, 5, 3);
    /* portholes */
    for (var p = 0; p < 4; p++) {
      var a = -0.95 + p * 0.63;
      Gl.addBlob(Math.sin(a) * 2.34, 2.15, Math.cos(a) * 2.34, 0.3, 0.24, 0.12, C.cyan, C.steel, 6, 3);
    }
    /* solar wing and crates */
    S.addBlob(2.2, 2.75, -2.1, 1.55, 0.09, 1.05, C.navy, C.steelD, 8, 2);
    S.addTube([[1.3, 0.3, -1.2], [2.1, 2.6, -2.0]], [0.08, 0.07], 5, C.steelD, C.steel, C.steel, false);
    S.addBlob(-2.1, 0.55, 1.9, 0.6, 0.5, 0.6, C.gold, C.steelD, 7, 4);
    S.addBlob(-2.75, 0.45, 1.35, 0.45, 0.4, 0.45, C.steel, C.steelD, 7, 4);
    /* terminal pedestal in front */
    S.addTube([[0, 0, 3.6], [0, 0.95, 3.6]], [0.3, 0.22], 7, C.steelD, C.steel, C.steel, false);
    S.addBlob(0, 1.12, 3.62, 0.52, 0.34, 0.34, C.steel, C.steelD, 8, 4);
    Gl.addBlob(0, 1.2, 3.84, 0.36, 0.2, 0.08, C.mint, C.cyan, 6, 3);
    /* camp marker pole */
    S.addTube([[-2.8, 0, 2.4], [-2.86, 2.4, 2.46], [-2.9, 4.4, 2.5]], [0.09, 0.07, 0.045], 5, C.steelD, C.steel, C.gold, true);
    Gl.addBlob(-2.9, 4.5, 2.5, 0.2, 0.24, 0.2, C.amber, C.red, 5, 3);
    var g = meshPair(S, Gl, 0x081826, 0.5);
    g.position.set(site.x, floorY(site.x, site.z), site.z);
    g.rotation.y = (site.x * 0.37) % 1.2 - 0.6;
    g.userData.site = site.id;
    return g;
  }
  function buildVault(site) {
    var S = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    var dk = lin(0x16263a), md = lin(0x2f4c66), lt = lin(0x6f9db8), rune = lin(0x6ff6ff), hot = lin(0xf2ffff), violet = lin(0x8f7aff);
    /* stepped platform */
    S.addBlob(0, 0.3, 0, 5.4, 0.62, 5.4, dk, lin(0x0a1018), 12, 5);
    S.addBlob(0, 0.85, 0, 4.2, 0.36, 4.2, md, dk, 12, 4);
    /* sweeping pylons */
    for (var s = -1; s <= 1; s += 2) {
      S.addTube([[s * 3.4, 0.5, 0], [s * 3.05, 3.2, 0], [s * 2.25, 5.9, 0], [s * 1.0, 8.0, 0], [s * 0.55, 8.7, 0]], [0.72, 0.6, 0.46, 0.3, 0.14], 7, dk, md, lt, true);
      S.addTube([[s * 3.05, 0.6, 1.9], [s * 2.45, 2.6, 1.5], [s * 1.3, 4.2, 0.9]], [0.34, 0.26, 0.12], 6, dk, md, lt, true);
      for (var r = 0; r < 5; r++) {
        var t = 0.2 + r * 0.16, px = s * lerp(3.4, 0.55, t * 1.05), py = lerp(0.5, 8.7, t), pr = lerp(0.66, 0.2, t);
        Gl.addBlob(px - s * (pr + 0.06), py, 0.05, 0.09, 0.2, 0.14, hot, rune, 5, 3);
      }
    }
    /* gate ring behind the orb */
    var ring = G.xformGeo(G.torusGeo(3.1, 0.36, 22, 7, function (ri, ki) { return (ri % 5 === 0 || ki > 4) ? hot : ((ri + ki) % 3 === 0 ? rune : md); }, "z"), [0, 4.3, -2.0], [0, 0, 0], [1, 1, 1]);
    var ringMesh = new T.Mesh(ring, structMat(0x0d3a4a, 0.8)); ringMesh.frustumCulled = false;
    /* floating orb */
    S.addBlob(0, 4.3, 0.2, 1.15, 1.15, 1.15, lt, md, 9, 5);
    Gl.addBlob(0, 4.3, 0.2, 0.82, 0.82, 0.82, hot, rune, 9, 5);
    Gl.addBlob(0, 4.3, 0.95, 0.36, 0.36, 0.2, hot, violet, 6, 4);
    /* terminal */
    S.addTube([[0, 0.4, 4.0], [0, 1.45, 4.0]], [0.38, 0.28], 7, dk, md, lt, false);
    S.addBlob(0, 1.72, 4.02, 0.66, 0.42, 0.36, md, dk, 8, 4);
    Gl.addBlob(0, 1.84, 4.32, 0.46, 0.24, 0.08, hot, rune, 6, 3);
    /* stairs */
    for (var st = 0; st < 3; st++) S.addBlob(0, 0.12 + st * 0.22, 5.35 - st * 0.42, 1.5, 0.12, 0.34, st === 2 ? md : dk, dk, 8, 2);
    var g = meshPair(S, Gl, 0x051826, 0.5);
    g.add(ringMesh);
    g.position.set(site.x, floorY(site.x, site.z), site.z);
    return g;
  }
  function buildBloom(site) {
    var S = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    var stem = lin(0x2a4a3c), stemM = lin(0x3f8a6a), petA = lin(0xff5a8a), petB = lin(0xffb347), petC = lin(0xfff0c0), core = lin(0xfff6d8), coreHot = lin(0xffd27a);
    S.addBlob(0, 0.3, 0, 2.2, 0.55, 2.2, lin(0x4a2a22), lin(0x1c0e0c), 9, 4);
    S.addTube([[0, 0.2, 0], [0.25, 1.7, 0.12], [0.35, 3.1, 0.2]], [0.4, 0.3, 0.22], 7, stem, stemM, petB, false);
    for (var p = 0; p < 7; p++) {
      var a = p / 7 * TAU, len = 1.9 + (p % 2) * 0.4, ex = 0.35 + Math.cos(a) * len, ez = 0.2 + Math.sin(a) * len;
      S.addTube([[0.35, 3.05, 0.2], [0.35 + Math.cos(a) * len * 0.55, 3.75, 0.2 + Math.sin(a) * len * 0.55], [ex, 4.45, ez], [ex + Math.cos(a) * 0.45, 5.0, ez + Math.sin(a) * 0.45]], [0.34, 0.46, 0.3, 0.05], 6, petA, petB, petC, true);
      Gl.addBlob(0.35 + Math.cos(a) * len * 0.72, 4.3, 0.2 + Math.sin(a) * len * 0.72, 0.12, 0.12, 0.12, petC, petB, 5, 3);
    }
    Gl.addBlob(0.35, 3.5, 0.2, 0.78, 0.86, 0.78, core, coreHot, 9, 5);
    Gl.addBlob(0.35, 3.55, 0.2, 0.4, 0.46, 0.4, lin(0xffffff), core, 7, 4);
    /* smaller blooms around it */
    for (var k = 0; k < 5; k++) {
      var ka = k * 1.26 + 0.4, kx = Math.cos(ka) * 2.9, kz = Math.sin(ka) * 2.9, kh = 1.2 + (k % 3) * 0.35;
      S.addTube([[kx, 0.1, kz], [kx + 0.1, kh * 0.6, kz], [kx + 0.05, kh, kz + 0.05]], [0.16, 0.12, 0.08], 5, stem, stemM, petA, false);
      Gl.addBlob(kx + 0.05, kh + 0.15, kz + 0.05, 0.3, 0.34, 0.3, petC, petB, 6, 3);
    }
    var g = meshPair(S, Gl, 0x1a0a0a, 0.7);
    g.position.set(site.x, floorY(site.x, site.z), site.z);
    return g;
  }
  function rocketMats() { return palette(); }
  function buildRocketParts() {
    var C = rocketMats();
    var hullS = new G.GeoBuilder(), hullG = new G.GeoBuilder();
    /* command capsule hull with weld bands and a window */
    hullS.addTube([[0, 2.5, 0], [0, 4.2, 0], [0, 6.2, 0], [0, 7.06, 0]], [1.46, 1.5, 1.5, 1.3], 12, C.creamD, C.cream, C.cream, false);
    hullS.addBlob(0, 7.5, 0, 1.25, 0.9, 1.25, C.cream, C.creamD, 12, 5);
    [3.0, 4.6, 6.1].forEach(function (y) { hullS.addTube([[0, y, 0], [0, y + 0.3, 0]], [1.53, 1.53], 12, C.gold, C.steelD, C.gold, false); });
    hullG.addBlob(0, 6.55, -1.38, 0.46, 0.32, 0.16, C.cyan, C.steelD, 7, 3);
    hullG.addBlob(0, 6.55, 1.38, 0.46, 0.32, 0.16, C.cyan, C.steelD, 7, 3);
    hullS.addBlob(0, 8.2, 0.9, 0.3, 0.24, 0.3, C.steelD, C.steel, 6, 3);

    var driveS = new G.GeoBuilder(), driveG = new G.GeoBuilder();
    driveS.addTube([[0, 2.7, 0], [0, 2.0, 0], [0, 1.25, 0], [0, 0.95, 0]], [0.5, 0.72, 0.95, 1.02], 12, C.steelD, C.steel, C.dark, false);
    for (var s = -1; s <= 1; s += 2) {
      driveS.addTube([[s * 1.72, 3.3, 0], [s * 1.72, 2.2, 0], [s * 1.72, 1.45, 0]], [0.4, 0.5, 0.62], 9, C.steelD, C.steel, C.dark, false);
      driveS.addTube([[s * 1.15, 3.3, 0], [s * 1.72, 3.35, 0]], [0.14, 0.14], 6, C.steelD, C.steel, C.steel, false);
      driveS.addTube([[s * 1.2, 2.6, 0], [s * 1.72, 2.5, 0]], [0.12, 0.12], 6, C.steelD, C.steel, C.steel, false);
    }
    driveG.addBlob(0, 0.9, 0, 0.82, 0.12, 0.82, C.amber, C.red, 9, 3);
    driveG.addBlob(-1.72, 1.4, 0, 0.5, 0.1, 0.5, C.amber, C.red, 8, 3);
    driveG.addBlob(1.72, 1.4, 0, 0.5, 0.1, 0.5, C.amber, C.red, 8, 3);

    var fuelS = new G.GeoBuilder(), fuelG = new G.GeoBuilder();
    for (var f = -1; f <= 1; f += 2) {
      fuelS.addTube([[f * 1.72, 3.4, 0], [f * 1.72, 5.9, 0]], [0.66, 0.66], 10, C.creamD, C.cream, C.cream, false);
      fuelS.addTube([[f * 1.72, 5.9, 0], [f * 1.72, 6.6, 0], [f * 1.72, 7.1, 0]], [0.66, 0.5, 0.1], 10, C.cream, C.gold, C.gold, false);
      fuelS.addTube([[f * 1.72, 4.2, 0], [f * 1.72, 4.45, 0]], [0.69, 0.69], 10, C.gold, C.steelD, C.gold, false);
      fuelS.addTube([[f * 1.2, 4.9, 0], [f * 1.72, 4.9, 0]], [0.16, 0.16], 6, C.steelD, C.steel, C.steel, false);
    }
    fuelG.addBlob(0, 3.75, 0, 0.36, 0.3, 0.36, C.mint, C.cyan, 6, 3);

    var coreS = new G.GeoBuilder(), coreG = new G.GeoBuilder();
    coreS.addTube([[0, 7.2, 0], [0, 7.9, 0], [0, 8.7, 0], [0, 9.45, 0]], [1.18, 1.0, 0.62, 0.05], 12, C.cream, C.creamD, C.gold, false);
    for (var q = 0; q < 4; q++) {
      var qa = q * PI / 2 + PI / 4;
      coreS.addTube([[Math.cos(qa) * 1.75, 1.55, Math.sin(qa) * 1.75], [Math.cos(qa) * 1.52, 2.7, Math.sin(qa) * 1.52], [Math.cos(qa) * 1.48, 3.3, Math.sin(qa) * 1.48]], [0.3, 0.12, 0.06], 6, C.gold, C.steelD, C.gold, true);
    }
    coreS.addTube([[0, 9.45, 0], [0, 10.3, 0]], [0.07, 0.04], 5, C.steelD, C.gold, C.gold, true);
    coreG.addBlob(0, 10.35, 0, 0.15, 0.15, 0.15, C.red, C.amber, 5, 3);
    coreG.addTube([[0, 8.2, 0], [0, 8.2, 0]], [0.9, 0.9], 10, C.cyan, C.mint, C.cyan, false);

    var flameG = new G.GeoBuilder();
    flameG.addBlob(0, 0.1, 0, 0.9, 1.6, 0.9, lin(0xfff2c0), lin(0xff7a2a), 9, 5);
    flameG.addBlob(0, -0.9, 0, 0.55, 2.2, 0.55, lin(0xffc46b), lin(0xff3a1a), 8, 5);

    function stageMesh(S, Gl) {
      var g = meshPair(S, Gl, 0x0a1826, 0.55);
      g.visible = false;
      return g;
    }
    var stages = { hull: stageMesh(hullS, hullG), drive: stageMesh(driveS, driveG), fuel: stageMesh(fuelS, fuelG), guidance: stageMesh(coreS, coreG) };
    var flame = new T.Mesh(flameG.geo(), new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.92 }));
    flame.frustumCulled = false; flame.visible = false; flame.position.set(0, 0.4, 0); flame.renderOrder = 6;
    return { stages: stages, flame: flame, flameMat: flame.material };
  }
  function buildPad(site) {
    var C = palette(), S = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    var padY = floorY(site.x, site.z);
    S.addBlob(0, 0.16, 0, 5.6, 0.36, 5.6, C.steel, C.dark, 14, 5);
    S.addBlob(0, 0.36, 0, 4.5, 0.14, 4.5, C.navy, C.steelD, 14, 3);
    for (var k = 0; k < 8; k++) {
      var a = k / 8 * TAU;
      Gl.addBlob(Math.cos(a) * 4.9, 0.5, Math.sin(a) * 4.9, 0.42, 0.05, 0.14, C.gold, C.amber, 5, 2);
    }
    for (var f = 0; f < 4; f++) {
      var fa = f * PI / 2 + PI / 4;
      S.addTube([[Math.cos(fa) * 3.5, 0.4, Math.sin(fa) * 3.5], [Math.cos(fa) * 3.9, 0.1, Math.sin(fa) * 3.9]], [0.22, 0.32], 6, C.steelD, C.steel, C.steel, false);
    }
    /* gantry tower */
    S.addTube([[-4.4, 0.2, -1.6], [-4.4, 6.0, -1.6], [-4.4, 11.0, -1.6]], [0.26, 0.22, 0.16], 6, C.steelD, C.steel, C.gold, true);
    S.addTube([[-3.6, 0.2, -0.8], [-3.6, 6.0, -0.8], [-3.6, 10.4, -0.8]], [0.14, 0.12, 0.08], 5, C.steelD, C.steel, C.steel, true);
    [1.6, 3.8, 6.0, 8.2, 9.8].forEach(function (y) {
      S.addTube([[-4.4, y, -1.6], [-3.6, y, -0.8]], [0.07, 0.07], 4, C.steelD, C.steel, C.steel, false);
      S.addTube([[-4.4, y, -1.6], [-3.2, y, -1.6]], [0.07, 0.07], 4, C.steelD, C.steel, C.steel, false);
    });
    S.addBlob(-3.1, 9.8, -1.6, 0.34, 0.24, 0.34, C.steel, C.steelD, 6, 3);
    Gl.addBlob(-2.85, 9.8, -1.6, 0.13, 0.13, 0.13, C.red, C.amber, 5, 3);
    var g = meshPair(S, Gl, 0x081826, 0.5);
    g.position.set(site.x, padY, site.z);
    return g;
  }

  X.buildShipwreck = function (scene) {
    var S = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    var dk = [0.09, 0.11, 0.15], md = [0.16, 0.2, 0.27], lt = [0.26, 0.32, 0.42];
    /* the broken survey ship Vantage hangs above the horizon, frozen mid-fall */
    S.addTube([[0, 0, -54], [0, 0.8, -32], [0, 0.6, -8], [0, 0.2, 14]], [4.5, 7.6, 8.2, 7.0], 12, dk, md, lt, true);
    S.addTube([[2.5, 1.2, 27], [3.2, -0.6, 34], [4.2, -2.4, 42]], [6.8, 6.0, 4.2], 12, md, md, dk, true);
    S.addTube([[0, 1.2, -10], [0, 6.8, -9], [0, 9.2, -8]], [3.4, 1.8, 0.8], 10, md, lt, md, true);
    S.addBlob(0, 0.4, -30, 8.9, 8.4, 2.0, lt, md, 12, 5);
    S.addBlob(-8.4, 0.4, 2, 2.2, 3.4, 9.5, md, dk, 8, 4);
    S.addBlob(8.4, 0.4, 2, 2.2, 3.4, 9.5, md, dk, 8, 4);
    S.addTube([[-9.4, 1.5, 40], [-9.4, 1.5, 47]], [3.2, 3.6], 10, md, dk, dk, true);
    S.addTube([[3.6, -2.2, 42], [5.4, -4.4, 47]], [3.4, 2.6], 10, dk, dk, dk, true);
    var R = rng(9091);
    for (var w = 0; w < 26; w++) {
      var wz = -38 + R() * 66, wa = (R() - 0.5) * 1.1, wr = 7.5 + R() * 0.6;
      Gl.addBlob(Math.sin(wa) * wr, 0.6 + Math.cos(wa) * 2.4 + (R() - 0.5) * 2, wz, 0.3, 0.26, 0.36, lin(0xffd08a), lin(0xff8a3c), 5, 3);
    }
    Gl.addBlob(4.0, -2.0, 46.5, 2.5, 2.0, 2.2, lin(0xfff2c0), lin(0xff6a2a), 9, 5);
    var mS = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, transparent: true, opacity: 0.62 });
    var mG = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
    var g = new T.Group();
    var ship = new T.Mesh(S.geo(), mS); ship.frustumCulled = false;
    var lights = new T.Mesh(Gl.geo(), mG); lights.frustumCulled = false;
    g.add(ship); g.add(lights);
    g.position.set(58, 52, 168);
    g.rotation.set(0.2, -0.5, 0.3);
    scene.add(g);
    return g;
  };

  /* ------------------------------------------------------------ buildable base pieces */
  X.BASE_TYPES = [
    { id: "room", name: "Habitat Room", cost: { scrap: 3, quartz: 2, copper: 2 }, desc: "A dry room on the seabed. Sets your respawn point." },
    { id: "fab", name: "Fabricator Bay", cost: { scrap: 2, quartz: 1, copper: 1 }, desc: "A second fabricator you can use anywhere." },
    { id: "garden", name: "Aqua Garden", cost: { kelp: 2, bio: 1, scrap: 1 }, desc: "Grows one Ration Pack every 25 seconds." },
    { id: "med", name: "Med Station", cost: { bio: 2, quartz: 1, copper: 1 }, desc: "Heals you to full when you use it." }
  ];
  X.buildBasePiece = function (type) {
    var C = palette(), S = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    if (type === "room") {
      S.addBlob(0, 0.5, 0, 2.5, 0.55, 2.5, C.steel, C.dark, 10, 4);
      S.addBlob(0, 1.65, 0, 2.2, 1.65, 2.2, C.cream, C.creamD, 10, 6);
      S.addBlob(0, 0.95, 2.15, 0.75, 0.8, 0.36, C.steelD, C.dark, 8, 4);
      S.addBlob(0, 0.98, 2.42, 0.55, 0.56, 0.14, C.gold, C.steelD, 8, 3);
      for (var p = 0; p < 3; p++) {
        var a = -0.7 + p * 0.7;
        Gl.addBlob(Math.sin(a) * 2.08, 1.85, Math.cos(a) * 2.08, 0.28, 0.22, 0.12, C.cyan, C.steel, 6, 3);
      }
      S.addTube([[0, 3.25, 0], [0.1, 4.0, 0.08], [0.22, 4.6, 0.14]], [0.06, 0.05, 0.03], 5, C.steelD, C.steel, C.gold, true);
      Gl.addBlob(0.22, 4.66, 0.14, 0.12, 0.12, 0.12, C.mint, C.cyan, 5, 3);
    } else if (type === "fab") {
      S.addBlob(0, 0.25, 0, 1.15, 0.3, 1.15, C.steelD, C.dark, 9, 3);
      S.addTube([[0, 0.35, 0], [0, 1.45, 0]], [0.42, 0.32], 8, C.steelD, C.steel, C.steel, false);
      S.addBlob(0, 1.72, 0.05, 0.78, 0.55, 0.58, C.cream, C.steelD, 9, 5);
      Gl.addBlob(0, 1.84, 0.54, 0.52, 0.28, 0.1, C.cyan, C.mint, 6, 3);
      S.addBlob(-0.66, 0.85, -0.1, 0.28, 0.5, 0.3, C.gold, C.steelD, 6, 4);
      S.addBlob(0.66, 0.8, -0.1, 0.26, 0.42, 0.28, C.steel, C.steelD, 6, 4);
    } else if (type === "garden") {
      S.addBlob(0, 0.22, 0, 1.45, 0.3, 1.45, C.steel, C.steelD, 10, 3);
      S.addBlob(0, 0.44, 0, 1.2, 0.16, 1.2, lin(0x2a3a22), lin(0x14200f), 9, 2);
      var R = rng(717);
      for (var g = 0; g < 9; g++) {
        var ga = g / 9 * TAU + 0.3, gr = 0.25 + R() * 0.72, gx = Math.cos(ga) * gr, gz = Math.sin(ga) * gr, gh = 0.6 + R() * 0.7;
        S.addTube([[gx, 0.45, gz], [gx + 0.1, 0.45 + gh * 0.6, gz - 0.06], [gx + 0.04, 0.45 + gh, gz]], [0.09, 0.075, 0.04], 4, lin(0x1c4a24), lin(0x58b248), lin(0xc8f08a), true);
        Gl.addBlob(gx + 0.04, 0.5 + gh, gz, 0.12, 0.14, 0.12, lin(0xe0ffc0), lin(0x7dffca), 5, 3);
      }
    } else {
      /* med station */
      S.addBlob(0, 0.25, 0, 1.25, 0.3, 0.85, C.steelD, C.dark, 9, 3);
      S.addBlob(0, 1.0, -0.18, 0.82, 1.05, 0.5, C.cream, C.creamD, 9, 5);
      S.addBlob(0, 0.9, 0.3, 0.55, 0.42, 0.34, C.steel, C.steelD, 8, 4);
      Gl.addBlob(0, 1.5, 0.26, 0.34, 0.1, 0.08, C.mint, lin(0x2fd8a0), 5, 2);
      Gl.addBlob(0, 1.5, 0.26, 0.1, 0.34, 0.08, C.mint, lin(0x2fd8a0), 5, 2);
      S.addTube([[0.86, 0.3, -0.1], [0.86, 1.8, -0.1]], [0.09, 0.07], 5, C.steelD, C.steel, C.steel, true);
      Gl.addBlob(0.86, 1.9, -0.1, 0.14, 0.14, 0.14, C.mint, C.cyan, 5, 3);
    }
    var g = meshPair(S, Gl, 0x081826, 0.5);
    g.userData.type = type;
    return g;
  };

  /* ------------------------------------------------------------ vehicles */
  X.buildVehicle = function (kind) {
    var C = palette(), S = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    var g = new T.Group();
    if (kind === "skiff") {
      var hullA = lin(0xff9a3c), hullB = lin(0xffd27a), hullC = lin(0xfff3d8), steel = lin(0x33465a), steelL = lin(0x7e92a3);
      /* teardrop glass-canopy sub: forward is -z */
      S.addTube([[0, 0.02, 1.75], [0, 0.08, 1.0], [0, 0.14, 0.0], [0, 0.08, -1.1], [0, 0.02, -1.85]], [0.22, 0.56, 0.76, 0.62, 0.3], 10, hullA, hullB, hullC, true);
      S.addTube([[0, -0.16, 1.2], [0, -0.2, 0.0], [0, -0.14, -1.2]], [0.3, 0.5, 0.36], 8, steel, steelL, steelL, true);
      S.addBlob(0, 0.56, -0.18, 0.5, 0.34, 0.7, lin(0x6ff6ff), lin(0x1a4a6a), 8, 4);
      Gl.addBlob(0, 0.6, -0.18, 0.42, 0.26, 0.6, lin(0xb8fbff), lin(0x2ad8ff), 7, 3);
      for (var s = -1; s <= 1; s += 2) {
        S.addTube([[s * 0.62, 0.05, -0.4], [s * 1.12, 0.2, 0.25], [s * 1.2, 0.24, 0.72]], [0.18, 0.12, 0.03], 6, hullA, hullB, hullC, true);
        S.addTube([[s * 0.36, -0.02, 1.3], [s * 0.34, -0.02, 1.95], [s * 0.34, -0.02, 2.12]], [0.27, 0.24, 0.2], 8, steel, steelL, steel, false);
        Gl.addBlob(s * 0.34, -0.02, 2.15, 0.19, 0.19, 0.06, lin(0xb8fbff), lin(0x2ad8ff), 6, 3);
        Gl.addBlob(s * 0.36, 0.12, -1.82, 0.13, 0.1, 0.07, lin(0xffffff), lin(0xfff0b0), 5, 2);
        S.addTube([[s * 0.42, -0.34, 1.1], [s * 0.5, -0.36, -0.9]], [0.07, 0.06], 5, steel, steelL, steel, false);
      }
      S.addTube([[0, 0.3, 0.95], [0, 0.72, 0.85], [0, 0.84, 0.6]], [0.1, 0.07, 0.04], 5, hullA, steel, steelL, true);
      Gl.addBlob(0, 0.86, 0.58, 0.09, 0.09, 0.09, C.red, C.amber, 5, 2);
      var prop = new T.Group();
      var pg = new G.GeoBuilder();
      pg.addBlob(0, 0, -0.04, 0.24, 0.07, 0.02, steel, steelL, 5, 2);
      pg.addBlob(0, 0, 0.04, 0.24, 0.07, 0.02, steel, steelL, 5, 2);
      var propMesh = new T.Mesh(pg.geo(), structMat(0x0a1826, 0.5)); propMesh.frustumCulled = false;
      prop.add(propMesh); prop.position.set(0, -0.02, 2.2); g.add(prop);
      g.userData.prop = prop;
    } else {
      /* rig exosuit: torso pod, visor, drill arm and heavy legs, faces -z */
      var org = lin(0xffa23c), orgD = lin(0xb85a1e), steel = lin(0x3a4e62), steelL = lin(0x8fa4b6), gold = lin(0xffcf6a);
      S.addBlob(0, 1.6, 0, 0.74, 0.88, 0.62, org, orgD, 10, 5);
      S.addBlob(0, 1.5, -0.5, 0.52, 0.54, 0.28, steel, lin(0x1c2836), 8, 4);
      S.addBlob(0, 1.72, -0.78, 0.32, 0.18, 0.08, C.cyan, steel, 6, 3);
      Gl.addBlob(0, 1.74, -0.82, 0.26, 0.11, 0.05, lin(0xc8fbff), C.cyan, 6, 2);
      S.addBlob(0, 2.52, -0.06, 0.38, 0.34, 0.38, steelL, steel, 9, 5);
      S.addBlob(0, 2.52, -0.34, 0.28, 0.16, 0.12, C.cyan, steel, 7, 3);
      Gl.addBlob(0, 2.56, -0.4, 0.2, 0.08, 0.05, lin(0xffffff), C.amber, 5, 2);
      for (var a = -1; a <= 1; a += 2) {
        S.addBlob(a * 0.92, 2.05, 0.02, 0.42, 0.4, 0.46, steelL, steel, 8, 4);
        S.addTube([[a * 0.95, 1.95, 0.0], [a * 1.12, 1.15, -0.2], [a * 0.98, 0.55, -0.55]], [0.26, 0.22, 0.18], 7, org, orgD, steel, false);
        S.addTube([[a * 0.42, 0.95, 0], [a * 0.5, 0.38, 0.06], [a * 0.54, 0.14, 0.02]], [0.26, 0.23, 0.2], 7, steel, steelL, steel, false);
        S.addBlob(a * 0.56, 0.1, -0.1, 0.3, 0.18, 0.46, steelL, steel, 7, 3);
      }
      S.addBlob(0, 1.72, 0.6, 0.52, 0.64, 0.34, steel, lin(0x1c2836), 8, 4);
      Gl.addBlob(0, 2.1, 0.86, 0.14, 0.14, 0.1, C.mint, C.cyan, 5, 2);
      /* drill arm on the left, claw on the right */
      S.addTube([[-0.98, 0.55, -0.55], [-1.0, 0.45, -1.0], [-1.0, 0.42, -1.5]], [0.3, 0.34, 0.1], 8, steel, steelL, gold, true);
      S.addBlob(-1.0, 0.48, -1.12, 0.4, 0.14, 0.4, gold, steel, 7, 3);
      S.addTube([[0.98, 0.55, -0.55], [1.02, 0.5, -0.9], [0.9, 0.46, -1.2]], [0.2, 0.18, 0.14], 6, steel, steelL, steel, true);
      S.addTube([[0.9, 0.46, -1.2], [0.78, 0.52, -1.5]], [0.12, 0.03], 5, steel, gold, gold, true);
      S.addTube([[0.9, 0.46, -1.2], [1.04, 0.4, -1.5]], [0.12, 0.03], 5, steel, gold, gold, true);
      S.addBlob(0, 1.0, -0.5, 0.36, 0.24, 0.2, gold, orgD, 6, 3);
    }
    var struct = new T.Mesh(S.geo(), structMat(0x0a1826, 0.55)); struct.frustumCulled = false;
    g.add(struct);
    if (Gl.p.length) { var glow = new T.Mesh(Gl.geo(), glowMat()); glow.frustumCulled = false; g.add(glow); g.userData.glow = glow; }
    g.userData.kind = kind;
    return g;
  };

  /* ------------------------------------------------------------ assemble everything */
  X.setRocketStage = function (out, n) {
    if (!out || !out.rocketStages) return;
    var order = ["drive", "fuel", "hull", "guidance"];
    for (var i = 0; i < order.length; i++) {
      var m = out.rocketStages[order[i]];
      if (m) m.visible = i < n;
    }
  };
  X.buildAll = function (scene, env) {
    var out = { sites: {}, root: new T.Group() };
    scene.add(out.root);
    out.scenery = X.buildScenery(scene);
    X.SITES.forEach(function (s) {
      var g = null;
      if (s.kind === "seabase") g = buildCamp(s);
      else if (s.kind === "vault") g = buildVault(s);
      else if (s.kind === "bloom") g = buildBloom(s);
      else if (s.kind === "pad") g = buildPad(s);
      if (g) { out.root.add(g); out.sites[s.id] = g; }
    });
    var pad = X.site("pad");
    var rp = buildRocketParts();
    var rocket = new T.Group();
    rocket.add(rp.stages.drive); rocket.add(rp.stages.fuel); rocket.add(rp.stages.hull); rocket.add(rp.stages.guidance);
    rocket.add(rp.flame);
    rocket.position.set(pad.x, floorY(pad.x, pad.z) + 0.52, pad.z);
    out.root.add(rocket);
    out.rocket = rocket; out.rocketStages = rp.stages; out.rocketFlame = rp.flame; out.rocketFlameMat = rp.flameMat;
    X.setRocketStage(out, 0);
    out.ship = X.buildShipwreck(scene);
    return out;
  };

  window.DDExp = X;
  X._part = 4;
})();

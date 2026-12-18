/* Ironwake — level data. Rooms and corridors use inclusive cell coordinates.
   Props and lights use "edge units": x = (px - cols/2) * CELL metres. */
(function () {
  "use strict";
  var IW = window.IW = window.IW || {};
  var L = IW.Levels = IW.Levels || {};

  L.defs = [
    {
      id: "slagworks", name: "Slagworks", number: "01", tag: "LEVEL 01 · FOUNDRY",
      objective: "Push through the Slagworks and reach the outflow gate.",
      theme: "foundry", cols: 33, rows: 24,
      rooms: [
        { x0: 2, z0: 15, x1: 8, z1: 20, floor: "A" },
        { x0: 12, z0: 11, x1: 21, z1: 20, floor: "A" },
        { x0: 25, z0: 11, x1: 31, z1: 20, floor: "B" }
      ],
      corridors: [
        { x0: 9, z0: 17, x1: 11, z1: 18, floor: "A" },
        { x0: 22, z0: 16, x1: 24, z1: 17, floor: "B" }
      ],
      extras: [
        { x0: 15, z0: 15, x1: 18, z1: 15, floor: "H" },
        { x0: 26, z0: 16, x1: 29, z1: 16, floor: "H" },
        { x0: 29, z0: 16, x1: 29, z1: 17, floor: "H" }
      ],
      solids: [[14, 13], [19, 13], [14, 18], [19, 18]],
      start: { c: 3, r: 18, yaw: -Math.PI / 2 },
      exit: { c: 30, r: 18 },
      palette: {
        wall: "wallFoundry", floorA: "floorFoundry", floorB: "floorFoundry", hazard: "hazard",
        trim: "trim", ceiling: "ceiling", accentA: 0xff8a3a, accentB: 0x68e6ff,
        bg: 0x1a0c08, fog: 0x1a0c08, fogNear: 10, fogFar: 62,
        hemiSky: 0xffc090, hemiGround: 0x3a1c12, hemiInt: 0.86,
        dir: 0xffd8b8, dirInt: 0.92, dirPos: [-0.45, 1, 0.32], ambient: 0x5a3424, ambientInt: 0.5
      },
      lights: [
        { x: 5.5, z: 17.5, y: 4.7, color: 0xffc78e, intensity: 1.55, distance: 19 },
        { x: 16.5, z: 15.5, y: 4.8, color: 0xffa45e, intensity: 1.55, distance: 23 },
        { x: 28.5, z: 15.5, y: 4.8, color: 0xff8a44, intensity: 1.65, distance: 24 }
      ],
      props: [
        { type: "crucible", x: 13.15, z: 11.55, light: true },
        { type: "crucible", x: 20.85, z: 19.45, light: true },
        { type: "crucible", x: 25.7, z: 11.55, light: true },
        { type: "crucible", x: 30.8, z: 19.35, light: true },
        { type: "crate", x: 21.45, z: 11.35, scale: 1.05 },
        { type: "crate", x: 21.45, z: 12.35, scale: 0.85 },
        { type: "crate", x: 2.45, z: 15.4, scale: 0.95 },
        { type: "crate", x: 8.3, z: 20.45, scale: 0.9 },
        { type: "crate", x: 31.35, z: 12.4, scale: 1.0, stack: 2 },
        { type: "brazier", x: 2.45, z: 20.45, light: false },
        { type: "brazier", x: 31.45, z: 15.5, light: false },
        { type: "pipe", a: [12.14, 13.4], b: [12.14, 16.6], y: 3.95 },
        { type: "pipe", a: [21.86, 14.2], b: [21.86, 18.9], y: 4.1 },
        { type: "pipe", a: [25.14, 16.8], b: [25.14, 19.7], y: 3.9 },
        { type: "pipe", a: [25.3, 11.14], b: [27.6, 11.14], y: 4.2 },
        { type: "barrel", x: 8.3, z: 16.2 },
        { type: "barrel", x: 12.4, z: 19.6 },
        { type: "barrel", x: 20.2, z: 11.35 },
        { type: "barrel", x: 25.4, z: 19.5 },
        { type: "barrel", x: 31.3, z: 17.3 },
        { type: "beam", a: [12, 13], b: [22, 13], y: 5.02 },
        { type: "beam", a: [12, 16], b: [22, 16], y: 5.02 },
        { type: "beam", a: [12, 19], b: [22, 19], y: 5.02 },
        { type: "beam", a: [25, 13.5], b: [32, 13.5], y: 5.02 },
        { type: "beam", a: [25, 17.5], b: [32, 17.5], y: 5.02 },
        { type: "beam", a: [2, 17.5], b: [9, 17.5], y: 5.02 }
      ],
      pickups: [
        { type: "shells", c: 6, r: 16 },
        { type: "health", c: 13, r: 19 },
        { type: "armor", c: 20, r: 11 },
        { type: "cells", c: 26, r: 19 },
        { type: "shells", c: 29, r: 11 },
        { type: "health", c: 25, r: 16 },
        { type: "armor", c: 27, r: 19 }
      ],
      waves: [
        { banner: "HOSTILES INBOUND", sub: "Slagworks entry floor", trigger: { c: 3, r: 18, rad: 2.6 }, enemies: [
          { type: "husk", c: 6, r: 16 }, { type: "husk", c: 7, r: 19 }, { type: "husk", c: 11, r: 17 }
        ] },
        { banner: "SMELTING HALL", sub: "Clear the floor", trigger: { c: 16, r: 15, rad: 3.2 }, enemies: [
          { type: "husk", c: 13, r: 12 }, { type: "husk", c: 20, r: 12 }, { type: "husk", c: 19, r: 19 },
          { type: "spitter", c: 13, r: 16 }, { type: "spitter", c: 20, r: 15 }
        ] },
        { banner: "CRUCIBLE VAULT", sub: "Break their line", trigger: { c: 28, r: 15, rad: 3.2 }, enemies: [
          { type: "husk", c: 26, r: 12 }, { type: "husk", c: 30, r: 12 }, { type: "husk", c: 26, r: 19 },
          { type: "spitter", c: 29, r: 15 }, { type: "spitter", c: 28, r: 19 }
        ] }
      ]
    },

    {
      id: "ossuary", name: "Ossuary Pumpworks", number: "02", tag: "LEVEL 02 · CISTERN",
      objective: "Drain the Ossuary Pumpworks and reach the far chapel.",
      theme: "ossuary", cols: 34, rows: 22,
      rooms: [
        { x0: 2, z0: 9, x1: 8, z1: 15, floor: "A" },
        { x0: 12, z0: 6, x1: 21, z1: 18, floor: "A" },
        { x0: 25, z0: 7, x1: 32, z1: 18, floor: "A" }
      ],
      corridors: [
        { x0: 9, z0: 11, x1: 11, z1: 12, floor: "B" },
        { x0: 22, z0: 11, x1: 24, z1: 12, floor: "B" }
      ],
      extras: [
        { x0: 15, z0: 11, x1: 18, z1: 12, floor: "B" },
        { x0: 27, z0: 12, x1: 29, z1: 12, floor: "H" },
        { x0: 4, z0: 12, x1: 6, z1: 12, floor: "H" }
      ],
      solids: [[14, 9], [19, 9], [14, 15], [19, 15], [27, 9], [30, 9], [27, 16], [30, 16]],
      start: { c: 4, r: 12, yaw: -Math.PI / 2 },
      exit: { c: 30, r: 14 },
      palette: {
        wall: "wallOssuary", floorA: "floorOssuary", floorB: "floorOssuary", hazard: "hazard",
        trim: "trim", ceiling: "ceiling", accentA: 0x63e6b0, accentB: 0x7fe9ff,
        bg: 0x071515, fog: 0x071515, fogNear: 9, fogFar: 58,
        hemiSky: 0x9fe4d4, hemiGround: 0x122a2b, hemiInt: 0.78,
        dir: 0xc2e2dc, dirInt: 0.8, dirPos: [0.38, 1, 0.25], ambient: 0x1e4444, ambientInt: 0.52
      },
      lights: [
        { x: 5.5, z: 12.5, y: 4.6, color: 0x9adfd0, intensity: 1.45, distance: 18 },
        { x: 16.5, z: 12.5, y: 4.8, color: 0x7fe2c7, intensity: 1.55, distance: 25 },
        { x: 22.5, z: 11.5, y: 4.4, color: 0xffb36a, intensity: 1.3, distance: 15 },
        { x: 28.5, z: 12.5, y: 4.8, color: 0x8ee5cf, intensity: 1.5, distance: 24 }
      ],
      props: [
        { type: "vat", x: 13.15, z: 6.75, light: true },
        { type: "vat", x: 20.85, z: 6.75, light: false },
        { type: "vat", x: 13.15, z: 17.25, light: false },
        { type: "vat", x: 20.85, z: 17.25, light: true },
        { type: "vat", x: 25.75, z: 7.8, light: true, scale: 0.9 },
        { type: "vat", x: 31.45, z: 17.3, light: true, scale: 0.9 },
        { type: "brazier", x: 2.45, z: 9.45, light: true, color: 0x6cf0c0 },
        { type: "brazier", x: 8.45, z: 15.5, light: false, color: 0x6cf0c0 },
        { type: "crate", x: 8.35, z: 10.4, scale: 0.9 },
        { type: "crate", x: 21.5, z: 16.6, scale: 1.0, stack: 2 },
        { type: "crate", x: 12.4, z: 17.45, scale: 0.85 },
        { type: "crate", x: 25.45, z: 12.35, scale: 0.95 },
        { type: "pipe", a: [12.15, 7.3], b: [12.15, 10.6], y: 3.9 },
        { type: "pipe", a: [21.85, 13.3], b: [21.85, 17.4], y: 4.0 },
        { type: "pipe", a: [25.2, 13.3], b: [27.7, 13.3], y: 4.15 },
        { type: "pipe", a: [17.2, 6.12], b: [19.8, 6.12], y: 4.2 },
        { type: "barrel", x: 8.35, z: 13.4 },
        { type: "barrel", x: 12.45, z: 8.6 },
        { type: "barrel", x: 21.55, z: 14.9 },
        { type: "barrel", x: 25.5, z: 16.5 },
        { type: "barrel", x: 32.35, z: 10.3 },
        { type: "beam", a: [12, 8], b: [22, 8], y: 5.02 },
        { type: "beam", a: [12, 12], b: [22, 12], y: 5.02 },
        { type: "beam", a: [12, 16], b: [22, 16], y: 5.02 },
        { type: "beam", a: [25, 10], b: [33, 10], y: 5.02 },
        { type: "beam", a: [25, 14.5], b: [33, 14.5], y: 5.02 },
        { type: "beam", a: [2, 12], b: [9, 12], y: 5.02 }
      ],
      pickups: [
        { type: "shells", c: 7, r: 10 },
        { type: "armor", c: 8, r: 14 },
        { type: "health", c: 13, r: 17 },
        { type: "cells", c: 25, r: 8 },
        { type: "shells", c: 25, r: 17 },
        { type: "health", c: 16, r: 7 },
        { type: "cells", c: 6, r: 14 }
      ],
      waves: [
        { banner: "THE DRAIN GALLERY", sub: "Something stirs below", trigger: { c: 4, r: 12, rad: 2.6 }, enemies: [
          { type: "husk", c: 6, r: 10 }, { type: "husk", c: 7, r: 14 }, { type: "husk", c: 10, r: 11 }, { type: "spitter", c: 13, r: 12 }
        ] },
        { banner: "CISTERN HALL", sub: "Heavy signature detected", trigger: { c: 16, r: 12, rad: 3.3 }, enemies: [
          { type: "husk", c: 13, r: 7 }, { type: "husk", c: 20, r: 7 }, { type: "husk", c: 18, r: 17 },
          { type: "spitter", c: 20, r: 13 }, { type: "spitter", c: 14, r: 17 }, { type: "brute", c: 16, r: 15 }
        ] },
        { banner: "BONE PUMP CHAPEL", sub: "Break the last line", trigger: { c: 28, r: 12, rad: 3.3 }, enemies: [
          { type: "brute", c: 28, r: 8 }, { type: "brute", c: 28, r: 17 }, { type: "spitter", c: 31, r: 10 },
          { type: "spitter", c: 31, r: 12 }, { type: "husk", c: 26, r: 11 }, { type: "husk", c: 26, r: 14 }
        ] }
      ]
    },

    {
      id: "crucible", name: "Core Crucible", number: "03", tag: "LEVEL 03 · REACTOR",
      objective: "Destroy The Forgeheart and reach the core gate.",
      theme: "reactor", cols: 27, rows: 27,
      rooms: [
        { x0: 11, z0: 23, x1: 15, z1: 25, floor: "B" },
        { x0: 6, z0: 5, x1: 20, z1: 19, floor: "A" }
      ],
      corridors: [
        { x0: 12, z0: 20, x1: 14, z1: 22, floor: "B" }
      ],
      extras: [
        { x0: 15, z0: 11, x1: 18, z1: 13, floor: "H" }
      ],
      solids: [
        [9, 8], [17, 8], [9, 15], [17, 15],
        [6, 5], [7, 5], [6, 6], [19, 5], [20, 5], [20, 6],
        [6, 19], [7, 19], [6, 18], [19, 19], [20, 19], [20, 18]
      ],
      start: { c: 13, r: 24, yaw: 0 },
      exit: { c: 13, r: 6 },
      palette: {
        wall: "wallReactor", floorA: "floorReactor", floorB: "floorReactor", hazard: "hazard",
        trim: "trim", ceiling: "ceiling", accentA: 0xffa63e, accentB: 0x74eaff,
        bg: 0x0d0707, fog: 0x0d0707, fogNear: 11, fogFar: 68,
        hemiSky: 0xffc090, hemiGround: 0x2a1414, hemiInt: 0.96,
        dir: 0xffe0c6, dirInt: 1.02, dirPos: [-0.3, 1, 0.4], ambient: 0x5c352a, ambientInt: 0.56
      },
      lights: [
        { x: 13.5, z: 24.5, y: 4.5, color: 0xffc48c, intensity: 1.7, distance: 18 },
        { x: 13.5, z: 12.5, y: 5.0, color: 0xffa052, intensity: 2.3, distance: 32 }
      ],
      props: [
        { type: "crucible", x: 8.35, z: 6.35, light: true, scale: 1.15 },
        { type: "crucible", x: 18.65, z: 6.35, light: false, scale: 1.15 },
        { type: "crucible", x: 8.35, z: 18.35, light: false, scale: 1.15 },
        { type: "crucible", x: 18.65, z: 18.35, light: true, scale: 1.15 },
        { type: "brazier", x: 12.22, z: 20.4, light: false, color: 0x7fe8ff },
        { type: "brazier", x: 14.78, z: 20.4, light: false, color: 0x7fe8ff },
        { type: "pipe", a: [6.15, 8.2], b: [6.15, 12.8], y: 4.15 },
        { type: "pipe", a: [6.15, 14.9], b: [6.15, 17.2], y: 4.15 },
        { type: "pipe", a: [20.85, 8.2], b: [20.85, 12.8], y: 4.15 },
        { type: "pipe", a: [20.85, 14.9], b: [20.85, 17.2], y: 4.15 },
        { type: "barrel", x: 6.4, z: 12.2 },
        { type: "barrel", x: 20.4, z: 12.2 },
        { type: "barrel", x: 11.3, z: 24.5 },
        { type: "barrel", x: 15.5, z: 24.6 },
        { type: "barrel", x: 11.4, z: 8.4 },
        { type: "beam", a: [6, 8], b: [21, 8], y: 5.02 },
        { type: "beam", a: [6, 12], b: [21, 12], y: 5.02 },
        { type: "beam", a: [6, 16], b: [21, 16], y: 5.02 },
        { type: "beam", a: [11, 21.5], b: [16, 21.5], y: 5.02 }
      ],
      pickups: [
        { type: "health", c: 10, r: 17 },
        { type: "shells", c: 16, r: 17 },
        { type: "armor", c: 13, r: 15 },
        { type: "cells", c: 10, r: 12 },
        { type: "health", c: 17, r: 12 },
        { type: "shells", c: 13, r: 7 },
        { type: "armor", c: 13, r: 21 },
        { type: "armor", c: 6, r: 7 }
      ],
      waves: [
        { banner: "CORE APPROACH", sub: "Clear the corridor", trigger: { c: 13, r: 24, rad: 2.5 }, enemies: [
          { type: "husk", c: 13, r: 22 }, { type: "husk", c: 14, r: 21 }, { type: "spitter", c: 13, r: 18 }
        ] },
        { banner: "THE FORGEHEART", sub: "Its core is only exposed after a slam", boss: true, trigger: { c: 13, r: 17, rad: 2.2 }, enemies: [
          { type: "boss", c: 13, r: 9 }
        ] }
      ]
    }
  ];
})();

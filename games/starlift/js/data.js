/* Starlift Program — parts, bodies, tech tree, experiments, contracts and shared constants. Original game data. */
(function () {
  "use strict";

  /* ============================================================ PARTS */
  var PARTS = {
    pod: {
      id: "pod", name: "Kestrel MK1", short: "Kestrel Pod", kind: "Command", stack: true,
      dry: 0.8, fuel: 0, cost: 1000, crew: 1, h: 2.2, ec: 60, tech: "basic",
      desc: "A snug one-seat command pod with a round porthole and a heat-shielded belly."
    },
    probe: {
      id: "probe", name: "Wren Core", short: "Wren Probe", kind: "Command", stack: true,
      dry: 0.3, fuel: 0, cost: 500, crew: 0, h: 1.4, ec: 80, tech: "electrics",
      desc: "A tiny uncrewed brain box. Lighter than a pod, but it cannot sign for a landing."
    },
    lander: {
      id: "lander", name: "Wren Lander Can", short: "Lander Can", kind: "Command", stack: true,
      dry: 1.4, fuel: 0, cost: 1600, crew: 1, h: 1.9, ec: 100, tech: "advanced",
      desc: "A squat landing can with four tiny windows and a soft-touch crush core. Made for moon hops."
    },
    cabin: {
      id: "cabin", name: "Osprey Crew Cabin", short: "Osprey Cabin", kind: "Command", stack: true,
      dry: 2.2, fuel: 0, cost: 2600, crew: 3, h: 2.4, ec: 150, tech: "advanced",
      desc: "A three-seat habitation module with a hatch, a handrail and enough room for a long trip."
    },
    finch: {
      id: "finch", name: "Finch T50", short: "Finch T50", kind: "Tank", stack: true,
      dry: 0.12, fuel: 0.5, cost: 80, h: 1.1, tech: "basic",
      desc: "A pocket-sized tank for tiny upper stages and trim burns."
    },
    dove: {
      id: "dove", name: "Dove T100", short: "Dove T100", kind: "Tank", stack: true,
      dry: 0.25, fuel: 1.0, cost: 150, h: 2.2, tech: "basic",
      desc: "A slim aluminium tank for short hops and upper stages."
    },
    sparrow: {
      id: "sparrow", name: "Sparrow T200", short: "Sparrow T200", kind: "Tank", stack: true,
      dry: 0.4, fuel: 2.5, cost: 300, h: 3.0, tech: "basic",
      desc: "The dependable middle-weight tank. Pairs well with the Pip engine."
    },
    albatross: {
      id: "albatross", name: "Albatross T400", short: "Albatross T400", kind: "Tank", stack: true,
      dry: 0.8, fuel: 5.0, cost: 500, h: 4.0, tech: "rocketry",
      desc: "A tall core tank with five tonnes of propellant and a striped waist."
    },
    pelican: {
      id: "pelican", name: "Pelican T800", short: "Pelican T800", kind: "Tank", stack: true,
      dry: 1.4, fuel: 10.0, cost: 950, h: 5.0, tech: "rocketry",
      desc: "A fat orange-banded core tank for heavy lifters and long burns."
    },
    aurora: {
      id: "aurora", name: "Aurora T1600", short: "Aurora T1600", kind: "Tank", stack: true,
      dry: 2.6, fuel: 22.0, cost: 1700, h: 6.0, tech: "interplanetary",
      desc: "The big silver dewara tank. Enough propellant to cross the inner system."
    },
    taper: {
      id: "taper", name: "Taper Adapter", short: "Adapter", kind: "Structure", stack: true,
      dry: 0.2, fuel: 0, cost: 120, h: 0.9, tech: "basic",
      desc: "A clean shoulder that steps from a wide tank to a narrow engine or pod."
    },
    nose: {
      id: "nose", name: "Osprey Nose Cone", short: "Nose Cone", kind: "Aero", stack: true,
      dry: 0.1, fuel: 0, cost: 90, h: 0.9, tech: "survivability",
      desc: "A pointed cap that cuts drag up high. Place it on the top of the stack."
    },
    pip: {
      id: "pip", name: "Pip Engine", short: "Pip Engine", kind: "Engine", stack: true,
      dry: 0.3, fuel: 0, cost: 600, thrust: 75, isp: 320, h: 1.4, tech: "basic",
      desc: "A small liquid engine. Throttleable, restartable and gentle on fuel."
    },
    tern: {
      id: "tern", name: "Tern Engine", short: "Tern Engine", kind: "Engine", stack: true,
      dry: 0.5, fuel: 0, cost: 1100, thrust: 105, isp: 345, h: 1.5, tech: "rocketry",
      desc: "A mid-size engine with an extendable nozzle skirt. A good all-rounder."
    },
    skipper: {
      id: "skipper", name: "Skipper Engine", short: "Skipper Engine", kind: "Engine", stack: true,
      dry: 1.2, fuel: 0, cost: 1500, thrust: 210, isp: 330, h: 1.8, tech: "rocketry",
      desc: "A broad-bell core engine that lifts heavy stacks off the pad."
    },
    heron: {
      id: "heron", name: "Heron Vac Engine", short: "Heron Vac", kind: "Engine", stack: true,
      dry: 0.8, fuel: 0, cost: 1400, thrust: 95, isp: 380, h: 1.8, tech: "advanced",
      desc: "A long vacuum bell. Thirsty at sea level, brilliant in space."
    },
    gale: {
      id: "gale", name: "Gale Heavy Engine", short: "Gale Engine", kind: "Engine", stack: true,
      dry: 0.9, fuel: 0, cost: 1200, thrust: 150, isp: 305, h: 1.6, tech: "advanced",
      desc: "A rugged pump-fed engine with a wide throttle range."
    },
    osprey: {
      id: "osprey", name: "Osprey Heavy Engine", short: "Osprey Heavy", kind: "Engine", stack: true,
      dry: 2.4, fuel: 0, cost: 3200, thrust: 480, isp: 335, h: 2.2, tech: "interplanetary",
      desc: "Four combustion chambers in a ring. The only engine that lifts an Aurora stack."
    },
    alder: {
      id: "alder", name: "Alder Booster", short: "Alder Booster", kind: "Booster", radial: true,
      dry: 0.6, fuel: 3.0, cost: 900, thrust: 240, isp: 220, h: 3.4, tech: "basic",
      desc: "A strap-on solid booster. Fires at liftoff and drops away when empty."
    },
    birch: {
      id: "birch", name: "Birch SRB", short: "Birch SRB", kind: "Booster", radial: true,
      dry: 1.0, fuel: 5.5, cost: 1400, thrust: 320, isp: 215, h: 4.2, tech: "rocketry",
      desc: "A tall white solid booster with a dark nose. Lots of thrust, short burn."
    },
    chute: {
      id: "chute", name: "Canopy Chute", short: "Canopy Chute", kind: "Recovery", stack: true,
      dry: 0.1, fuel: 0, cost: 200, h: 0.9, tech: "basic",
      desc: "A bright recovery canopy. Deploys low and slow to bring the crew home."
    },
    clamp: {
      id: "clamp", name: "Clamp Decoupler", short: "Clamp Ring", kind: "Stage", stack: true,
      dry: 0.15, fuel: 0, cost: 200, h: 0.55, tech: "basic", decoupler: true,
      desc: "A ring that lets a spent lower stage fall away cleanly."
    },
    separator: {
      id: "separator", name: "Stack Separator", short: "Separator", kind: "Stage", stack: true,
      dry: 0.12, fuel: 0, cost: 260, h: 0.45, tech: "rocketry", decoupler: true,
      desc: "A slim decoupler with a small built-in ullage motor. Stacks cleanly between tanks."
    },
    fin: {
      id: "fin", name: "Kestrel Fin", short: "Kestrel Fin", kind: "Aero", radial: true,
      dry: 0.05, fuel: 0, cost: 100, h: 1.3, tech: "basic",
      desc: "A pair of swept fins. Keeps the rocket pointed along its path in air."
    },
    legs: {
      id: "legs", name: "Landing Legs", short: "Landing Legs", kind: "Aero", radial: true,
      dry: 0.12, fuel: 0, cost: 240, h: 0.9, tech: "survivability", legs: true,
      desc: "Four folding legs for a steady touchdown on airless moons."
    },
    rcs: {
      id: "rcs", name: "RCS Thruster Block", short: "RCS Block", kind: "Control", radial: true,
      dry: 0.08, fuel: 0, cost: 200, h: 0.5, tech: "advanced", rcs: true,
      desc: "Small side thrusters for fine control. Needed to line up a docking."
    },
    reaction: {
      id: "reaction", name: "Reaction Wheel", short: "Reaction Wheel", kind: "Control", stack: true,
      dry: 0.15, fuel: 0, cost: 280, h: 0.6, tech: "electrics",
      desc: "A spinning flywheel that steadies the stack without using fuel."
    },
    battery: {
      id: "battery", name: "Battery Pack", short: "Battery Pack", kind: "Power", stack: true,
      dry: 0.1, fuel: 0, cost: 220, h: 0.6, tech: "electrics", ec: 300,
      desc: "A striped pack of cells. Stores electric charge for long nights."
    },
    solar: {
      id: "solar", name: "Sunwing Solar Panel", short: "Solar Panel", kind: "Power", radial: true,
      dry: 0.08, fuel: 0, cost: 380, h: 0.8, tech: "electrics", gen: 3.0,
      desc: "A pair of blue solar wings. Recharges batteries in sunlight."
    },
    antenna: {
      id: "antenna", name: "Relay Antenna", short: "Relay Antenna", kind: "Utility", stack: true,
      dry: 0.08, fuel: 0, cost: 240, h: 0.7, tech: "electrics", antenna: true,
      desc: "A folding dish. Lets the ship transmit science data home."
    },
    docking: {
      id: "docking", name: "Clamp Docking Port", short: "Docking Port", kind: "Structure", stack: true,
      dry: 0.12, fuel: 0, cost: 340, h: 0.5, tech: "advanced", docking: true,
      desc: "A docking ring with guide petals. Fly slowly up to Starlift Station to dock."
    },
    heatshield: {
      id: "heatshield", name: "Emberheat Shield", short: "Heat Shield", kind: "Thermal", stack: true,
      dry: 0.35, fuel: 0, cost: 300, h: 0.4, tech: "survivability", heatShield: true, ablator: 170,
      desc: "A charred ablative disc. Bolt it under the pod to survive a hot return. The coating burns away as it sheds heat."
    },
    thermo: {
      id: "thermo", name: "Thermometer", short: "Thermometer", kind: "Science", stack: true,
      dry: 0.05, fuel: 0, cost: 260, h: 0.5, tech: "science", science: "thermo",
      desc: "A little probe that logs temperature. Works in air or space."
    },
    baro: {
      id: "baro", name: "Barometer", short: "Barometer", kind: "Science", stack: true,
      dry: 0.05, fuel: 0, cost: 260, h: 0.5, tech: "science", science: "baro",
      desc: "Measures air pressure. Most useful inside an atmosphere."
    },
    goo: {
      id: "goo", name: "Spore Jar", short: "Spore Jar", kind: "Science", stack: true,
      dry: 0.15, fuel: 0, cost: 420, h: 0.8, tech: "science", science: "goo",
      desc: "A glass jar of mysterious drifting spores. They react to new places."
    },
    materials: {
      id: "materials", name: "Materials Bay", short: "Materials Bay", kind: "Science", stack: true,
      dry: 0.4, fuel: 0, cost: 700, h: 1.2, tech: "advanced", science: "materials",
      desc: "A rack of alloy coupons and seeds that records how space treats them."
    },
    telescope: {
      id: "telescope", name: "Star Telescope", short: "Telescope", kind: "Science", stack: true,
      dry: 0.2, fuel: 0, cost: 480, h: 0.9, tech: "science", science: "telescope",
      desc: "A brass refractor for observing stars and worlds from orbit."
    },
    magnet: {
      id: "magnet", name: "Magnetometer", short: "Magnetometer", kind: "Science", stack: true,
      dry: 0.08, fuel: 0, cost: 380, h: 0.5, tech: "advanced", science: "magnet",
      desc: "A long boom that reads the magnetic field of a world."
    },
    rover: {
      id: "rover", name: "Pebble Rover", short: "Pebble Rover", kind: "Rover", stack: true,
      dry: 0.5, fuel: 0, cost: 850, h: 0.8, tech: "exploration", rover: true, science: "rover",
      desc: "A folded four-wheel rover. Deploy it after landing to drive across the surface and log Rover Surveys."
    },
    heatshield2: {
      id: "heatshield2", name: "Aegis Ablator Shield", short: "Aegis Shield", kind: "Thermal", stack: true,
      dry: 0.5, fuel: 0, cost: 520, h: 0.55, tech: "exploration", heatShield: true, ablator: 460,
      desc: "A thick ablative shield for fast returns. It burns away instead of the pod."
    },
    wing: {
      id: "wing", name: "Skimmer Wing", short: "Skimmer Wing", kind: "Aero", radial: true,
      dry: 0.09, fuel: 0, cost: 220, h: 1.1, tech: "aeronautics", wing: true, lift: 1.0,
      desc: "Stubby lifting wings. They give lift when you pitch up against your path in thick air."
    },
    jet: {
      id: "jet", name: "Zephyr Jet Engine", short: "Zephyr Jet", kind: "Engine", stack: true,
      dry: 0.7, fuel: 0, cost: 1300, thrust: 95, isp: 3200, h: 1.7, tech: "aeronautics", airBreathing: true,
      desc: "An air-breathing engine. It only makes thrust inside an atmosphere and flames out above 22 km."
    },
    fairing: {
      id: "fairing", name: "Shell Fairing", short: "Shell Fairing", kind: "Aero", stack: true,
      dry: 0.2, fuel: 0, cost: 240, h: 1.3, tech: "aeronautics", fairing: true,
      desc: "A smooth payload shell. Sits on top of a stack and trims drag in the lower air."
    },
    ladder: {
      id: "ladder", name: "Hull Ladder", short: "Hull Ladder", kind: "Utility", radial: true,
      dry: 0.03, fuel: 0, cost: 80, h: 0.9, tech: "exploration", ladder: true,
      desc: "A clipped-on handrail. With a ladder fitted, a landed cadet can always climb aboard, however far they walked."
    },
    solarLarge: {
      id: "solarLarge", name: "Helios Solar Array", short: "Helios Array", kind: "Power", radial: true,
      dry: 0.14, fuel: 0, cost: 640, h: 1.0, tech: "exploration", gen: 6.5,
      desc: "Twin long solar wings. More charge for long missions."
    },
    batteryLarge: {
      id: "batteryLarge", name: "Capacitor Bank", short: "Capacitor Bank", kind: "Power", stack: true,
      dry: 0.24, fuel: 0, cost: 480, h: 0.8, tech: "exploration", ec: 900,
      desc: "A double-height bank of cells. Stores a lot of charge."
    },
    /* ---- Expansion set: more tanks, engines, boosters, station parts, planes and surface gear ---- */
    wren: {
      id: "wren", name: "Wren T25", short: "Wren T25", kind: "Tank", stack: true,
      dry: 0.05, fuel: 0.22, cost: 45, h: 0.65, tech: "basic",
      desc: "A pocket tank for trim burns, tiny probes and upper stages."
    },
    kite: {
      id: "kite", name: "Kite Engine", short: "Kite Engine", kind: "Engine", stack: true,
      dry: 0.22, fuel: 0, cost: 420, thrust: 42, isp: 300, h: 1.1, tech: "basic",
      desc: "A tiny vacuum-rated engine for small upper stages."
    },
    thistle: {
      id: "thistle", name: "Thistle Kick Motor", short: "Thistle Kick", kind: "Booster", radial: true,
      dry: 0.22, fuel: 1.1, cost: 360, thrust: 88, isp: 232, h: 1.8, tech: "basic",
      desc: "A little strap-on solid motor for a kick at liftoff or a circularisation burn."
    },
    kestrelT: {
      id: "kestrelT", name: "Kestrel T300", short: "Kestrel T300", kind: "Tank", stack: true,
      dry: 0.45, fuel: 3.2, cost: 360, h: 3.4, tech: "rocketry",
      desc: "A tall middle-weight tank with a broad waist. A good core stage on its own."
    },
    skua: {
      id: "skua", name: "Skua Engine", short: "Skua Engine", kind: "Engine", stack: true,
      dry: 0.72, fuel: 0, cost: 1450, thrust: 132, isp: 348, h: 1.7, tech: "rocketry",
      desc: "A dependable mid-stage engine with a silver heat blanket."
    },
    longtank: {
      id: "longtank", name: "Needle T600", short: "Needle T600", kind: "Tank", stack: true,
      dry: 0.9, fuel: 6.5, cost: 640, h: 5.8, tech: "heavy",
      desc: "A long slim tank. Good for tall cores and lifting bodies."
    },
    cormorant: {
      id: "cormorant", name: "Cormorant T1200", short: "Cormorant T1200", kind: "Tank", stack: true,
      dry: 1.8, fuel: 14.0, cost: 1240, h: 5.4, tech: "heavy",
      desc: "A wide heavy-lift tank with a dark orange belly band."
    },
    gannet: {
      id: "gannet", name: "Gannet Heavy Engine", short: "Gannet Engine", kind: "Engine", stack: true,
      dry: 1.7, fuel: 0, cost: 2300, thrust: 290, isp: 322, h: 2.0, tech: "heavy",
      desc: "A big bell engine for heavy cores. Loud, thirsty and very strong."
    },
    colossus: {
      id: "colossus", name: "Colossus Engine", short: "Colossus Engine", kind: "Engine", stack: true,
      dry: 3.6, fuel: 0, cost: 5000, thrust: 700, isp: 336, h: 2.8, tech: "heavy",
      desc: "Five bells on one mount. The engine that lifts a Titan stack."
    },
    cedar: {
      id: "cedar", name: "Cedar SRB", short: "Cedar SRB", kind: "Booster", radial: true,
      dry: 1.3, fuel: 7.6, cost: 1850, thrust: 410, isp: 218, h: 5.0, tech: "heavy",
      desc: "A tall red-striped solid booster for heavy first stages."
    },
    redwood: {
      id: "redwood", name: "Redwood Heavy SRB", short: "Redwood SRB", kind: "Booster", radial: true,
      dry: 2.3, fuel: 13.5, cost: 3000, thrust: 650, isp: 220, h: 6.2, tech: "heavy",
      desc: "The biggest solid booster on the shelf. Pair it with a Colossus core."
    },
    clampHeavy: {
      id: "clampHeavy", name: "Heavy Ring Decoupler", short: "Heavy Ring", kind: "Stage", stack: true,
      dry: 0.32, fuel: 0, cost: 420, h: 0.85, tech: "heavy", decoupler: true,
      desc: "A wide decoupler ring with four separation pistons. Splits a heavy stack."
    },
    adapter2: {
      id: "adapter2", name: "Wide Adapter", short: "Wide Adapter", kind: "Structure", stack: true,
      dry: 0.28, fuel: 0, cost: 160, h: 1.1, tech: "heavy",
      desc: "A broad shoulder that steps from a heavy tank down to a smaller engine or cab."
    },
    noseHeavy: {
      id: "noseHeavy", name: "Heavy Nose Cone", short: "Heavy Nose", kind: "Aero", stack: true,
      dry: 0.24, fuel: 0, cost: 240, h: 1.4, tech: "heavy",
      desc: "A wide pointed nose cone for heavy stacks and big boosters."
    },
    fairingBig: {
      id: "fairingBig", name: "Wide Payload Fairing", short: "Wide Fairing", kind: "Aero", stack: true,
      dry: 0.42, fuel: 0, cost: 460, h: 2.0, tech: "heavy", fairing: true,
      desc: "A broad clamshell fairing that trims drag around a bulky payload."
    },
    titan: {
      id: "titan", name: "Titan T3200", short: "Titan T3200", kind: "Tank", stack: true,
      dry: 4.0, fuel: 35.0, cost: 2500, h: 7.2, tech: "deepspace",
      desc: "A towering silver core tank for deep-space stacks and multi-stage lifters."
    },
    torch: {
      id: "torch", name: "Torch Aerospike", short: "Torch Spike", kind: "Engine", stack: true,
      dry: 1.0, fuel: 0, cost: 2100, thrust: 165, isp: 356, h: 1.5, tech: "propulsion",
      desc: "A plug nozzle that keeps its efficiency from the pad all the way to vacuum."
    },
    atom: {
      id: "atom", name: "Nimbus Nuclear Engine", short: "Nimbus Nuclear", kind: "Engine", stack: true,
      dry: 3.1, fuel: 0, cost: 4800, thrust: 235, isp: 720, h: 2.6, tech: "propulsion",
      desc: "A closed-cycle thermal rocket. Heavy, but no chemical engine comes close in vacuum."
    },
    ion: {
      id: "ion", name: "Glow Ion Drive", short: "Glow Ion", kind: "Engine", stack: true,
      dry: 0.32, fuel: 0, cost: 2700, thrust: 11, isp: 2600, h: 1.0, tech: "propulsion",
      desc: "A tiny blue thruster that sips fuel. It takes patience and a lot of time warp."
    },
    puff: {
      id: "puff", name: "Puff OMS Engine", short: "Puff OMS", kind: "Engine", stack: true,
      dry: 0.14, fuel: 0, cost: 580, thrust: 28, isp: 302, h: 0.9, tech: "orbital",
      desc: "A small orbital manoeuvring engine for docking and trim burns."
    },
    squirt: {
      id: "squirt", name: "Squirt Service Tank", short: "Squirt Tank", kind: "Tank", stack: true,
      dry: 0.07, fuel: 0.32, cost: 140, h: 0.7, tech: "orbital",
      desc: "A slim service module tank sized for small orbital engines."
    },
    reaction2: {
      id: "reaction2", name: "Gimbal Ring", short: "Gimbal Ring", kind: "Control", stack: true,
      dry: 0.32, fuel: 0, cost: 520, h: 0.8, tech: "orbital",
      desc: "A heavy-duty flywheel and gimbal collar for big stacks that need steady hands."
    },
    rcsBig: {
      id: "rcsBig", name: "Quad RCS Block", short: "Quad RCS", kind: "Control", radial: true,
      dry: 0.16, fuel: 0, cost: 380, h: 0.7, tech: "orbital", rcs: true,
      desc: "Four thruster quads in one block. Plenty of control for a station module."
    },
    truss: {
      id: "truss", name: "Open Truss", short: "Open Truss", kind: "Structure", stack: true,
      dry: 0.18, fuel: 0, cost: 180, h: 1.6, tech: "orbital",
      desc: "A light lattice girder. Looks like a space station and weighs almost nothing."
    },
    airlock: {
      id: "airlock", name: "Airlock Node", short: "Airlock Node", kind: "Structure", stack: true,
      dry: 0.9, fuel: 0, cost: 1200, h: 1.9, tech: "orbital", ec: 80,
      desc: "A short cylindrical node with hatches on every side. A tidy hub for a station."
    },
    hub: {
      id: "hub", name: "Station Hub", short: "Station Hub", kind: "Structure", stack: true,
      dry: 1.5, fuel: 0, cost: 1600, h: 2.2, tech: "orbital", docking: true, ec: 220,
      desc: "A six-port station core with a docking collar. Dock here to build a station."
    },
    hab: {
      id: "hab", name: "Longhab Module", short: "Longhab", kind: "Command", stack: true,
      dry: 2.7, fuel: 0, cost: 2700, h: 3.6, ec: 260, crew: 2, tech: "orbital",
      desc: "A long habitation module with two bunks, a galley and a wide porthole. Two crew seats."
    },
    cupola: {
      id: "cupola", name: "Lookout Cupola", short: "Cupola", kind: "Command", stack: true,
      dry: 1.1, fuel: 0, cost: 1500, h: 1.8, ec: 120, crew: 1, tech: "orbital",
      desc: "A seven-window observation dome. One crew seat and the best view in orbit."
    },
    /* ---- aeronautics ---- */
    delta: {
      id: "delta", name: "Delta Wing", short: "Delta Wing", kind: "Aero", radial: true,
      dry: 0.13, fuel: 0, cost: 300, h: 1.6, tech: "aeronautics", wing: true, lift: 1.6,
      desc: "A broad delta wing. Lots of lift for spaceplanes that fly through thick air."
    },
    canard: {
      id: "canard", name: "Canard Fin", short: "Canard", kind: "Aero", radial: true,
      dry: 0.04, fuel: 0, cost: 90, h: 0.8, tech: "aeronautics",
      desc: "A small forward fin for trimming a plane in the upper air."
    },
    tail: {
      id: "tail", name: "Tall Tail Fin", short: "Tail Fin", kind: "Aero", radial: true,
      dry: 0.08, fuel: 0, cost: 160, h: 1.8, tech: "aeronautics",
      desc: "A tall swept tail fin with a painted tip. Keeps a plane pointed where it is going."
    },
    /* ---- surface operations ---- */
    heatshield3: {
      id: "heatshield3", name: "Bulwark Ablator", short: "Bulwark Shield", kind: "Thermal", stack: true,
      dry: 0.9, fuel: 0, cost: 880, h: 0.7, tech: "surface", heatShield: true, ablator: 900,
      desc: "A huge layered heat shield for heavy capsules returning from deep space."
    },
    legsHeavy: {
      id: "legsHeavy", name: "Heavy Strut Legs", short: "Heavy Legs", kind: "Aero", radial: true,
      dry: 0.28, fuel: 0, cost: 460, h: 1.3, tech: "surface", legs: true,
      desc: "Wide-tread landing legs with long struts. They hold up a heavy lander."
    },
    ridge: {
      id: "ridge", name: "Ridge Rover", short: "Ridge Rover", kind: "Rover", stack: true,
      dry: 0.8, fuel: 0, cost: 1350, h: 1.0, tech: "surface", rover: true, science: "rover",
      desc: "A long six-wheel rover with a sensor mast. Deploy it on a surface and log Rover Surveys."
    },
    seismo: {
      id: "seismo", name: "Seismometer", short: "Seismometer", kind: "Science", stack: true,
      dry: 0.12, fuel: 0, cost: 520, h: 0.6, tech: "surface", science: "seismo",
      desc: "Listens for tremors in the ground. Must be set down on a surface."
    },
    drill: {
      id: "drill", name: "Core Drill", short: "Core Drill", kind: "Science", stack: true,
      dry: 0.5, fuel: 0, cost: 900, h: 1.2, tech: "surface", science: "drill",
      desc: "A rotary drill that pulls a core sample from the ground under a lander."
    },
    spectro: {
      id: "spectro", name: "Spectrometer", short: "Spectrometer", kind: "Science", stack: true,
      dry: 0.09, fuel: 0, cost: 420, h: 0.6, tech: "science", science: "spectro",
      desc: "Splits incoming light into a rainbow and reads what the air and rocks are made of."
    },
    /* ---- deep space ---- */
    reactor: {
      id: "reactor", name: "Fission Cell", short: "Fission Cell", kind: "Power", stack: true,
      dry: 0.9, fuel: 0, cost: 2200, h: 0.95, tech: "deepspace", ec: 2400, gen: 1.6,
      desc: "A sealed radioisotope cell. Stores a huge charge and tops it up on long nights."
    },
    solarHuge: {
      id: "solarHuge", name: "Starwing Array", short: "Starwing Array", kind: "Power", radial: true,
      dry: 0.26, fuel: 0, cost: 1100, h: 1.4, tech: "deepspace", gen: 12.0,
      desc: "Four long solar wings on a rotating mast. Recharges big batteries in a hurry."
    },
    antennaBig: {
      id: "antennaBig", name: "Deep Space Dish", short: "Deep Dish", kind: "Utility", stack: true,
      dry: 0.35, fuel: 0, cost: 900, h: 1.2, tech: "deepspace", antenna: true,
      desc: "A huge mesh dish. Transmits science from the far side of the system."
    }
  };

  var PART_ORDER = [
    "pod", "lander", "cabin", "probe", "cupola", "hab",
    "finch", "wren", "dove", "sparrow", "kestrelT", "albatross", "pelican", "longtank", "cormorant", "aurora", "titan", "squirt",
    "taper", "adapter2", "nose", "noseHeavy", "truss", "airlock", "hub",
    "pip", "kite", "tern", "skua", "skipper", "heron", "puff", "gale", "gannet", "osprey", "colossus", "torch", "atom", "ion", "jet",
    "alder", "thistle", "birch", "cedar", "redwood",
    "chute", "clamp", "clampHeavy", "separator", "fin", "canard", "tail", "delta", "wing", "legs", "legsHeavy", "rcs", "rcsBig", "reaction", "reaction2",
    "battery", "batteryLarge", "reactor", "solar", "solarLarge", "solarHuge", "antenna", "antennaBig", "docking",
    "heatshield", "heatshield2", "heatshield3", "thermo", "baro", "goo", "materials", "spectro", "telescope", "magnet", "seismo", "drill",
    "rover", "ridge", "fairing", "fairingBig", "ladder"
  ];

  /* ============================================================ TECH TREE */
  var TECHS = [
    { id: "basic", name: "Start", cost: 0, row: 0, col: 0, icon: "▲", desc: "The first shed, the first pod and a small engine. Also the Wren pocket tank, Kite engine and Thistle kick motor.", parts: ["pod", "finch", "dove", "sparrow", "pip", "alder", "chute", "clamp", "fin", "taper", "wren", "kite", "thistle"] },
    { id: "survivability", name: "Survivability", cost: 20, row: 0, col: 1, icon: "🛡", desc: "Bring the crew home: nose cones, legs and a heat shield.", parts: ["nose", "legs", "heatshield"] },
    { id: "rocketry", name: "Rocketry", cost: 35, row: 0, col: 2, icon: "🔥", desc: "Bigger tanks, stronger engines and solid boosters, plus the Kestrel T300 tank and Skua engine.", parts: ["albatross", "pelican", "tern", "skipper", "birch", "separator", "kestrelT", "skua"] },
    { id: "electrics", name: "Electrics", cost: 35, row: 1, col: 1, icon: "⚡", desc: "Probe cores, batteries, solar wings, reaction wheels and a dish.", parts: ["probe", "battery", "solar", "reaction", "antenna"] },
    { id: "science", name: "Field Science", cost: 50, row: 1, col: 2, icon: "🔬", desc: "Instruments that turn new places into science points, including the Spectrometer.", parts: ["thermo", "baro", "goo", "telescope", "spectro"] },
    { id: "advanced", name: "Advanced Systems", cost: 80, row: 2, col: 2, icon: "🛰", desc: "Vacuum engines, landers, docking ports and heavy instruments.", parts: ["heron", "lander", "cabin", "gale", "materials", "magnet", "rcs", "docking"] },
    { id: "interplanetary", name: "Interplanetary", cost: 120, row: 2, col: 3, icon: "🌍", desc: "The heavy Aurora tank and Osprey engine for trips across the system.", parts: ["aurora", "osprey"] },
    { id: "aeronautics", name: "Aeronautics", cost: 60, row: 0, col: 3, icon: "✈", desc: "Wings, a payload fairing and the Zephyr jet engine for flying inside an atmosphere, plus Delta wings, Canard fins and a Tall Tail Fin.", parts: ["fairing", "wing", "jet", "delta", "canard", "tail"] },
    { id: "exploration", name: "Exploration", cost: 90, row: 1, col: 3, icon: "🛞", desc: "A rover, a heavy ablative shield, ladders and big power packs for surface work.", parts: ["rover", "heatshield2", "ladder", "solarLarge", "batteryLarge"] },
    { id: "heavy", name: "Heavy Lift", cost: 130, row: 3, col: 3, icon: "🏗", desc: "Wide tanks, giant engines, big solid boosters and heavy decouplers for lifting mass off Verdant.", parts: ["longtank", "cormorant", "gannet", "colossus", "cedar", "redwood", "clampHeavy", "adapter2", "noseHeavy", "fairingBig"] },
    { id: "propulsion", name: "Advanced Propulsion", cost: 150, row: 3, col: 2, icon: "⚛", desc: "Aerospike, nuclear thermal and ion engines for efficient travel between worlds.", parts: ["torch", "atom", "ion"] },
    { id: "orbital", name: "Orbital Construction", cost: 110, row: 4, col: 2, icon: "🛰", desc: "Station hubs, hab modules, a cupola, an airlock, trusses and small OMS engines for building in orbit.", parts: ["puff", "squirt", "reaction2", "rcsBig", "truss", "airlock", "hub", "hab", "cupola"] },
    { id: "surface", name: "Surface Operations", cost: 120, row: 4, col: 3, icon: "⛏", desc: "A heavy ablator, strut legs, the Ridge Rover, a seismometer and a core drill for long stays on the ground.", parts: ["heatshield3", "legsHeavy", "ridge", "seismo", "drill"] },
    { id: "deepspace", name: "Deep Space", cost: 170, row: 5, col: 3, icon: "🌌", desc: "The Titan tank, a fission cell, huge solar wings and a deep space dish for the outer worlds.", parts: ["titan", "reactor", "solarHuge", "antennaBig"] }
  ];
  var BASE_TECH = ["basic"];
  function techParts(techId) {
    for (var i = 0; i < TECHS.length; i++) if (TECHS[i].id === techId) return TECHS[i].parts || [];
    return [];
  }
  function partsForTechs(techIds) {
    var out = [];
    for (var i = 0; i < techIds.length; i++) {
      var ps = techParts(techIds[i]);
      for (var k = 0; k < ps.length; k++) if (out.indexOf(ps[k]) === -1) out.push(ps[k]);
    }
    return out;
  }
  var BASE_UNLOCKED = partsForTechs(BASE_TECH);

  /* ============================================================ BODIES */
  var G0 = 9.80665;
  var BODIES = [
    {
      id: "verdant", name: "Verdant", radius: 600000, g: G0, parent: "solace", orbit: 86000000, angle0: 0, soi: Infinity,
      atmo: 70000, rho0: 1.225, scaleH: 8500, landable: true, landMax: 10, sciMult: 1.0,
      col: "#3f9ed0", col2: "#6ee7a8", glow: "rgba(95,200,255,.35)",
      desc: "The blue-green home world. Thick air, oceans and the Starlift launch complex. It circles Solace on the inner lane of the system.",
      biomes: ["Coral Shores", "Green Plains", "Cloud Highlands", "Southern Ocean", "Polar Ice"]
    },
    {
      id: "cinder", name: "Cinder", radius: 90000, g: 1.6, parent: "verdant", orbit: 2100000, angle0: 0.62, soi: 180000,
      atmo: 0, rho0: 0, scaleH: 1, landable: true, landMax: 8, sciMult: 2.0,
      col: "#c9c3e0", col2: "#8f88ad", glow: "rgba(200,195,230,.25)",
      desc: "A pale grey moon of Verdant with dusty crater flats and no air. The first step off the home world.",
      biomes: ["Crater Flats", "Dust Highlands", "Polar Rim"]
    },
    {
      id: "moss", name: "Moss", radius: 120000, g: 1.15, parent: "verdant", orbit: 3900000, angle0: 2.3, soi: 220000,
      atmo: 0, rho0: 0, scaleH: 1, landable: true, landMax: 7, sciMult: 2.3,
      col: "#a9dca6", col2: "#6fb98b", glow: "rgba(150,230,170,.25)",
      desc: "The outer moon of Verdant, with glassy dew seas and very low gravity.",
      biomes: ["Mint Plains", "Dew Highlands", "Glass Sea"]
    },
    {
      id: "ember", name: "Ember", radius: 220000, g: 3.2, parent: "solace", orbit: 80910000, angle0: -0.0962, soi: 900000,
      atmo: 25000, rho0: 0.06, scaleH: 5000, landable: true, landMax: 9, sciMult: 3.0,
      col: "#e07a4f", col2: "#a84a2e", glow: "rgba(255,150,100,.3)",
      desc: "A red desert planet that shares Verdant's lane around Solace. It starts 9.5 Mm away, with a thin dusty sky, long canyons and its own small rusty moon, Scoria.",
      biomes: ["Rust Dunes", "Canyonlands", "Pale Cap"]
    },
    {
      id: "scoria", name: "Scoria", radius: 42000, g: 1.5, parent: "ember", orbit: 600000, angle0: 1.1, soi: 120000,
      atmo: 0, rho0: 0, scaleH: 1, landable: true, landMax: 8, sciMult: 2.6,
      col: "#b9a4a0", col2: "#6f5a58", glow: "rgba(220,180,160,.25)",
      desc: "A small rusty moon of Ember with ash flats and iron basins. A stepping stone before the red planet itself.",
      biomes: ["Ash Flats", "Cinder Ridge", "Iron Basin"]
    },
    {
      id: "halcyon", name: "Halcyon", radius: 700000, g: 18.0, parent: "solace", orbit: 99030000, angle0: 0.2568, soi: 3200000,
      atmo: 0, rho0: 0, scaleH: 1, landable: false, landMax: 0, sciMult: 3.5,
      col: "#e9c98a", col2: "#b07a48", glow: "rgba(255,220,150,.25)", ring: true,
      desc: "A striped golden giant with a thin ring, on an outer lane around Solace. No surface to land on, but icy Tessaly circles inside its rings.",
      biomes: ["Cloud Tops", "Ring Shadow", "Storm Belt"]
    },
    {
      id: "tessaly", name: "Tessaly", radius: 56000, g: 1.0, parent: "halcyon", orbit: 2400000, angle0: 2.6, soi: 140000,
      atmo: 0, rho0: 0, scaleH: 1, landable: true, landMax: 7, sciMult: 2.8,
      col: "#cfd9ea", col2: "#8a9bb8", glow: "rgba(200,220,255,.25)",
      desc: "An icy moon tucked inside Halcyon's rings. Very low gravity and bright frost plains.",
      biomes: ["Frost Plains", "Blue Crevasse", "Ring Dust"]
    },
    {
      id: "kiln", name: "Kiln", radius: 180000, g: 2.6, parent: "solace", orbit: 62000000, angle0: 1.15, soi: 620000,
      atmo: 0, rho0: 0, scaleH: 1, landable: true, landMax: 8, sciMult: 2.8,
      col: "#d6643a", col2: "#7a2e22", glow: "rgba(255,140,90,.3)",
      desc: "A scorched inner planet that hugs Solace. Black glass plains, glowing lava tubes and no air. A hard place to land, a rich place to study.",
      biomes: ["Scorch Plains", "Lava Tubes", "Obsidian Sea", "Sunward Rim"]
    },
    {
      id: "willow", name: "Willow", radius: 26000, g: 0.55, parent: "verdant", orbit: 1220000, angle0: 4.1, soi: 70000,
      atmo: 0, rho0: 0, scaleH: 1, landable: true, landMax: 6, sciMult: 1.7,
      col: "#cfd6de", col2: "#8e9aae", glow: "rgba(210,225,245,.25)",
      desc: "A small pale moon inside Cinder's orbit. Very low gravity, glassy craters and bright ice caps.",
      biomes: ["Pale Rilles", "Glass Craters", "Ice Cap"]
    },
    {
      id: "mire", name: "Mire", radius: 50000, g: 0.95, parent: "ember", orbit: 1100000, angle0: 3.4, soi: 130000,
      atmo: 16000, rho0: 0.08, scaleH: 4200, landable: true, landMax: 7, sciMult: 2.4,
      col: "#8fbf7f", col2: "#4f7a5a", glow: "rgba(170,230,170,.25)",
      desc: "A damp green moon of Ember with a thin misty sky, reed flats and tall salt spires. The mist slows a landing.",
      biomes: ["Reed Flats", "Mist Basins", "Salt Spires"]
    },
    {
      id: "aurelia", name: "Aurelia", radius: 78000, g: 1.3, parent: "halcyon", orbit: 1650000, angle0: 0.4, soi: 200000,
      atmo: 22000, rho0: 0.14, scaleH: 5200, landable: true, landMax: 8, sciMult: 2.7,
      col: "#e8b06a", col2: "#a3683a", glow: "rgba(255,200,130,.3)",
      desc: "A warm amber moon deep inside Halcyon's sphere. Thick golden haze, storm terraces and glassy coasts.",
      biomes: ["Amber Dunes", "Storm Terrace", "Glass Coast"]
    },
    {
      id: "nemeris", name: "Nemeris", radius: 520000, g: 11.5, parent: "solace", orbit: 148000000, angle0: -0.55, soi: 2600000,
      atmo: 0, rho0: 0, scaleH: 1, landable: false, landMax: 0, sciMult: 4.0,
      col: "#6fb6d6", col2: "#2c5d86", glow: "rgba(130,200,240,.3)", ring: true,
      desc: "A blue ice giant on the outer lane around Solace. No surface to land on, but its moon Sable circles inside the rings.",
      biomes: ["Cloud Tops", "Methane Storm", "Blue Terminator"]
    },
    {
      id: "sable", name: "Sable", radius: 48000, g: 0.75, parent: "nemeris", orbit: 1900000, angle0: 2.2, soi: 120000,
      atmo: 0, rho0: 0, scaleH: 1, landable: true, landMax: 7, sciMult: 3.2,
      col: "#a9b8d6", col2: "#5e6f96", glow: "rgba(190,205,240,.25)",
      desc: "The dark moon of Nemeris. Frozen night plains, dry fjords and a bright polar rift that catches the distant sun.",
      biomes: ["Night Plains", "Dry Fjords", "Polar Rift"]
    },
    {
      id: "solace", name: "Solace", star: true, radius: 16000000, g: 0, mu: 0, orbit: 0, angle0: 0, soi: 0,
      atmo: 0, rho0: 0, scaleH: 1, landable: false, landMax: 0, sciMult: 0,
      col: "#ffd27a", col2: "#fff2c8", glow: "rgba(255,210,120,.35)",
      desc: "The yellow star at the centre of the system. Verdant, Ember and Halcyon each circle it on their own lane.",
      biomes: ["Corona"]
    }
  ];
  var BODY = {};
  BODIES.forEach(function (b) { b.mu = b.star ? 0 : b.g * b.radius * b.radius; BODY[b.id] = b; });
  /* Solace's pull is scaled to the toy system: a circular lane at Verdant's distance runs at 2.6 km/s,
     so the star bends interplanetary flights, holds real orbits and makes transfer timing matter. */
  var STAR_V_CIRC = 2600;
  var STAR_MU = STAR_V_CIRC * STAR_V_CIRC * BODY.verdant.orbit;
  BODY.solace.mu = STAR_MU;
  var YEAR_VERDANT = 2 * Math.PI * Math.sqrt(Math.pow(BODY.verdant.orbit, 3) / STAR_MU);
  /* Every lane is a real 3D orbit: a small inclination tilts it out of the ecliptic (XY) plane. */
  var INCL = { cinder: 0.085, moss: -0.07, willow: 0.12, ember: 0.032, scoria: 0.15, halcyon: 0.022, tessaly: 0.11, aurelia: 0.09, kiln: 0.05, nemeris: 0.038, sable: 0.13, mire: 0.14 };
  BODIES.forEach(function (b) {
    if (!b.orbit) { b.omega = 0; b.inc = 0; return; }
    var par = b.parent ? BODY[b.parent] : BODY.verdant;
    b.omega = Math.sqrt(par.mu / (b.orbit * b.orbit * b.orbit));
    if (b.inc == null) b.inc = INCL[b.id] || 0;
  });
  /* Verdant's own gravity well ends at its sphere of influence; outside it the star rules. */
  BODY.verdant.soi = 11000000;
  BODY.solace.soi = Infinity;
  function C_MU() { return BODIES[0].mu; }
  var VERDANT = BODY.verdant, CINDER = BODY.cinder;
  function bodyById(id) { return BODY[id] || null; }
  /* Hierarchical 3D orbits: planets circle Solace, moons circle their planet. A body's orbit is a
     circle in the XY ecliptic plane tilted by b.inc (so z = 0 for a flat lane).
     systemPos / systemVel are in the star frame; bodyPos / bodyVel are relative to Verdant
     (the flight physics frame, where Verdant sits at 0,0,0). */
  var ZERO = { x: 0, y: 0, z: 0 };
  function starPosOf(b, t) {
    if (!b.parent) return { x: 0, y: 0, z: 0 };
    var p = starPosOf(BODY[b.parent], t), a = b.angle0 + b.omega * (t || 0);
    var ci = Math.cos(b.inc || 0), si = Math.sin(b.inc || 0);
    return { x: p.x + Math.cos(a) * b.orbit, y: p.y + Math.sin(a) * b.orbit * ci, z: (p.z || 0) + Math.sin(a) * b.orbit * si };
  }
  function starVelOf(b, t) {
    if (!b.parent) return { x: 0, y: 0, z: 0 };
    var pv = starVelOf(BODY[b.parent], t), a = b.angle0 + b.omega * (t || 0), v = b.orbit * b.omega;
    var ci = Math.cos(b.inc || 0), si = Math.sin(b.inc || 0);
    return { x: pv.x - Math.sin(a) * v, y: pv.y + Math.cos(a) * v * ci, z: (pv.z || 0) + Math.cos(a) * v * si };
  }
  /* Epoch rotation: turns the whole system about the star so the sun stands ~35° above the pad horizon at t = 0. */
  var EPOCH = 3.752, EPOCH_C = Math.cos(EPOCH), EPOCH_S = Math.sin(EPOCH);
  function systemPos(id, t) { var b = typeof id === "string" ? BODY[id] : id; if (!b) return ZERO; var p = starPosOf(b, t || 0); return { x: p.x * EPOCH_C - p.y * EPOCH_S, y: p.x * EPOCH_S + p.y * EPOCH_C, z: p.z || 0 }; }
  function systemVel(id, t) { var b = typeof id === "string" ? BODY[id] : id; if (!b) return ZERO; var p = starVelOf(b, t || 0); return { x: p.x * EPOCH_C - p.y * EPOCH_S, y: p.x * EPOCH_S + p.y * EPOCH_C, z: p.z || 0 }; }
  function bodyPos(id, t) {
    var b = typeof id === "string" ? BODY[id] : id; if (!b || b.id === "verdant") return { x: 0, y: 0, z: 0 };
    var p = starPosOf(b, t || 0), vp = starPosOf(BODY.verdant, t || 0);
    return { x: p.x - vp.x, y: p.y - vp.y, z: (p.z || 0) - (vp.z || 0) };
  }
  function bodyVel(id, t) {
    var b = typeof id === "string" ? BODY[id] : id; if (!b || b.id === "verdant") return { x: 0, y: 0, z: 0 };
    var p = starVelOf(b, t || 0), vv = starVelOf(BODY.verdant, t || 0);
    return { x: p.x - vv.x, y: p.y - vv.y, z: (p.z || 0) - (vv.z || 0) };
  }

  /* ============================================================ EXPERIMENTS */
  var EXPERIMENTS = [
    { id: "crew", name: "Crew Report", icon: "🎙", base: 12, part: null, crew: true, desc: "Ask the cadets what they see out of the porthole." },
    { id: "spectro", name: "Spectrometry", icon: "🌈", base: 15, part: "spectro", desc: "Split the local light into a spectrum and read what the air and rocks contain." },
    { id: "seismo", name: "Seismic Reading", icon: "〰", base: 24, part: "seismo", ground: true, desc: "Listen for tremors in the ground. Needs the ship landed on a surface." },
    { id: "drill", name: "Core Sample", icon: "⛏", base: 30, part: "drill", ground: true, desc: "Drill out a core and log the layers under the landing site." },
    { id: "eva", name: "EVA Report", icon: "🧑‍🚀", base: 16, part: null, eva: true, desc: "Record a report while floating outside the ship." },
    { id: "sample", name: "Surface Sample", icon: "🪨", base: 25, part: null, eva: true, ground: true, desc: "Pick up a rock or a handful of ice while on the surface." },
    { id: "thermo", name: "Temperature", icon: "🌡", base: 14, part: "thermo", desc: "Log the local temperature." },
    { id: "baro", name: "Pressure", icon: "🎈", base: 14, part: "baro", desc: "Measure the local air pressure." },
    { id: "goo", name: "Spore Jar", icon: "🫙", base: 22, part: "goo", desc: "Watch how the spores react to this place." },
    { id: "materials", name: "Materials Bay", icon: "🧪", base: 26, part: "materials", desc: "Check the alloy coupons and seeds." },
    { id: "telescope", name: "Telescope", icon: "🔭", base: 18, part: "telescope", desc: "Observe the stars from up here." },
    { id: "magnet", name: "Magnetometer", icon: "🧲", base: 20, part: "magnet", desc: "Read the magnetic field of the world below." },
    { id: "rover", name: "Rover Survey", icon: "🛞", base: 20, part: "rover", rover: true, desc: "Drive the Pebble Rover over a new patch of ground and log what it rolls across." }
  ];
  var EXP = {};
  EXPERIMENTS.forEach(function (e) { EXP[e.id] = e; });

  function situationFor(body, alt, landed) {
    if (landed) return "landed";
    if (body.atmo > 0 && alt < body.atmo) return alt < body.atmo * 0.45 ? "lowAtmo" : "highAtmo";
    if (body.orbit <= 0) return alt < 300000 ? "lowSpace" : "highSpace";
    if (body.orbit > 0 && alt < body.radius * 2.2) return "lowSpace";
    return "highSpace";
  }
  var SITUATION_LABEL = { landed: "Landed", lowAtmo: "Low atmosphere", highAtmo: "High atmosphere", lowSpace: "Low space", highSpace: "Deep space" };
  var SITUATION_MULT = { landed: 1.0, lowAtmo: 0.8, highAtmo: 0.6, lowSpace: 0.75, highSpace: 0.5 };
  function biomeFor(body, x, y, alt, z) {
    if (!body) return "Unknown";
    var bs = body.biomes || ["Surface"];
    if (alt > (body.atmo || 30000)) return "Orbit";
    if (body.id === "verdant") {
      var r = Math.sqrt(x * x + y * y + (z || 0) * (z || 0)) || 1, ang = Math.atan2(x, y); // 0 at pad (north)
      if (alt > 150000) return "Orbit";
      var idx2 = Math.floor(((ang + Math.PI) / (2 * Math.PI)) * 4) % 4;
      if (body.orbit <= 0 && alt > 30000) return bs[Math.min(bs.length - 1, 1 + (idx2 % 2))];
      return bs[idx2];
    }
    /* x, y, z are relative to the body centre, so the side of the world picks the biome */
    var ang = Math.atan2(x || 0, y || 0); /* 0 at the north pole, grows clockwise */
    var bi = Math.floor(((ang + Math.PI) / (2 * Math.PI)) * bs.length) % bs.length;
    if (bi < 0) bi += bs.length;
    return bs[bi];
  }
  function scienceValue(expId, bodyId, situation, timesDone) {
    var e = EXP[expId], b = BODY[bodyId] || VERDANT;
    if (!e) return 0;
    var base = e.base * (b.sciMult || 1) * (SITUATION_MULT[situation] || 0.6);
    if (expId === "baro" && situation !== "landed" && situation !== "lowAtmo" && situation !== "highAtmo") base *= 0.25;
    if (expId === "sample" && situation !== "landed") return 0;
    if (expId === "eva" && situation === "landed") base *= 0.7;
    if (timesDone === 0) return Math.max(1, Math.round(base));
    if (timesDone === 1) return Math.max(1, Math.round(base * 0.25));
    return Math.max(1, Math.round(base * 0.1));
  }

  /* ============================================================ STORY CONTRACTS */
  var STORY = [
    {
      id: "first_flight", name: "First Flight", reward: 2500, sci: 10, rep: 5, type: "alt", alt: 5000, crewed: true, recover: true,
      goal: "Reach 5,000 m in a crewed pod, then land safely on Verdant.",
      detail: "A gentle hop above the clouds. Light the engine, climb past 5 km, cut the throttle and let the Canopy Chute lower you home. Press R on the ground to recover the crew.",
      news: "VERDANT HERALD · Starlift cadets aim for the cloud deck"
    },
    {
      id: "reach_space", name: "Reach Space", reward: 3500, sci: 10, rep: 5, type: "space", alt: 70000,
      goal: "Carry a rocket above the 70 km space line.",
      detail: "The sky turns black at 70,000 m. Build a taller stack with the Sparrow tanks or research Rocketry for the Albatross and Skipper.",
      news: "VERDANT HERALD · A rocket above the blue: space line crossed"
    },
    {
      id: "orbit_verdant", name: "Orbit Verdant", reward: 5000, sci: 15, rep: 8, type: "orbit", body: "verdant", pe: 70000, hold: 4,
      goal: "Hold a stable orbit with apoapsis and periapsis above 70 km.",
      detail: "Climb out of the air, pitch over and burn sideways. When both apoapsis and periapsis rise above 70 km, coast for a moment to prove the orbit. The Starlift Station is now on the map.",
      news: "VERDANT HERALD · Starlift Station opens in low orbit"
    },
    {
      id: "eva_orbit", name: "First Spacewalk", reward: 3500, sci: 12, rep: 8, type: "eva", where: "space",
      goal: "Send a cadet outside the ship in space and bring them back aboard.",
      detail: "In flight press V or EVA to step outside with the jetpack. Drift with WASD and press V again near the ship to climb back in. The EVA Report is worth science.",
      news: "VERDANT HERALD · A cadet floats free above Verdant"
    },
    {
      id: "cinder_flyby", name: "Cinder Flyby", reward: 5500, sci: 15, rep: 8, type: "flyby", body: "cinder",
      goal: "Enter the gravity sphere of Cinder, the pale moon.",
      detail: "Cinder circles Verdant at 2.1 Mm. Raise your apoapsis until the path crosses Cinder's orbit, then coast and warp time until Cinder pulls you into its sphere of influence.",
      news: "VERDANT HERALD · Starlift reaches the pale moon's doorstep"
    },
    {
      id: "dock_station", name: "Docking Trial", reward: 6000, sci: 15, rep: 10, type: "dock",
      goal: "Dock your ship with Starlift Station in orbit.",
      detail: "Fit a Docking Port (Advanced Systems) and RCS thrusters, launch to orbit and match planes with the station marker. Arrive within 65 m at under 6.5 m/s to dock. The station orbits at 150 km.",
      news: "VERDANT HERALD · Two ships meet in orbit"
    },
    {
      id: "cinder_landing", name: "Cinder Landing", reward: 9000, sci: 25, rep: 14, type: "land", body: "cinder", crewed: true, flag: true,
      goal: "Soft-land a crewed pod on Cinder and plant the flag.",
      detail: "Arrive at Cinder, slow below 8 m/s and touch down with legs and a lander can if you have them. Use Landing Assist for a gentle powered descent. Plant the flag, then press R to recover the reports.",
      news: "VERDANT HERALD · BOOTS ON CINDER: the flag is planted"
    },
    {
      id: "moss_landing", name: "Moss Landing", reward: 9500, sci: 25, rep: 14, type: "land", body: "moss", crewed: true, flag: true,
      goal: "Soft-land a crewed pod on the green moon Moss.",
      detail: "Moss is farther out, at 3.9 Mm, and its gravity is very weak. Plan a slower, longer transfer and touch down under 7 m/s. Every new biome on Moss pays double science.",
      news: "VERDANT HERALD · A second flag: Starlift lands on green Moss"
    },
    {
      id: "ember_flyby", name: "Ember Flyby", reward: 9000, sci: 25, rep: 14, type: "flyby", body: "ember",
      goal: "Reach the red desert planet Ember, 9.5 Mm from Verdant at the start of the campaign.",
      detail: "Ember is a planet on its own lane around Solace, 9.5 Mm ahead of Verdant at first. You need a big transfer stage (research Interplanetary for the Aurora tank and Osprey engine), a long burn and time warp. Enter its sphere of influence at 900 km.",
      news: "VERDANT HERALD · Starlift crosses the deep to Ember"
    },
    {
      id: "ember_landing", name: "Ember Landing", reward: 14000, sci: 40, rep: 25, type: "land", body: "ember", crewed: true, flag: true,
      goal: "Land a crewed pod on Ember and plant the Starlift flag.",
      detail: "Ember's thin air barely slows you down, so pack a heat shield and save fuel for the landing burn. Touch down below 9 m/s. This is the headline the whole programme has worked for. Afterwards, Ember's moon Scoria and Halcyon's icy moon Tessaly are still out there.",
      news: "VERDANT HERALD · EMBER: a new world, one flag"
    }
  ];
  var STORY_BY_ID = {};
  STORY.forEach(function (c) { STORY_BY_ID[c.id] = c; });

  /* ============================================================ SIDE CONTRACTS */
  var SIDE = [
    { id: "orbit_cinder", name: "Cinder Orbit", reward: 6000, sci: 22, rep: 8, type: "orbit", body: "cinder", pe: 25000, hold: 3, goal: "Hold orbit around Cinder (periapsis above 25 km).", detail: "Carry enough fuel to slow into a loop around Cinder." },
    { id: "orbit_moss", name: "Moss Orbit", reward: 7000, sci: 24, rep: 8, type: "orbit", body: "moss", pe: 25000, hold: 3, goal: "Hold orbit around Moss (periapsis above 25 km).", detail: "A slow, wide orbit around the green moon." },
    { id: "orbit_ember", name: "Ember Orbit", reward: 9000, sci: 30, rep: 10, type: "orbit", body: "ember", pe: 45000, hold: 3, goal: "Hold orbit around Ember (periapsis above 45 km).", detail: "Arrive, brake into orbit and coast once around the red world." },
    { id: "flyby_halcyon", name: "Halcyon Flyby", reward: 8000, sci: 28, rep: 10, type: "flyby", body: "halcyon", goal: "Enter the sphere of influence of the golden giant Halcyon.", detail: "Halcyon circles at 27 Mm. Enter its 3.2 Mm sphere for a close look at the ringed giant." },
    { id: "probe_cinder", name: "Probe on Cinder", reward: 4500, sci: 15, rep: 6, type: "land", body: "cinder", crewed: false, goal: "Touch a probe down on Cinder.", detail: "Send an uncrewed Wren probe to Cinder and land it gently under 8 m/s." },
    { id: "eva_cinder", name: "Boots and Dust", reward: 4500, sci: 15, rep: 6, type: "eva", where: "body", body: "cinder", goal: "Take a spacewalk on the surface of Cinder.", detail: "After landing on Cinder press V to step out, walk a little, then climb back aboard." },
    { id: "science_cinder", name: "Cinder Field Study", reward: 5000, sci: 18, rep: 6, type: "science", body: "cinder", amount: 30, goal: "Recover 30 science from Cinder in one flight.", detail: "Land with instruments (thermometer, goo, materials) or a crew report and recover them on Verdant." },
    { id: "science_ember", name: "Ember Field Study", reward: 9000, sci: 28, rep: 8, type: "science", body: "ember", amount: 50, goal: "Recover 50 science from Ember in one flight.", detail: "Bring instruments to Ember, gather readings in different situations and bring the data home." },
    { id: "return_orbit", name: "There and Back", reward: 5000, sci: 12, rep: 6, type: "return", goal: "Reach orbit and return to a safe landing on Verdant.", detail: "A complete round trip: orbit Verdant, then come home under a chute." },
    { id: "flag_moss", name: "Moss Flag", reward: 6500, sci: 20, rep: 8, type: "land", body: "moss", crewed: true, flag: true, goal: "Plant the Starlift flag on Moss.", detail: "Land a crewed pod on Moss and plant the flag." },
    { id: "dock_assembly", name: "Station Assembly", reward: 7500, sci: 20, rep: 12, type: "dock2", goal: "Dock two separate vessels at Starlift Station at the same time.", detail: "Dock one ship at Starlift Station (150 km), leave it docked using the Tracking list, then launch a second docking ship and dock it too." },
    { id: "orbit_scoria", name: "Scoria Orbit", reward: 5500, sci: 18, rep: 6, type: "orbit", body: "scoria", pe: 12000, hold: 3, goal: "Hold orbit around Scoria, Ember's little moon (periapsis above 12 km).", detail: "Scoria circles Ember every 420 km. Follow Ember, then hop across to its rusty moon." },
    { id: "land_scoria", name: "Scoria Bootprints", reward: 6500, sci: 22, rep: 8, type: "land", body: "scoria", crewed: true, flag: true, goal: "Land a crewed pod on Scoria, Ember's moon, and plant the flag.", detail: "A low-gravity rusty moon close to Ember. A good place to test a lander before Ember itself." },
    { id: "flyby_tessaly", name: "Tessaly Flyby", reward: 8000, sci: 26, rep: 10, type: "flyby", body: "tessaly", goal: "Reach Tessaly, the icy moon inside Halcyon's rings.", detail: "Tessaly circles Halcyon at 2 Mm, deep inside the giant's sphere of influence." },
    { id: "land_tessaly", name: "Tessaly Landing", reward: 11000, sci: 34, rep: 16, type: "land", body: "tessaly", crewed: true, flag: true, goal: "Land a crewed pod on the icy moon Tessaly.", detail: "Dive into Halcyon's sphere, brake on the ringside and touch down softly on Tessaly." },
    { id: "orbit_willow", name: "Willow Orbit", reward: 5200, sci: 16, rep: 6, type: "orbit", body: "willow", pe: 6000, hold: 3, goal: "Hold orbit around Willow, Verdant's inner moon (periapsis above 6 km).", detail: "Willow circles Verdant every 60 Mm, closer in than Cinder. It is tiny and its gravity is very weak." },
    { id: "land_willow", name: "Willow Footprints", reward: 6800, sci: 20, rep: 8, type: "land", body: "willow", crewed: true, flag: true, goal: "Land a crewed pod on Willow and plant the flag.", detail: "A tiny pale moon with almost no gravity. Touch down gently and plant a flag." },
    { id: "flyby_kiln", name: "Kiln Flyby", reward: 11000, sci: 30, rep: 12, type: "flyby", body: "kiln", goal: "Reach Kiln, the scorched inner planet.", detail: "Kiln circles Solace on the inside lane, 24 Mm sunward of Verdant. It is small, hot and fast." },
    { id: "orbit_kiln", name: "Kiln Orbit", reward: 9500, sci: 24, rep: 10, type: "orbit", body: "kiln", pe: 40000, hold: 3, goal: "Hold orbit around Kiln (periapsis above 40 km).", detail: "Kiln is heavy and close to the star. Arrive with fuel to brake hard." },
    { id: "land_kiln", name: "Kiln Bootprints", reward: 13000, sci: 34, rep: 14, type: "land", body: "kiln", crewed: true, flag: true, goal: "Land a crewed pod on Kiln and plant the flag.", detail: "Kiln pulls at 2.6 g. Bring landing legs, a heat shield for the descent and plenty of delta-v." },
    { id: "science_kiln", name: "Kiln Field Study", reward: 12000, sci: 26, rep: 10, type: "science", body: "kiln", amount: 60, goal: "Recover 60 science from Kiln in one flight.", detail: "Bring instruments to Kiln, run them in different situations and recover the data on Verdant." },
    { id: "orbit_mire", name: "Mire Orbit", reward: 6000, sci: 18, rep: 6, type: "orbit", body: "mire", pe: 12000, hold: 3, goal: "Hold orbit around Mire, Ember's green moon (periapsis above 12 km).", detail: "Mire circles Ember at 1.1 Mm. Its thin mist slows arrivals, so come in shallow." },
    { id: "land_mire", name: "Mire Footprints", reward: 8000, sci: 24, rep: 8, type: "land", body: "mire", crewed: true, flag: true, goal: "Land a crewed pod on Mire and plant the flag.", detail: "A damp green world with a thin sky. Bring a chute or a steady landing burn." },
    { id: "flyby_aurelia", name: "Aurelia Flyby", reward: 9000, sci: 26, rep: 10, type: "flyby", body: "aurelia", goal: "Reach Aurelia, the amber moon inside Halcyon's sphere.", detail: "Aurelia circles Halcyon at 1.65 Mm, closer in than Tessaly." },
    { id: "land_aurelia", name: "Aurelia Landing", reward: 12000, sci: 32, rep: 14, type: "land", body: "aurelia", crewed: true, flag: true, goal: "Land a crewed pod on Aurelia and plant the flag.", detail: "Amber haze and storm terraces. Its air is thick enough for a chute." },
    { id: "flyby_sable", name: "Sable Flyby", reward: 10000, sci: 28, rep: 12, type: "flyby", body: "sable", goal: "Reach Sable, the dark moon of Nemeris.", detail: "Sable circles the ice giant Nemeris at 1.9 Mm, deep inside its blue rings." },
    { id: "land_sable", name: "Sable Landing", reward: 14000, sci: 36, rep: 16, type: "land", body: "sable", crewed: true, flag: true, goal: "Land a crewed pod on Sable and plant the flag.", detail: "The far moon of the far giant. Cold, dark and a long way from home. Bring the biggest tanks you have." }
  ];
  var SIDE_BY_ID = {};
  SIDE.forEach(function (c) { SIDE_BY_ID[c.id] = c; });

  /* ============================================================ EPILOGUE CONTRACTS (after the campaign) */
  var EPILOGUE = [
    { id: "ep_willow", name: "Epilogue · Willow", reward: 16000, sci: 30, rep: 14, type: "land", body: "willow", crewed: true, goal: "After the campaign: land a crewed pod on Willow.", detail: "The little inner moon is still waiting for a flag." },
    { id: "ep_kiln", name: "Epilogue · Kiln", reward: 20000, sci: 40, rep: 18, type: "land", body: "kiln", crewed: true, goal: "After the campaign: land a crewed pod on Kiln.", detail: "The hottest world in the system needs a careful descent." },
    { id: "ep_mire", name: "Epilogue · Mire", reward: 18000, sci: 34, rep: 16, type: "land", body: "mire", crewed: true, goal: "After the campaign: land a crewed pod on Mire.", detail: "Ember's misty moon is a good stop on the way to the outer lanes." },
    { id: "ep_aurelia", name: "Epilogue · Aurelia", reward: 19000, sci: 38, rep: 16, type: "land", body: "aurelia", crewed: true, goal: "After the campaign: land a crewed pod on Aurelia.", detail: "A warm amber moon deep in Halcyon's gravity well." },
    { id: "ep_sable", name: "Epilogue · Sable", reward: 22000, sci: 42, rep: 18, type: "land", body: "sable", crewed: true, goal: "After the campaign: land a crewed pod on Sable.", detail: "The far side of the system. Bring the Titan tank and a nuclear engine." },
    { id: "ep_nemeris", name: "Epilogue · Nemeris", reward: 17000, sci: 36, rep: 16, type: "flyby", body: "nemeris", goal: "After the campaign: reach the ice giant Nemeris.", detail: "Circle the outer lane around Solace and dive into Nemeris's blue sphere of influence." },
    { id: "ep_orbit_nemeris", name: "Epilogue · Nemeris Orbit", reward: 21000, sci: 44, rep: 20, type: "orbit", body: "nemeris", pe: 150000, hold: 3, goal: "After the campaign: hold orbit around Nemeris (periapsis above 150 km).", detail: "A gas giant orbit takes a lot of speed to hold. Come with delta-v to spare." },
    { id: "ep_kiln_study", name: "Epilogue · Kiln Deep Study", reward: 24000, sci: 48, rep: 22, type: "science", body: "kiln", amount: 80, goal: "After the campaign: recover 80 science from Kiln in one flight.", detail: "A full instrument load, recovered from the hot world itself." }
  ];
  var EPILOGUE_BY_ID = {};
  EPILOGUE.forEach(function (c) { EPILOGUE_BY_ID[c.id] = c; });

  /* ============================================================ MILESTONES */
  var MILESTONES = [
    { id: "liftoff", name: "Liftoff", sci: 2, rep: 1, desc: "Leave the pad." },
    { id: "alt5k", name: "5 km up", sci: 3, rep: 1, desc: "Climb above 5 km." },
    { id: "mach1", name: "Supersonic", sci: 3, rep: 1, desc: "Break the sound barrier in air." },
    { id: "space", name: "Reached space", sci: 4, rep: 1, desc: "Cross 70 km." },
    { id: "orbit", name: "First orbit", sci: 6, rep: 2, desc: "Orbit Verdant." },
    { id: "eva", name: "First spacewalk", sci: 4, rep: 1, desc: "Float outside the ship." },
    { id: "dock", name: "Docked in orbit", sci: 6, rep: 2, desc: "Dock with Starlift Station." },
    { id: "flyby_cinder", name: "Reached Cinder SOI", sci: 5, rep: 1, desc: "Reach Cinder's sphere." },
    { id: "flyby_moss", name: "Reached Moss SOI", sci: 5, rep: 1, desc: "Reach Moss's sphere." },
    { id: "flyby_ember", name: "Reached Ember SOI", sci: 7, rep: 2, desc: "Reach Ember's sphere." },
    { id: "flyby_halcyon", name: "Reached Halcyon SOI", sci: 7, rep: 2, desc: "Reach Halcyon's sphere." },
    { id: "land_cinder", name: "Landed on Cinder", sci: 8, rep: 2, desc: "Touch Cinder." },
    { id: "land_moss", name: "Landed on Moss", sci: 8, rep: 2, desc: "Touch Moss." },
    { id: "land_ember", name: "Landed on Ember", sci: 12, rep: 4, desc: "Touch Ember." },
    { id: "flyby_kiln", name: "Reached Kiln SOI", sci: 7, rep: 2, desc: "Reach Kiln's sphere." },
    { id: "flyby_willow", name: "Reached Willow SOI", sci: 4, rep: 1, desc: "Reach Willow's sphere." },
    { id: "flyby_mire", name: "Reached Mire SOI", sci: 5, rep: 1, desc: "Reach Mire's sphere." },
    { id: "flyby_aurelia", name: "Reached Aurelia SOI", sci: 6, rep: 2, desc: "Reach Aurelia's sphere." },
    { id: "flyby_nemeris", name: "Reached Nemeris SOI", sci: 8, rep: 3, desc: "Reach Nemeris's sphere." },
    { id: "flyby_sable", name: "Reached Sable SOI", sci: 7, rep: 2, desc: "Reach Sable's sphere." },
    { id: "land_willow", name: "Landed on Willow", sci: 6, rep: 2, desc: "Touch Willow." },
    { id: "land_kiln", name: "Landed on Kiln", sci: 10, rep: 3, desc: "Touch Kiln." },
    { id: "land_mire", name: "Landed on Mire", sci: 8, rep: 2, desc: "Touch Mire." },
    { id: "land_aurelia", name: "Landed on Aurelia", sci: 9, rep: 3, desc: "Touch Aurelia." },
    { id: "land_sable", name: "Landed on Sable", sci: 11, rep: 3, desc: "Touch Sable." },
    { id: "flag", name: "Flag planted", sci: 4, rep: 1, desc: "Plant a flag on another world." },
    { id: "return", name: "Returned from space", sci: 5, rep: 1, desc: "Come home from above 70 km." },
    { id: "returned_orbit", name: "Orbit and return", sci: 6, rep: 2, desc: "Orbit Verdant and land safely." },
    { id: "flyby_scoria", name: "Reached Scoria SOI", sci: 5, rep: 1, desc: "Reach Scoria's sphere." },
    { id: "land_scoria", name: "Landed on Scoria", sci: 8, rep: 2, desc: "Touch Scoria." },
    { id: "flyby_tessaly", name: "Reached Tessaly SOI", sci: 6, rep: 2, desc: "Reach Tessaly's sphere." },
    { id: "land_tessaly", name: "Landed on Tessaly", sci: 10, rep: 3, desc: "Touch Tessaly." },
    { id: "rover", name: "Rover deployed", sci: 4, rep: 1, desc: "Unfold a rover on a surface." }
  ];

  /* ============================================================ CREW */
  var CREW_NAMES = ["Ada Okoro", "Bram Tolis", "Cira Voss", "Dax Merrow", "Esen Kaya", "Fara Lind", "Gus Hallow", "Hana Sato", "Ivo Petrov", "Juno Reyes", "Kael Orin", "Lira Mendez"];

  /* ============================================================ STORY CARDS */
  var STORY_CARDS = [
    { eyebrow: "VERDANT SPACE AGENCY · YEAR ONE", title: "A shed, a dream and a little blue world", body: "The Starlift Program has three cadets, a second-hand launch pad and a one-seat pod called Kestrel. The neighbours say Verdant's moons are too far. Prove them wrong." },
    { eyebrow: "MISSION CONTROL", title: "The quiet between worlds", body: "Cinder is close and grey. Moss is farther, green and strange. Beyond both, the red dunes of Ember turn under a thin sky. Every one of them is waiting for a flag." },
    { eyebrow: "ASTROLOGY DESK", title: "One star, many circles", body: "Verdant, Ember, Kiln, the golden giant Halcyon and the blue giant Nemeris each circle Solace on their own lane. Cinder, Moss and Willow circle Verdant. Ember keeps Scoria and misty Mire, Halcyon keeps icy Tessaly and amber Aurelia, and dark Sable circles Nemeris. Every world is waiting for a flag." }
  ];

  /* ============================================================ TUTORIALS */
  var TUTORIALS = [
    { id: "basic", name: "Flight Basics", goal: "Launch, climb past 5 km and land under the chute.", steps: ["Press SPACE to light the engine if it is not already burning.", "Hold the climb. W and S move the throttle.", "Above 5 km cut the throttle with X.", "Press P under 3 km to open the Canopy Chute.", "Touch down slower than 10 m/s, then press R to recover."], design: "starter" },
    { id: "orbit", name: "Reaching Orbit", goal: "Reach a stable 70 km orbit.", steps: ["Launch the Kestrel II at full throttle and climb straight up.", "Above 8 km press D to tilt toward the horizon a little at a time.", "Above 40 km burn sideways; use M on the map to watch APOAPSIS rise past 80 km.", "Cut the throttle with X, point along your path and coast to the top of the arc (period . warps time).", "Burn prograde until PERIAPSIS also passes 70 km, then cut the throttle."], design: "orbit" },
    { id: "landing", name: "Landing on Cinder", goal: "Land softly on Cinder.", steps: ["Use a lander can with legs and enough fuel.", "Enter Cinder's sphere of influence (180 km).", "Turn on LAND ASSIST to hold a gentle powered descent.", "Touch down below 8 m/s.", "Press V for a spacewalk, then R to recover."], design: "lander" },
    { id: "docking", name: "Docking", goal: "Dock with Starlift Station.", steps: ["Launch a ship with a Docking Port and RCS.", "Reach a 150 km circular orbit.", "Open the map (M) and find the station marker.", "Match its orbit; close in slowly.", "Within 40 m and under 6 m/s the clamps will capture."], design: "orbit" },
    { id: "rover", name: "Rover Field Trip", goal: "Deploy a rover and log a survey.", steps: ["Load the lander and press Launch.", "Land softly on Cinder (Land Assist helps).", "Press H or tap DEPLOY ROVER to unfold the Pebble Rover.", "Drive with A / D (or the touch arrows) across a new biome.", "Open Science (O) and run Rover Survey, then recover."], design: "rover" }
  ];

  /* ============================================================ CONSTANTS */
  var CONST = {
    R: VERDANT.radius,
    G0: G0,
    ATMO: VERDANT.atmo,
    RHO0: VERDANT.rho0,
    SCALE_H: VERDANT.scaleH,
    MOON_R: CINDER.radius,
    MOON_ORBIT: CINDER.orbit,
    MOON_G: CINDER.g,
    MOON_SOI: CINDER.soi,
    MOON_ANGLE0: CINDER.angle0,
    START_FUNDS: 7500,
    START_SCIENCE: 0,
    START_REP: 0,
    MIN_FUNDS: 3000,
    MAX_WARP: 5000,
    STATION_ALT: 150000,
    STATION_ANGLE0: 0.85
  };
  CONST.MU = VERDANT.mu;
  CONST.MOON_MU = CINDER.mu;
  CONST.MOON_PERIOD = 2 * Math.PI * Math.sqrt(Math.pow(CONST.MOON_ORBIT, 3) / CONST.MU);
  CONST.MOON_OMEGA = 2 * Math.PI / CONST.MOON_PERIOD;
  var STATION_R = CONST.R + CONST.STATION_ALT;
  CONST.STATION_R = STATION_R;
  CONST.STATION_OMEGA = Math.sqrt(CONST.MU / (STATION_R * STATION_R * STATION_R));

  /* ============================================================ DESIGN HELPERS */
  function cloneDesign(d) {
    d = d || {};
    return {
      stack: (d.stack || []).map(function (p) { return { uid: p.uid, id: p.id }; }),
      radials: (d.radials || []).map(function (p) { return { uid: p.uid, id: p.id, anchor: p.anchor == null ? 0 : p.anchor }; })
    };
  }
  function starterDesign() {
    return {
      stack: [{ uid: "s1", id: "chute" }, { uid: "s2", id: "pod" }, { uid: "s3", id: "sparrow" }, { uid: "s4", id: "pip" }],
      radials: []
    };
  }
  function orbitDesign() {
    return {
      stack: [
        { uid: "o1", id: "chute" }, { uid: "o2", id: "pod" }, { uid: "o3", id: "sparrow" }, { uid: "o4", id: "pip" },
        { uid: "o5", id: "clamp" }, { uid: "o6", id: "albatross" }, { uid: "o7", id: "skipper" }
      ],
      radials: [{ uid: "o8", id: "fin", anchor: 6 }, { uid: "o9", id: "fin", anchor: 6 }]
    };
  }
  function landerDesign() {
    return {
      stack: [
        { uid: "l1", id: "chute" }, { uid: "l2", id: "pod" }, { uid: "l3", id: "dove" }, { uid: "l4", id: "tern" },
        { uid: "l5", id: "clamp" }, { uid: "l6", id: "albatross" }, { uid: "l7", id: "skipper" }
      ],
      radials: [{ uid: "l8", id: "fin", anchor: 6 }, { uid: "l9", id: "fin", anchor: 6 }]
    };
  }
  function heavyDesign() {
    return {
      stack: [
        { uid: "h1", id: "chute" }, { uid: "h2", id: "pod" }, { uid: "h3", id: "dove" }, { uid: "h4", id: "heron" },
        { uid: "h5", id: "separator" }, { uid: "h6", id: "albatross" }, { uid: "h7", id: "skipper" },
        { uid: "h8", id: "clamp" }, { uid: "h9", id: "aurora" }, { uid: "h10", id: "osprey" }
      ],
      radials: [{ uid: "h11", id: "alder", anchor: 9 }, { uid: "h12", id: "alder", anchor: 9 }]
    };
  }
  function roverDesign() {
    var d = landerDesign();
    d.stack.splice(3, 0, { uid: "rv1", id: "rover" });
    d.stack.push({ uid: "rv2", id: "heatshield2" });
    d.radials.push({ uid: "rv3", id: "legs", anchor: 8 }, { uid: "rv4", id: "legs", anchor: 8 });
    return d;
  }
  function isUnlocked(partId, unlocked) {
    var p = PARTS[partId];
    if (!p) return false;
    if (!p.tech) return true;
    return (unlocked || []).indexOf(partId) !== -1 || BASE_UNLOCKED.indexOf(partId) !== -1;
  }
  function computeStages(design) {
    var stack = (design && design.stack) || [];
    var radials = (design && design.radials) || [];
    var segs = [], cur = [], i, k, p;
    for (i = 0; i < stack.length; i++) {
      cur.push(stack[i]);
      p = PARTS[stack[i].id];
      if (p && p.decoupler) { segs.push(cur); cur = []; }
    }
    if (cur.length) segs.push(cur);
    var stages = [];
    for (var s = segs.length - 1; s >= 0; s--) {
      var seg = segs[s], engines = [], fuel = 0, dry = 0, thrust = 0, ispSum = 0, hasClamp = false, ec = 0, solar = 0, sci = [], antenna = false, dock = false, heat = false, legs = false, rcs = false, crew = 0;
      for (k = 0; k < seg.length; k++) {
        p = PARTS[seg[k].id]; if (!p) continue;
        dry += p.dry; fuel += p.fuel || 0; ec += p.ec || 0; solar += p.gen || 0;
        if (p.thrust) { engines.push(seg[k]); thrust += p.thrust; ispSum += p.thrust / p.isp; }
        if (p.decoupler) hasClamp = true;
        if (p.science) sci.push(p.science);
        if (p.antenna) antenna = true;
        if (p.docking) dock = true;
        if (p.heatShield) heat = true;
        if (p.legs) legs = true;
        if (p.rcs) rcs = true;
        crew += p.crew || 0;
      }
      stages.push({
        index: stages.length, parts: seg.slice(), engines: engines, fuel: fuel, dry: dry, thrust: thrust,
        isp: thrust > 0 ? thrust / ispSum : 0, hasClamp: hasClamp, ec: ec, solar: solar, science: sci,
        antenna: antenna, docking: dock, heatShield: heat, legs: legs, rcs: rcs, crew: crew
      });
    }
    var boosters = [];
    for (var r = 0; r < radials.length; r++) {
      p = PARTS[radials[r].id];
      if (p && p.thrust) boosters.push(radials[r]);
    }
    return { stages: stages, boosters: boosters };
  }
  function designStats(design, unlocked, sandbox) {
    var stack = (design && design.stack) || [];
    var radials = (design && design.radials) || [];
    var cost = 0, dry = 0, fuel = 0, crew = 0, hasEngine = false, hasPod = false, hasChute = false, fins = 0;
    var ec = 0, solar = 0, science = [], antenna = false, dock = false, heat = false, legs = false, rcs = false;
    var ablator = 0, rover = false, jet = false, wings = 0, ladder = false, fairings = 0;
    var i, p;
    for (i = 0; i < stack.length; i++) {
      p = PARTS[stack[i].id]; if (!p) continue;
      cost += p.cost; dry += p.dry; fuel += p.fuel || 0; crew += p.crew || 0; ec += p.ec || 0; solar += p.gen || 0;
      if (p.thrust) hasEngine = true;
      if (p.crew) hasPod = true;
      if (p.crew === 0 && p.kind === "Command") hasPod = true;
      if (p.id === "chute") hasChute = true;
      if (p.science) science.push(p.science);
      if (p.antenna) antenna = true;
      if (p.docking) dock = true;
      if (p.heatShield) heat = true;
      if (p.ablator) ablator += p.ablator;
      if (p.rover) rover = true;
      if (p.airBreathing) jet = true;
      if (p.fairing) fairings++;
      if (p.legs) legs = true;
      if (p.rcs) rcs = true;
    }
    for (i = 0; i < radials.length; i++) {
      p = PARTS[radials[i].id]; if (!p) continue;
      cost += p.cost; ec += p.ec || 0; solar += p.gen || 0;
      if (!p.thrust) { dry += p.dry; fuel += p.fuel || 0; }
      if (p.thrust) hasEngine = true;
      if (p.kind === "Command") hasPod = true;
      if (p.id === "fin") fins++;
      if (p.wing) wings++;
      if (p.ladder) ladder = true;
      if (p.science) science.push(p.science);
      if (p.antenna) antenna = true;
      if (p.docking) dock = true;
      if (p.heatShield) heat = true;
      if (p.ablator) ablator += p.ablator;
      if (p.legs) legs = true;
      if (p.rcs) rcs = true;
    }
    var st = computeStages(design);
    var stages = st.stages;
    var boosters = st.boosters;
    var bDry = 0, bFuel = 0, bThrust = 0, bIspSum = 0;
    for (i = 0; i < boosters.length; i++) {
      p = PARTS[boosters[i].id];
      bDry += p.dry; bFuel += p.fuel; bThrust += p.thrust; bIspSum += p.thrust / p.isp;
    }
    var totalMass = dry + fuel + bDry + bFuel;
    dry += bDry; fuel += bFuel;
    var liftoffThrust = (stages[0] ? stages[0].thrust : 0) + bThrust;
    var twr = totalMass > 0 ? liftoffThrust / (totalMass * G0) : 0;
    var dv = 0, m = totalMass, stageDv = [];
    for (i = 0; i < stages.length; i++) {
      var sg = stages[i];
      var f = sg.fuel + (i === 0 ? bFuel : 0);
      var th = sg.thrust + (i === 0 ? bThrust : 0);
      var isp = th > 0 ? th / ((sg.thrust > 0 ? sg.thrust / sg.isp : 0) + (i === 0 ? bIspSum : 0)) : 0;
      var m0 = m, m1 = m - f;
      var d = (f > 0 && th > 0 && m1 > 0) ? isp * G0 * Math.log(m0 / m1) : 0;
      stageDv.push(d); dv += d;
      m = m1 - sg.dry - (i === 0 ? bDry : 0);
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
      ec: ec, solar: solar, science: science, antenna: antenna, docking: dock, heatShield: heat, legs: legs, rcs: rcs,
      ablator: ablator, rover: rover, jet: jet, wings: wings, ladder: ladder, fairings: fairings,
      height: stack.reduce(function (a, q) { var pp = PARTS[q.id]; return a + (pp ? pp.h : 0); }, 0)
    };
  }

  var API = {
    PARTS: PARTS, PART_ORDER: PART_ORDER, BASE_UNLOCKED: BASE_UNLOCKED, CONST: CONST,
    TECHS: TECHS, BASE_TECH: BASE_TECH, techParts: techParts, partsForTechs: partsForTechs,
    BODIES: BODIES, BODY: BODY, bodyById: bodyById, bodyPos: bodyPos, bodyVel: bodyVel, systemPos: systemPos, systemVel: systemVel,
    EXPERIMENTS: EXPERIMENTS, EXP: EXP, scienceValue: scienceValue, situationFor: situationFor, biomeFor: biomeFor,
    SITUATION_LABEL: SITUATION_LABEL, SITUATION_MULT: SITUATION_MULT,
    STORY: STORY, STORY_BY_ID: STORY_BY_ID, SIDE: SIDE, SIDE_BY_ID: SIDE_BY_ID, EPILOGUE: EPILOGUE, EPILOGUE_BY_ID: EPILOGUE_BY_ID, MILESTONES: MILESTONES,
    CREW_NAMES: CREW_NAMES, STORY_CARDS: STORY_CARDS, TUTORIALS: TUTORIALS,
    cloneDesign: cloneDesign, starterDesign: starterDesign, orbitDesign: orbitDesign, landerDesign: landerDesign, heavyDesign: heavyDesign, roverDesign: roverDesign,
    isUnlocked: isUnlocked, computeStages: computeStages, designStats: designStats
  };
  /* Legacy alias: old code/tests read SLData.CONTRACTS */
  API.CONTRACTS = STORY;
  if (typeof window !== "undefined") window.SLData = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})();

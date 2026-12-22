/* Driftdeep — story expansion: wider biomes, story script, blueprints, camps,
   precursor vault, rocket pad, biome scenery, base pieces and vehicles.
   Everything here is original and built in code; no external assets. */
(function () {
  "use strict";
  var DW = window.DDWorld, T = window.THREE, U = DW.U, G = DW.GEO;
  var clamp = U.clamp, lerp = U.lerp, smoothstep = U.smoothstep, rng = U.rng, lin = U.lin, mixc = U.mixc, TAU = U.TAU, PI = U.PI;
  var floorY = DW.floorY;
  var X = {};

  X.RES_KEYS = ["scrap", "quartz", "kelp", "bio", "copper", "lumen", "salt", "crystal", "nickel", "sulfur", "ion", "fiber"];
  X.RES_LABEL = {
    scrap: "Scrap", quartz: "Quartz", kelp: "Kelp Fiber", bio: "Bio-Gel",
    copper: "Copper", lumen: "Lumen Pod", salt: "Salt", crystal: "Deep Crystal",
    nickel: "Nickel Ore", sulfur: "Sulfur", ion: "Ion Cell", fiber: "Island Fiber"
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
    { id: "panacea", kind: "cure", cat: "Survival", name: "Panacea", tag: "Cures the Bloom infection", cost: { crystal: 2, lumen: 2, bio: 2, ion: 1 }, flag: "bloom",
      needFlags: { bloom: "Needs the Bloom sample from Ember Hollow", lens: "Needs the Warden Lens from Glass Reef", core: "Needs the Reactor Core from Whalefall Basin" },
      desc: "Brewed from the Bloom sample, lumen pods, the Warden lens and the reactor core. Neutralises the Bloom in your blood." },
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
    { id: "suit", kind: "gear", cat: "Gear", name: "Reinforced Dive Suit", tag: "Safe below 72 m", cost: { kelp: 3, copper: 2, quartz: 2 },
      desc: "Layered pressure plating. Without it the crush below 38 m drains your health; the suit raises your crush depth to 72 m." },
    { id: "tank2", kind: "gear", cat: "Gear", name: "Twin-Cell Tank", tag: "O2 160s → 300s", cost: { nickel: 2, quartz: 3, kelp: 2, fiber: 2 }, bp: "tank2",
      desc: "A twin-cell rebreather built from nickel and island fibre. Raises your air supply to 300 seconds." },
    { id: "seaglide2", kind: "gear", cat: "Gear", name: "Dart Seaglide", tag: "+45% swim speed · strong boost", cost: { nickel: 3, quartz: 3, scrap: 2, fiber: 2 }, bp: "seaglide2",
      desc: "A twin-duct hand thruster. Faster cruise than the Seaglide and a much stronger boost." },
    { id: "suit2", kind: "gear", cat: "Gear", name: "Abyssal Pressure Suit", tag: "Safe below 128 m", cost: { nickel: 3, quartz: 3, kelp: 3, fiber: 2 }, bp: "suit2",
      desc: "A segmented pressure shell with nickel ribs and fibre seals. Raises your crush depth to 128 m." },
    { id: "suit3", kind: "gear", cat: "Gear", name: "Aegis Warden Suit", tag: "Crush-proof at any depth", cost: { ion: 3, nickel: 5, crystal: 3, sulfur: 2 }, bp: "suit3",
      desc: "Warden field plating powered by ion cells. The crush never touches you, even in the Abyss Gate." },
    { id: "builder", kind: "gear", cat: "Tools", name: "Habitat Builder", tag: "Unlocks base building (B)", cost: { scrap: 3, quartz: 2, copper: 1 }, bp: "builder",
      desc: "A construction tool that prints seabed modules: habitat rooms, fabricators, aqua gardens and med stations." },
    /* vehicles */
    { id: "skiff", kind: "vehicle", cat: "Vehicles", name: "Skiff Submersible", tag: "Fast 1-seat sub · hull 120", cost: { scrap: 6, quartz: 4, copper: 3, lumen: 2 }, bp: "skiff",
      desc: "A nimble glass-canopy sub. It has its own air supply and carries you far faster than fins can." },
    { id: "rig", kind: "vehicle", cat: "Vehicles", name: "Rig Exosuit", tag: "Armoured diver · crush-proof", cost: { scrap: 8, quartz: 6, copper: 4, crystal: 2, lumen: 2 }, bp: "rig",
      desc: "A heavy powered suit with a drill arm. Ignores depth pressure and shrugs off bites." },
    /* the escape rocket */
    { id: "rocketHull", kind: "rocket", cat: "Escape", name: "Escape Rocket: Hull", tag: "Rocket part 1 of 4", cost: { scrap: 8, quartz: 4, copper: 4, nickel: 3 }, bp: "rocket",
      desc: "The command capsule and heat shield, ribbed with nickel. The first piece of the way home." },
    { id: "rocketDrive", kind: "rocket", cat: "Escape", name: "Escape Rocket: Drive", tag: "Rocket part 2 of 4", cost: { scrap: 6, crystal: 3, lumen: 3, sulfur: 3 }, bp: "rocket",
      desc: "Twin thrust bells built from deep crystal alloy with sulfur-lined nozzles. Enough lift to break the sky." },
    { id: "rocketFuel", kind: "rocket", cat: "Escape", name: "Escape Rocket: Fuel", tag: "Rocket part 3 of 4", cost: { salt: 3, bio: 3, crystal: 2, sulfur: 4, nickel: 2 }, bp: "rocket",
      desc: "A solid fuel stack packed with refined salt, bio-gel and sulfur." },
    { id: "rocketCore", kind: "rocket", cat: "Escape", name: "Escape Rocket: Guidance", tag: "Rocket part 4 of 4", cost: { crystal: 4, copper: 4, quartz: 4, ion: 3 }, bp: "rocket",
      desc: "The Precursor guidance core, lit by ion cells. It knows the way through the quarantine field." },
    /* call for rescue (first act) */
    { id: "battery", kind: "battery", cat: "Escape", name: "Beacon Battery", tag: "Calls rescue when installed", cost: { scrap: 3, quartz: 3, bio: 2 }, needCells: 2, hideUntilBp: true,
      desc: "Takes both Energy Cells and a full charge from the fabricator. Install it at the lifepod antenna." },
    /* scanned-blueprint tools and the mobile base */
    { id: "beacon", kind: "item", item: "beacon", cat: "Tools", name: "Signal Beacon", tag: "Drop with V · marks a spot", cost: { scrap: 1, quartz: 1, copper: 1 }, bp: "beacon",
      desc: "A floating locator lamp. Drop one with V to pin a spot on your compass and HUD, then find it again from anywhere on the shelf." },
    { id: "stasis", kind: "gear", cat: "Gear", name: "Stasis Emitter", tag: "R freezes nearby predators", cost: { scrap: 3, crystal: 2, quartz: 2, lumen: 2 }, bp: "stasis",
      desc: "A Precursor-derived field emitter. Press R for a stasis pulse that freezes every predator within 12 m for about four seconds." },
    { id: "thermals", kind: "gear", cat: "Gear", name: "Thermal Blade Coil", tag: "+50% slash damage · heated edge", cost: { copper: 3, crystal: 2, quartz: 2 }, bp: "thermals",
      desc: "A red-hot coil wound around your dive knife. Every slash hits half again as hard and leaves a trail of bubbles." },
    { id: "goliath", kind: "vehicle", cat: "Vehicles", name: "Goliath Mobile Base", tag: "Hull 520 · fabricator · crush-proof", cost: { scrap: 12, quartz: 8, copper: 6, crystal: 4, lumen: 4, salt: 2 }, bp: "goliath",
      desc: "A slow, armoured mobile base. Its own air, a hull that shrugs off leviathans and a fabricator on board (press G while piloting)." }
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
    { id: "relay", title: "GHOST SIGNAL", line: "Three camps point above the waves. Swim out, climb Signal Isle and realign the relay mast." },
    { id: "wreck", title: "THE VANTAGE BOW", line: "Salvage the bow at Wreck Beach for its flight recorder and the Dart Seaglide plans." },
    { id: "survey", title: "THE SURVEY", line: "Climb Tower Rock and read the survey mast." },
    { id: "wardens", title: "THE WARDENS", line: "Follow the survey to the Precursor Vault in the Lost River. Bring a Reinforced Suit (72 m)." },
    { id: "depths", title: "THE SUNKEN CITY", line: "Dive to the Warden lab in Sunken City, 150 m down. The Abyssal Pressure Suit from Tower Rock reaches 128 m." },
    { id: "lens", title: "THE WARDEN LENS", line: "Glass Reef hides a Warden observatory on a 100 m shelf. Fetch the Warden Lens." },
    { id: "core", title: "THE REACTOR CORE", line: "Whalefall Basin holds a Warden reactor. Recover its core from the ribs." },
    { id: "cure", title: "THE CURE", line: "Seal the Bloom in Ember Hollow, then craft a Panacea from the sample, the lens and the core." },
    { id: "atlas", title: "THE ATLAS", line: "The cure lifts the lock. Read the Atlas in Abyss Gate to unlock the rocket blueprint." },
    { id: "escape", title: "ESCAPE", line: "Fabricate the four Escape Rocket parts and launch from the pad on Launch Cay." }
  ];

  /* ------------------------------------------------------------ blueprints */
  X.BLUEPRINTS = {
    builder: { name: "Habitat Builder", from: "Camp Alpha terminal", desc: "Lets you print seabed habitat modules with the builder (B)." },
    skiff: { name: "Skiff Submersible", from: "Camp Beta terminal", desc: "Unlocks the Skiff Submersible at the fabricator." },
    rig: { name: "Rig Exosuit", from: "Camp Gamma terminal", desc: "Unlocks the Rig Exosuit at the fabricator." },
    rocket: { name: "Escape Rocket", from: "Abyss Gate Atlas terminal", desc: "Four rocket parts you can fabricate at the lifepod, or any fabricator." },
    tank2: { name: "Twin-Cell Tank", from: "Gull Atoll supply crate (above water, south-east)", desc: "Unlocks the Twin-Cell Tank: raises your air supply to 300 seconds." },
    seaglide2: { name: "Dart Seaglide", from: "Wreck Beach salvage terminal (above water, south-west)", desc: "Unlocks the Dart Seaglide: faster cruise and a much stronger boost." },
    suit2: { name: "Abyssal Pressure Suit", from: "Tower Rock survey terminal (above water, north-east)", desc: "Unlocks the Abyssal Pressure Suit: safe below 128 m." },
    suit3: { name: "Aegis Warden Suit", from: "Sunken City Warden lab (deep, south-east corner)", desc: "Unlocks the Aegis Warden Suit: no crush damage at any depth." },
    beacon: { name: "Signal Beacon", from: "2 salvage fragments · hold K to scan them", desc: "Lets you craft Signal Beacons and drop them with V to mark a spot on the compass and HUD.", frags: 2 },
    scanner: { name: "Scanner Array", from: "2 scanner fragments · hold K to scan them", desc: "Unlocks the Scanner Array base module (build slot 5). It pings nearby blueprint fragments.", frags: 2 },
    goliath: { name: "Goliath Mobile Base", from: "3 hull fragments across the shelf · hold K to scan them", desc: "Unlocks the Goliath Mobile Base at the fabricator: a slow, crush-proof mobile base with a fabricator on board.", frags: 3 },
    stasis: { name: "Stasis Emitter", from: "Precursor Cache terminal · The Dunes", desc: "Unlocks the Stasis Emitter gear: press R to freeze nearby predators." },
    thermals: { name: "Thermal Blade Coil", from: "Precursor Cache terminal · Lantern Ravine", desc: "Unlocks the Thermal Blade Coil gear: +50% slash damage." }
  };

  /* ------------------------------------------------------------ radio script */
  X.RADIO = {
    vantage_wake: { speaker: "VANTAGE EMERGENCY BAND", title: "Lifepod 07", text: "This is the survey ship Vantage. We broke apart in the storm above the reef. You are alive in Lifepod 07. Light the beacon and someone will come for you." },
    surface_isles: { speaker: "LIFEPOD 07 · SURFACE SCAN", title: "Six islands above the reef", text: "The storm swell has dropped. Six islands rise out of the water: Launch Cay with the rocket pad, Signal Isle with the relay mast, Wreck Beach, Tower Rock, Gull Atoll and Pale Skerry. They are marked on your compass. Swim ashore and look for what the survey left behind." },
    rescue_answer: { speaker: "RESCUE RELAY · KESTREL", title: "Beacon heard", text: "Lifepod 07, this is the relief ship Kestrel. We have your beacon and we are coming down. Hold your position." },
    quarantine_fire: { speaker: "ORBITAL DEFENSE GRID", title: "The sky just fired back", text: "A beam from orbit cut the Kestrel in half before it reached the water. Something on this planet does not let ships leave. The signal comes from the north — a vault in the Lost River. Find out what is up there." },
    radio_online: { speaker: "LIFEPOD 07 · LONG-RANGE RADIO", title: "Three survivor beacons", text: "The band is full of voices. Camp Alpha on the Crimson Plateau, Camp Beta in the Mushroom Groves, and Camp Gamma out on the Grand Reef. I have marked all three on your compass." },
    camp_alpha: { speaker: "LOG · CAMP ALPHA", title: "The survey team", text: "We put down on the red grass to repair the drill. The orbital beam took our shuttle. If anyone reads this, take the Habitat Builder schematic and build a base. Do not trust the sky." },
    camp_beta: { speaker: "LOG · CAMP BETA", title: "Mushroom Groves", text: "The caps hide us from whatever circles above. We found a sunken skiff hull out here — the plans still read. Take the Skiff schematic. The trench to the south has a red glow under the kelp." },
    camp_gamma: { speaker: "LOG · CAMP GAMMA", title: "Grand Reef", text: "Deep Crystal everywhere down here. We built a heavy rig schematic but we never got to use it. Something enormous sings in the Lost River. The vault is real." },
    camps_done: { speaker: "ANOMALY SIGNAL", title: "Three camps, one direction", text: "All three camps point the same way, and the jamming comes from above the waves. A relay mast on Signal Isle, north-west of the lifepod, is smothering the orbital band. Swim out, climb the island and realign it." },
    relay_aligned: { speaker: "SIGNAL ISLE · RELAY MAST", title: "The band is clear", text: "The relay turns. The jamming cone lifts off the orbital channel. The flight recorder of the Vantage is still pinging from Wreck Beach, south-west of here, where the bow came down. Its salvage terminal may still work." },
    wreck_found: { speaker: "LOG · VANTAGE BOW", title: "The flight recorder", text: "The recorder kept talking as the ship broke up. The orbital beam was aimed by a survey mast on Tower Rock, north-east across the shelf. The salvage terminal hands over the Dart Seaglide plans. Climb Tower Rock next." },
    survey_found: { speaker: "LOG · TOWER ROCK", title: "The survey mast", text: "The survey mast was built to watch the Lost River. Its last fix points at a Precursor vault under the green fog. A pressure suit pattern spills from the terminal too: the Abyssal Pressure Suit, safe to 128 metres." },
    gull_log: { speaker: "LOG · GULL ATOLL", title: "Castaways' crate", text: "Crew from the Vantage camped on this atoll. They left a supply crate under the palms and the plans for a Twin-Cell Tank: 300 seconds of air. Take what you need." },
    skerry_log: { speaker: "LOG · PALE SKERRY", title: "A cold cairn", text: "Someone piled stones over an Ion Cell and scratched a warning into the rock. The black mouth of the trench to the south-east is awake — something enormous circles there. Still, the glow of an Ion Cell is worth the risk." },
    vault_found: { speaker: "PRECURSOR VAULT", title: "Quarantine field", text: "The vault wakes as you enter. A quarantine field wraps the whole planet and the Bloom — a bacteria from this world — is already in your blood. The vault names three Warden sites: a lab in Sunken City, an observatory in Glass Reef and a reactor in Whalefall Basin. Start with the lab. You need the Abyssal Pressure Suit to reach it." },
    sunken_found: { speaker: "WARDEN LAB · SUNKEN CITY", title: "The Aegis pattern", text: "The halls of the wardens still hum. In the lab, a suit printer wakes: the Aegis Warden Suit pattern loads into your fabricator, crush-proof at any depth. A star chart points to glass towers to the south: Glass Reef, and the Warden Lens." },
    lens_found: { speaker: "WARDEN OBSERVATORY · GLASS REEF", title: "The Warden Lens", text: "A focusing lens as big as a door, tuned to the Bloom. The wardens built it to burn the infection out of an ocean. Next: the reactor core in Whalefall Basin, far to the west, inside the ribs of something enormous." },
    core_found: { speaker: "WARDEN REACTOR · WHALEFALL BASIN", title: "The reactor core", text: "The reactor core is still warm. The Panacea needs this core, the lens and a Bloom sample from Ember Hollow. Ember Hollow lies east of the Lost River, where the water burns." },
    bloom_found: { speaker: "EMBER HOLLOW", title: "The Bloom", text: "The Bloom grows where the water burns. You seal a sample. Craft a Panacea at a fabricator: the Bloom sample, the Warden Lens, the reactor core, two Lumen Pods, two Deep Crystal and an Ion Cell." },
    cured: { speaker: "LIFEPOD 07", title: "The Bloom is gone", text: "The infection is out of your blood and the quarantine lock lifts. One seal remains: the Atlas in Abyss Gate, the black trench in the south-west, holds the launch code. Read it, then build the rocket." },
    atlas_found: { speaker: "ATLAS · ABYSS GATE", title: "The launch code", text: "The Atlas wakes. The escape rocket blueprints are unlocked. Fabricate the four parts — they need Nickel, Sulfur and Ion too — then launch from the pad on Launch Cay, south of the lifepod." },
    launch_ok: { speaker: "ROCKET PAD · LAUNCH CAY", title: "All four parts ready", text: "The Escape Rocket stands complete on Launch Cay. Climb aboard and launch. It is time to leave Kestrel Reef." },
    cache_dunes: { speaker: "PRECURSOR CACHE · DUNES", title: "Relay node", text: "A cache left for the wardens of this shelf. Its vault network is a quarantine relay — every moon and every ship that crosses it is logged. The terminal hands over a stasis emitter schematic. The Bloom is not a sickness to them. It is the lock." },
    cache_jelly: { speaker: "PRECURSOR CACHE · LANTERN", title: "Warden field kit", text: "This cache stored tools for the wardens who watched the shelf. One entry reads: heat kills the Bloom in open cuts, so their blades ran hot. The terminal releases a thermal blade coil schematic." },
    cache_coral: { speaker: "PRECURSOR CACHE · CORAL SPIRES", title: "Nickel and ion", text: "A supply cache among the coral towers. The wardens stocked nickel for hull plate and an ion cell for deep lamps. Both are yours now. The shelves to the west and south grow deeper than they look." },
    cache_frost: { speaker: "PRECURSOR CACHE · FROST KELP", title: "Cold store", text: "Ice water keeps a reactor's fuel quiet. The cache holds nickel and sealed sulfur. A note reads: only the Aegis plating or a warden hull can stand the black trench in the south-west." }
  };

  /* ------------------------------------------------------------ points of interest */
  X.SITES = [
    { id: "seabase1", kind: "seabase", name: "CAMP ALPHA", region: "plateau", x: 60, z: 9, yOff: 1.5, r: 5.6, log: "camp_alpha", bp: "builder" },
    { id: "seabase2", kind: "seabase", name: "CAMP BETA", region: "mushroom", x: -66, z: -57, yOff: 1.5, r: 5.6, log: "camp_beta", bp: "skiff" },
    { id: "seabase3", kind: "seabase", name: "CAMP GAMMA", region: "grandreef", x: 78, z: -70, yOff: 1.5, r: 5.6, log: "camp_gamma", bp: "rig" },
    { id: "vault", kind: "vault", name: "PRECURSOR VAULT", region: "lostriver", x: -20, z: -103, yOff: 3.2, r: 6.4, log: "vault_found" },
    { id: "bloom", kind: "bloom", name: "THE BLOOM", region: "lava", x: -74, z: -98, yOff: 1.2, r: 4.4, log: "bloom_found" },
    /* above the waves: six islands, one site each */
    { id: "pad", kind: "pad", name: "ROCKET PAD", region: "surface", x: 20, z: 102, yOff: 0.5, r: 5.2, surface: true },
    { id: "islesignal", kind: "relay", name: "SIGNAL ISLE RELAY", region: "isle_signal", x: -98, z: 96, yOff: 0.7, r: 4.8, surface: true, log: "relay_aligned" },
    { id: "islewreck", kind: "wreck", name: "VANTAGE BOW SALVAGE", region: "isle_wreck", x: -142, z: 26, yOff: 0.7, r: 4.8, surface: true, log: "wreck_found", bp: "seaglide2" },
    { id: "isletower", kind: "survey", name: "TOWER ROCK SURVEY MAST", region: "isle_tower", x: 132, z: -62, yOff: 0.7, r: 4.8, surface: true, log: "survey_found", bp: "suit2" },
    { id: "islegull", kind: "gull", name: "GULL ATOLL SUPPLY CRATE", region: "isle_gull", x: 128, z: 112, yOff: 0.7, r: 4.6, surface: true, log: "gull_log", bp: "tank2" },
    { id: "isleskerry", kind: "skerry", name: "PALE SKERRY CAIRN", region: "isle_skerry", x: 72, z: -140, yOff: 0.7, r: 4.4, surface: true, log: "skerry_log" },
    /* caches on the shelf and the deep Warden sites */
    { id: "cache_dunes", kind: "cache", name: "PRECURSOR CACHE · DUNES", region: "dunes", x: 88, z: 76, yOff: 1.2, r: 4.6, log: "cache_dunes", bp: "stasis" },
    { id: "cache_jelly", kind: "cache", name: "PRECURSOR CACHE · LANTERN", region: "jelly", x: -60, z: 56, yOff: 1.2, r: 4.6, log: "cache_jelly", bp: "thermals" },
    { id: "cache_coral", kind: "cache", name: "PRECURSOR CACHE · CORAL", region: "coralspires", x: 150, z: 20, yOff: 1.2, r: 4.6, log: "cache_coral", grant: { nickel: 2, ion: 1 } },
    { id: "cache_frost", kind: "cache", name: "PRECURSOR CACHE · FROST", region: "frostkelp", x: -20, z: -165, yOff: 1.2, r: 4.6, log: "cache_frost", grant: { nickel: 2, sulfur: 2 } },
    { id: "sunkenlab", kind: "lab", name: "WARDEN LAB", region: "sunken", x: 152, z: -152, yOff: 2.0, r: 6.0, log: "sunken_found", bp: "suit3", flag: "lab", need: "vault" },
    { id: "glassobs", kind: "lab", name: "WARDEN OBSERVATORY", region: "glassreef", x: 42, z: 165, yOff: 1.8, r: 5.8, log: "lens_found", flag: "lens", need: "lab" },
    { id: "whalecore", kind: "lab", name: "WARDEN REACTOR", region: "whalefall", x: -150, z: -80, yOff: 1.8, r: 5.8, log: "core_found", flag: "core", need: "lens" },
    { id: "abyssatlas", kind: "vault", name: "THE ATLAS", region: "abyssgate", x: -152, z: 148, yOff: 2.6, r: 6.4, log: "atlas_found", bp: "rocket", flag: "atlas" }
  ];
  X.site = function (id) {
    for (var i = 0; i < X.SITES.length; i++) if (X.SITES[i].id === id) return X.SITES[i];
    return null;
  };
  /* Ground height under a site: island land for surface sites, seabed otherwise. */
  X.siteGround = function (s) {
    if (s && s.surface && window.DDSurf && DDSurf.groundY) return DDSurf.groundY(s.x, s.z);
    return floorY(s.x, s.z);
  };
  X.siteY = function (s) { return X.siteGround(s) + (s.yOff || 0); };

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

    /* --- Coral Spires: towering coral pillars and fans --- */
    (function () {
      var r = reg("coralspires"); if (!r) return; var RND = rng(3909);
      var tones = [lin(0xff7a6a), lin(0xffa04a), lin(0xff6aa8), lin(0xffd27a)];
      for (var i = 0; i < cnt(22); i++) {
        var p = polar(r, 0.86, RND), x = p[0], z = p[1], fy = floorY(x, z), h = 3.2 + RND() * 7.5, w = 0.5 + RND() * 0.9, sw = (RND() - 0.5) * 1.4;
        var tc = tones[i % tones.length];
        R.addTube([[x, fy - 0.3, z], [x + sw * 0.3, fy + h * 0.45, z + sw * 0.2], [x + sw * 0.7, fy + h * 0.8, z], [x + sw, fy + h, z - 0.2]], [w, w * 0.82, w * 0.55, w * 0.2], 6, mixc(tc, lin(0x3a1e2a), 0.55), tc, mixc(tc, lin(0xfff0e0), 0.55), true);
        for (var b = 0; b < 3; b++) {
          var t = 0.35 + b * 0.2, ba = RND() * TAU, bl = w * (2.2 + RND() * 1.4);
          R.addTube([[x + sw * t, fy + h * t, z - 0.1 * t], [x + sw * t + Math.cos(ba) * bl * 0.6, fy + h * t + bl * 0.5, z + Math.sin(ba) * bl * 0.6], [x + sw * t + Math.cos(ba) * bl, fy + h * t + bl * 0.8, z + Math.sin(ba) * bl]], [w * 0.35, w * 0.26, w * 0.05], 5, tc, mixc(tc, lin(0xffe8c0), 0.35), lin(0xfff6e0), true);
        }
        Gl.addBlob(x + sw, fy + h + 0.15, z - 0.2, w * 0.42, w * 0.5, w * 0.42, lin(0xfff2d8), tc, 5, 3);
      }
    })();

    /* --- Frost Kelp: pale blue ribbons and ice shards --- */
    (function () {
      var r = reg("frostkelp"); if (!r) return; var RND = rng(4001);
      var dk = lin(0x24445e), md = lin(0x63b6d2), lt = lin(0xd8f8ff), ice = lin(0x9fd8f0);
      for (var i = 0; i < cnt(46); i++) {
        var p = polar(r, 0.92, RND), x = p[0], z = p[1], fy = floorY(x, z), h = 4 + RND() * 6.5, sway = (RND() - 0.5) * 1.4, a = RND() * TAU, prev = null;
        for (var s = 0; s <= 4; s++) {
          var t = s / 4, cx = x + Math.sin(t * 2.4 + a) * 0.45 * t + sway * t, cy = fy - 0.2 + t * h, cz = z + Math.cos(t * 2.1 + a) * 0.35 * t, ww = 0.28 * (1 - t * 0.6) + 0.035, sx = Math.cos(a) * ww, sz = Math.sin(a) * ww;
          var cc = mixc(mixc(dk, md, t), lt, t * t * 0.85), pL = [cx - sx, cy, cz - sz], pR = [cx + sx, cy, cz + sz];
          if (prev) R.quadC(prev[0], prev[1], pR, pL, prev[2], prev[2], cc, cc);
          prev = [pL, pR, cc];
        }
        if (RND() > 0.55) Gl.addBlob(x + sway, fy + h, z, 0.16, 0.22, 0.16, lin(0xf2feff), md, 5, 3);
      }
      for (var k = 0; k < cnt(14); k++) {
        var q = polar(r, 0.85, RND), qx = q[0], qz = q[1], qy = floorY(qx, qz), ch = 1.6 + RND() * 3.4;
        R.addTube([[qx, qy - 0.3, qz], [qx + 0.2, qy + ch * 0.55, qz - 0.1], [qx - 0.1, qy + ch, qz]], [0.5, 0.34, 0.06], 5, lin(0x3f6a86), ice, lin(0xf0fcff), true);
        Gl.addBlob(qx, qy + ch * 0.6, qz, 0.12, 0.24, 0.12, lin(0xffffff), ice, 5, 3);
      }
    })();

    /* --- Whalefall Basin: colossal ribs and a spine --- */
    (function () {
      var r = reg("whalefall"); if (!r) return; var RND = rng(4102);
      var bone = lin(0xdfe6da), boneD = lin(0x7e8f90);
      for (var k = 0; k < cnt(5); k++) {
        var p = polar(r, 0.72, RND), x = p[0], z = p[1], fy = floorY(x, z), a = RND() * TAU, len = 11 + RND() * 6, hh = 9 + RND() * 6;
        for (var rib = 0; rib < 6; rib++) {
          var off = (rib - 2.5) * 2.0, bx = x + Math.cos(a) * off, bz = z + Math.sin(a) * off;
          var pts = [[bx - Math.sin(a) * len * 0.5, fy - 0.5, bz + Math.cos(a) * len * 0.5], [bx - Math.sin(a) * len * 0.4, fy + hh * 0.8, bz + Math.cos(a) * len * 0.4], [bx, fy + hh, bz], [bx + Math.sin(a) * len * 0.4, fy + hh * 0.8, bz - Math.cos(a) * len * 0.4], [bx + Math.sin(a) * len * 0.5, fy - 0.5, bz - Math.cos(a) * len * 0.5]];
          R.addTube(pts, [0.62, 0.48, 0.36, 0.48, 0.62], 6, boneD, mixc(bone, boneD, 0.3), bone, true);
        }
        for (var v = 0; v < 5; v++) {
          var va = a + PI / 2, vo = (v - 2) * 2.1, vx = x + Math.cos(va) * vo, vz = z + Math.sin(va) * vo;
          R.addBlob(vx, fy + 0.35, vz, 1.0, 0.62, 0.9, mixc(bone, boneD, 0.35), boneD, 7, 4);
        }
      }
      for (var b = 0; b < cnt(16); b++) {
        var w = polar(r, 0.9, RND), wx = w[0], wz = w[1], wy = floorY(wx, wz) + 0.4 + RND() * 3.2;
        Gl.addBlob(wx, wy, wz, 0.09, 0.11, 0.09, lin(0xe4fff6), b % 2 ? lin(0x74ffd4) : lin(0x62efff), 4, 2);
      }
    })();

    /* --- Glass Reef: giant crystal blades and mirror fans --- */
    (function () {
      var r = reg("glassreef"); if (!r) return; var RND = rng(4203);
      var gDk = lin(0x1b4a7a), gMid = lin(0x55d6ff), gTip = lin(0xf4ffff), gVio = lin(0xb88cff);
      for (var i = 0; i < cnt(26); i++) {
        var p = polar(r, 0.86, RND), x = p[0], z = p[1], fy = floorY(x, z), h = 4 + RND() * 8, w = 0.45 + RND() * 0.8, lean = (RND() - 0.5) * 1.8;
        R.addTube([[x, fy - 0.4, z], [x + lean * 0.3, fy + h * 0.5, z + 0.2], [x + lean * 0.7, fy + h * 0.85, z], [x + lean, fy + h, z - 0.2]], [w, w * 0.78, w * 0.5, w * 0.04], 5, gDk, gVio, gMid, true);
        if (RND() > 0.4) Gl.addBlob(x + lean * 0.6, fy + h * 0.56, z, w * 0.28, w * 0.5, w * 0.28, gTip, gMid, 5, 3);
      }
      for (var f = 0; f < cnt(14); f++) {
        var q = polar(r, 0.84, RND), qx = q[0], qz = q[1], qy = floorY(qx, qz), n = 6, a = RND() * TAU;
        for (var k = 0; k < n; k++) {
          var ka = a + (k - n / 2) * 0.24, len = 2.2 + RND() * 2.6;
          R.addTube([[qx, qy - 0.2, qz], [qx + Math.cos(ka) * len * 0.5, qy + len * 0.7, qz + Math.sin(ka) * len * 0.5], [qx + Math.cos(ka) * len, qy + len, qz + Math.sin(ka) * len]], [0.1, 0.09, 0.02], 4, gDk, gMid, gTip, true);
        }
        Gl.addBlob(qx, qy + 1.3, qz, 0.24, 0.3, 0.24, gTip, gMid, 6, 3);
      }
      for (var s = 0; s < cnt(24); s++) {
        var w2 = polar(r, 0.9, RND), wx = w2[0], wz = w2[1];
        Gl.addBlob(wx, floorY(wx, wz) + 0.8 + RND() * 4, wz, 0.07, 0.1, 0.07, gTip, s % 2 ? gMid : gVio, 4, 2);
      }
    })();

    /* --- Sunken City: broken halls, columns and rune walls --- */
    (function () {
      var r = reg("sunken"); if (!r) return; var RND = rng(4304);
      var dk = lin(0x1a2c44), md = lin(0x3c5a74), lt = lin(0x86a8bc), rune = lin(0x6ff6ff), hot = lin(0xf2ffff), amberR = lin(0xffc66a);
      for (var h = 0; h < cnt(7); h++) {
        var p = polar(r, 0.66, RND), x = p[0], z = p[1], fy = floorY(x, z), a = RND() * TAU;
        R.addBlob(x, fy + 0.45, z, 4.2, 0.5, 5.6, md, dk, 10, 4);
        for (var c = -1; c <= 1; c += 2) for (var k = 0; k < 3; k++) {
          var oy = -3.6 + k * 3.6, cx = x + Math.cos(a) * oy + Math.cos(a + PI / 2) * c * 3.3, cz = z + Math.sin(a) * oy + Math.sin(a + PI / 2) * c * 3.3;
          var ch = k === 1 ? 2.2 + RND() * 2.4 : 5.5 + RND() * 2.5;
          R.addTube([[cx, fy + 0.6, cz], [cx + (RND() - 0.5) * 0.3, fy + 0.6 + ch * 0.55, cz], [cx + (RND() - 0.5) * 0.6, fy + 0.6 + ch, cz]], [0.62, 0.5, 0.42], 6, dk, md, lt, true);
          R.addBlob(cx, fy + 0.85, cz, 0.9, 0.26, 0.9, md, dk, 8, 2);
          if (k === 1 && RND() > 0.35) Gl.addBlob(cx, fy + 0.6 + ch + 0.2, cz, 0.22, 0.3, 0.22, hot, rune, 5, 3);
          for (var rr = 0; rr < 2; rr++) Gl.addBlob(cx + Math.cos(a + PI / 2) * c * 0.46, fy + 1.8 + rr * 1.5, cz + Math.sin(a + PI / 2) * c * 0.46, 0.08, 0.2, 0.08, hot, rr ? rune : amberR, 4, 2);
        }
        if (RND() > 0.4) R.addBlob(x + Math.cos(a) * 2.6, fy + 0.95, z + Math.sin(a) * 2.6, 0.7, 0.42, 3.4, lt, md, 7, 3);
        R.addTube([[x, fy + 0.8, z], [x, fy + 3.4, z], [x, fy + 5.2, z]], [0.56, 0.42, 0.1], 5, dk, md, rune, true);
        Gl.addBlob(x, fy + 3.9, z + 0.34, 0.12, 0.42, 0.08, hot, rune, 5, 3);
      }
      for (var s = 0; s < cnt(30); s++) {
        var w = polar(r, 0.9, RND), wx = w[0], wz = w[1];
        Gl.addBlob(wx, floorY(wx, wz) + 1 + RND() * 5, wz, 0.08, 0.12, 0.08, hot, s % 3 === 0 ? amberR : rune, 4, 2);
      }
    })();

    /* --- Abyss Gate: a black arch with burning veins --- */
    (function () {
      var r = reg("abyssgate"); if (!r) return; var RND = rng(4405);
      var dk = lin(0x140f24), md = lin(0x2e2448), lt = lin(0x6a5a94), vio = lin(0xb06cff), hot = lin(0xffb86a), red = lin(0xff5a4a);
      for (var s = -1; s <= 1; s += 2) {
        var px = r.x + s * 15, pz = r.z - 2, pfy = floorY(px, pz);
        R.addTube([[px, pfy - 0.5, pz], [px - s * 1.5, pfy + 24, pz + 2], [px - s * 4.2, pfy + 52, pz + 4], [px - s * 6.5, pfy + 74, pz + 5]], [3.4, 2.6, 1.7, 0.6], 8, dk, md, lt, true);
        R.addTube([[px - s * 0.4, pfy + 6, pz - 2.4], [px - s * 1.2, pfy + 30, pz - 1], [px - s * 2.6, pfy + 52, pz + 0.6]], [1.0, 0.8, 0.4], 6, dk, md, lt, true);
        for (var k = 0; k < 9; k++) {
          var t = 0.08 + k * 0.1, vx = px - s * (0.4 + t * 6.2), vy = pfy + 2 + t * 70, vz = pz + 0.2 + t * 4.6;
          Gl.addBlob(vx, vy, vz - 0.8, 0.22, 0.6, 0.16, hot, k % 2 ? red : vio, 5, 3);
        }
      }
      var topY = floorY(r.x, r.z) + 74;
      R.addBlob(r.x, topY, r.z + 5.5, 6.2, 5.6, 2.8, md, dk, 12, 5);
      for (var m = 0; m < 12; m++) {
        var ma = m / 12 * TAU;
        Gl.addBlob(r.x + Math.cos(ma) * 5.6, topY + Math.sin(ma) * 5.0, r.z + 6.8, 0.34, 0.34, 0.2, hot, m % 2 ? vio : red, 5, 3);
      }
      Gl.addBlob(r.x, topY, r.z + 7.4, 2.6, 2.2, 0.3, vio, red, 8, 4);
      for (var b = 0; b < cnt(16); b++) {
        var q = polar(r, 0.84, RND), qx = q[0], qz = q[1], fy = floorY(qx, qz), rr = 1 + RND() * 2.4;
        R.addBlob(qx, fy + rr * 0.3, qz, rr * 1.3, rr * 0.7, rr, md, dk, 7, 4);
        if (RND() > 0.5) Gl.addBlob(qx, fy + rr * 0.75, qz, 0.16, 0.2, 0.16, hot, vio, 4, 2);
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
    var padY = X.siteGround(site);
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
  /* A weathered landing plinth, terminal and landmark on each island. */
  function buildIsleSite(site) {
    var C = palette(), S = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    S.addBlob(0, 0.12, 0, 1.9, 0.16, 1.9, C.steel, C.dark, 10, 3);
    S.addTube([[0, 0.2, 0], [0, 1.05, 0]], [0.32, 0.24], 7, C.steelD, C.steel, C.steel, false);
    S.addBlob(0, 1.24, 0.04, 0.56, 0.38, 0.38, C.cream, C.steelD, 8, 4);
    Gl.addBlob(0, 1.36, 0.36, 0.4, 0.22, 0.08, C.mint, C.cyan, 6, 3);
    S.addTube([[-1.25, 0.1, -0.9], [-1.3, 1.8, -0.94], [-1.34, 3.4, -0.98]], [0.1, 0.075, 0.045], 5, C.steelD, C.steel, C.gold, true);
    Gl.addBlob(-1.34, 3.5, -0.98, 0.2, 0.22, 0.2, C.amber, C.red, 5, 3);
    if (site.kind === "gull") {
      S.addBlob(1.15, 0.55, 0.5, 0.85, 0.6, 0.7, C.gold, C.steelD, 8, 4);
      S.addBlob(1.15, 0.9, 0.5, 0.88, 0.14, 0.72, C.steel, C.steelD, 8, 2);
      S.addBlob(-0.4, 0.35, 1.2, 0.62, 0.26, 0.46, lin(0x8a6a4a), lin(0x4f3826), 7, 3);
      S.addBlob(1.15, 1.22, 0.5, 0.28, 0.24, 0.28, C.cream, C.creamD, 6, 3);
      Gl.addBlob(1.15, 0.68, 1.18, 0.3, 0.08, 0.1, C.mint, C.cyan, 6, 2);
    } else if (site.kind === "relay") {
      S.addTube([[0.9, 0.2, -0.6], [0.95, 2.6, -0.64], [1.0, 5.2, -0.66]], [0.16, 0.11, 0.06], 6, C.steelD, C.steel, C.gold, true);
      for (var k = 0; k < 4; k++) Gl.addBlob(0.97, 1.1 + k * 1.05, -0.66, 0.14, 0.14, 0.14, C.amber, C.red, 5, 3);
      Gl.addBlob(1.0, 5.35, -0.66, 0.22, 0.22, 0.22, C.cyan, C.mint, 5, 3);
      S.addBlob(1.0, 4.7, -0.2, 1.25, 0.14, 0.85, C.navy, C.steelD, 8, 3);
    } else if (site.kind === "wreck") {
      S.addBlob(1.2, 0.85, -0.4, 1.5, 0.1, 1.0, C.steel, C.steelD, 8, 3);
      S.addBlob(1.35, 0.95, -0.35, 0.6, 0.08, 0.5, C.red, C.steelD, 7, 3);
      S.addTube([[1.3, 0.4, -0.4], [1.75, 1.6, -0.8]], [0.09, 0.07], 5, C.steelD, C.steel, C.steel, false);
      S.addBlob(-0.9, 0.42, 0.9, 0.55, 0.34, 0.45, C.steelD, C.dark, 7, 3);
    } else if (site.kind === "survey") {
      for (var t = 0; t < 3; t++) { var ta = t / 3 * TAU + 0.4; S.addTube([[Math.cos(ta) * 1.1, 0.15, Math.sin(ta) * 1.1], [0, 1.55, 0]], [0.09, 0.07], 5, C.steelD, C.steel, C.steel, false); }
      S.addTube([[0, 1.55, 0], [0.25, 1.95, 0], [0.5, 2.25, 0]], [0.16, 0.2, 0.12], 7, C.steelD, C.steel, C.gold, true);
      Gl.addBlob(0.56, 2.3, 0, 0.14, 0.14, 0.14, C.cyan, C.mint, 5, 3);
      S.addBlob(-1.1, 0.4, 0.8, 0.6, 0.3, 0.5, C.navy, C.steelD, 7, 3);
    } else if (site.kind === "skerry") {
      var st1 = lin(0x8f9aa2), st2 = lin(0x3c4854);
      S.addBlob(1.15, 0.4, 0.3, 0.8, 0.42, 0.75, st1, st2, 8, 4);
      S.addBlob(1.1, 0.92, 0.25, 0.6, 0.36, 0.58, st1, st2, 7, 4);
      S.addBlob(1.05, 1.32, 0.3, 0.42, 0.3, 0.4, st1, st2, 7, 3);
      S.addBlob(1.02, 1.62, 0.28, 0.3, 0.22, 0.28, st1, st2, 6, 3);
      Gl.addBlob(1.02, 1.9, 0.28, 0.15, 0.17, 0.15, lin(0xffd6fa), lin(0xff6ae0), 5, 3);
      S.addTube([[-1.0, 0.2, 0.6], [-1.02, 1.3, 0.62], [-1.04, 2.2, 0.66]], [0.07, 0.055, 0.03], 5, C.steelD, C.steel, lin(0x8f9aa2), true);
      Gl.addBlob(-1.04, 2.26, 0.66, 0.1, 0.12, 0.1, lin(0xfff2d0), C.amber, 5, 3);
    }
    var g = meshPair(S, Gl, 0x081826, 0.5);
    g.position.set(site.x, X.siteGround(site), site.z);
    g.rotation.y = (site.x * 0.37 + site.z * 0.11) % 1.2 - 0.6;
    g.userData.site = site.id;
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
    g.userData.skyWreck = true;
    scene.add(g);
    return g;
  };

  /* ------------------------------------------------------------ buildable base pieces */
  X.BASE_TYPES = [
    { id: "room", name: "Habitat Room", cost: { scrap: 3, quartz: 2, copper: 2 }, desc: "A dry room on the seabed. Sets your respawn point." },
    { id: "fab", name: "Fabricator Bay", cost: { scrap: 2, quartz: 1, copper: 1 }, desc: "A second fabricator you can use anywhere." },
    { id: "garden", name: "Aqua Garden", cost: { kelp: 2, bio: 1, scrap: 1 }, desc: "Grows one Ration Pack every 25 seconds." },
    { id: "med", name: "Med Station", cost: { bio: 2, quartz: 1, copper: 1 }, desc: "Heals you to full when you use it." },
    { id: "scanner", name: "Scanner Array", cost: { scrap: 2, quartz: 3, copper: 2 }, bp: "scanner", desc: "Pings uncollected blueprint fragments within 45 m and marks them on your compass." },
    { id: "purifier", name: "Water Purifier", cost: { scrap: 2, quartz: 2, fiber: 2 }, desc: "Fills a Filtered Water about every 40 seconds while you dive." },
    { id: "dock", name: "Vehicle Dock", cost: { scrap: 4, nickel: 2, copper: 2 }, desc: "Repairs and recharges a parked vehicle within 8 m." }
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
    } else if (type === "scanner") {
      /* scanner array: mast with a rotating-looking dish and a mint beacon */
      S.addBlob(0, 0.22, 0, 1.2, 0.28, 1.2, C.steelD, C.dark, 9, 3);
      S.addTube([[0, 0.3, 0], [0, 1.5, 0], [0, 2.35, 0]], [0.24, 0.17, 0.12], 8, C.steelD, C.steel, C.steel, false);
      S.addBlob(0, 2.5, 0.12, 0.95, 0.34, 0.95, C.cream, C.steelD, 10, 4);
      S.addBlob(0, 2.62, 0.12, 0.7, 0.2, 0.7, C.steel, C.steelD, 10, 3);
      S.addTube([[0, 2.72, 0.12], [0, 3.15, 0.12], [0, 3.3, 0.12]], [0.06, 0.05, 0.08], 6, C.steelD, C.steel, C.mint, true);
      Gl.addBlob(0, 3.38, 0.12, 0.15, 0.15, 0.15, C.mint, C.cyan, 6, 3);
      Gl.addBlob(0, 2.5, 0.94, 0.4, 0.08, 0.1, C.mint, C.cyan, 6, 2);
      for (var sb = 0; sb < 4; sb++) { var sa = sb / 4 * TAU + 0.5; S.addTube([[Math.cos(sa) * 0.9, 0.28, Math.sin(sa) * 0.9], [Math.cos(sa) * 0.9, 0.7, Math.sin(sa) * 0.9]], [0.07, 0.05], 5, C.steelD, C.steel, C.mint, true); }
    } else if (type === "purifier") {
      S.addBlob(0, 0.22, 0, 1.05, 0.28, 0.95, C.steelD, C.dark, 9, 3);
      S.addTube([[0, 0.3, 0], [0, 1.35, 0]], [0.38, 0.3], 8, C.steelD, C.steel, C.steel, false);
      S.addBlob(0, 1.55, 0, 0.72, 0.5, 0.6, C.cream, C.steelD, 9, 5);
      S.addBlob(0, 1.98, 0, 0.34, 0.22, 0.34, C.navy, C.steelD, 7, 3);
      Gl.addBlob(0, 1.74, 0.55, 0.44, 0.26, 0.08, C.cyan, C.mint, 6, 3);
      S.addTube([[0.54, 0.4, 0.2], [0.54, 1.2, 0.2], [0.34, 1.52, 0.2]], [0.09, 0.075, 0.05], 5, C.steelD, C.steel, C.cyan, true);
      Gl.addBlob(0.34, 1.6, 0.2, 0.08, 0.12, 0.08, lin(0xf2ffff), C.cyan, 5, 2);
    } else if (type === "dock") {
      S.addBlob(0, 0.2, 0, 1.7, 0.26, 1.7, C.navy, C.dark, 10, 3);
      for (var d = 0; d < 2; d++) S.addTube([[d ? 1.25 : -1.25, 0.25, -0.9], [d ? 1.25 : -1.25, 1.75, -0.9], [d ? 1.05 : -1.05, 2.15, -0.9]], [0.2, 0.16, 0.09], 6, C.steelD, C.steel, C.gold, true);
      S.addTube([[0, 0.3, -1.3], [0, 1.5, -1.3]], [0.26, 0.2], 7, C.steelD, C.steel, C.steel, false);
      S.addBlob(0, 1.72, -1.28, 0.58, 0.36, 0.3, C.cream, C.steelD, 8, 4);
      Gl.addBlob(0, 1.82, -1.0, 0.44, 0.2, 0.08, C.mint, C.cyan, 6, 3);
      Gl.addBlob(-1.12, 2.24, -0.9, 0.12, 0.12, 0.12, C.amber, C.red, 5, 2);
      Gl.addBlob(1.12, 2.24, -0.9, 0.12, 0.12, 0.12, C.amber, C.red, 5, 2);
      S.addBlob(0, 0.42, 0, 1.15, 0.06, 1.15, C.steel, C.steelD, 10, 2);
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
    } else if (kind === "rig") {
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
    } else {
      /* Goliath mobile base: long armoured hull, bow glass bubble, side pontoons and a conning tower. Forward is -z. */
      var hullD = lin(0x24384c), hullM = lin(0x3f617a), hullL = lin(0x7fa3b8), trim = lin(0xffb85c), trimD = lin(0xb86f24), glass = lin(0x62efff), glassD = lin(0x123e5a), dark = lin(0x14202c);
      S.addTube([[0, 0.2, 2.9], [0, 0.3, 1.6], [0, 0.36, 0.2], [0, 0.3, -1.3], [0, 0.16, -2.5], [0, 0.02, -3.1]], [0.5, 1.02, 1.22, 1.12, 0.82, 0.36], 12, hullD, hullM, hullL, true);
      S.addTube([[0, -0.62, 2.2], [0, -0.7, 0.2], [0, -0.6, -1.9]], [0.5, 0.72, 0.46], 9, dark, hullD, hullM, true);
      S.addBlob(0, 0.72, -1.85, 0.78, 0.66, 0.95, glass, glassD, 10, 6);
      Gl.addBlob(0, 0.76, -1.9, 0.6, 0.5, 0.76, lin(0xc8fbff), glass, 9, 4);
      S.addTube([[0, 0.95, -1.28], [0, 1.14, -1.78], [0, 0.92, -2.42]], [0.86, 0.8, 0.42], 9, hullM, hullL, trim, true);
      S.addTube([[0, 0.12, -1.34], [0, 0.02, -1.95], [0, 0.1, -2.62]], [0.9, 0.86, 0.4], 9, hullD, hullM, trimD, true);
      for (var gs = -1; gs <= 1; gs += 2) {
        S.addTube([[gs * 1.28, 0.05, 1.9], [gs * 1.42, 0.12, 0.4], [gs * 1.38, 0.14, -1.1], [gs * 1.1, 0.14, -1.95]], [0.34, 0.5, 0.46, 0.22], 9, hullD, hullM, hullL, true);
        S.addTube([[gs * 0.96, 0.26, 0.9], [gs * 1.42, 0.14, 0.4]], [0.2, 0.16], 6, hullD, hullM, hullL, false);
        S.addTube([[gs * 0.96, 0.26, -0.9], [gs * 1.38, 0.14, -1.1]], [0.2, 0.16], 6, hullD, hullM, hullL, false);
        S.addTube([[gs * 1.28, 0.05, 2.1], [gs * 1.28, 0.05, 2.7]], [0.34, 0.28], 8, trim, trimD, trim, false);
        Gl.addBlob(gs * 1.28, 0.05, 2.73, 0.22, 0.22, 0.07, lin(0xfff2c0), trim, 7, 3);
        Gl.addBlob(gs * 0.86, 0.42, -2.74, 0.2, 0.14, 0.08, lin(0xffffff), lin(0xfff0b0), 6, 3);
        S.addTube([[gs * 1.02, 1.0, 1.4], [gs * 1.12, 1.0, 0.2]], [0.07, 0.07], 5, hullD, hullL, trim, false);
      }
      S.addTube([[0, 1.3, 0.55], [0, 1.86, 0.5], [0, 1.98, 0.42]], [0.7, 0.52, 0.32], 9, hullM, hullL, trim, true);
      S.addTube([[0, 1.95, 0.5], [0.06, 2.7, 0.56], [0.14, 3.25, 0.6]], [0.07, 0.055, 0.03], 5, hullD, hullL, trim, true);
      Gl.addBlob(0.15, 3.3, 0.6, 0.13, 0.13, 0.13, trim, lin(0xff6a3c), 5, 3);
      Gl.addBlob(0, 1.36, 0.15, 0.28, 0.06, 0.7, lin(0xc8fbff), glass, 7, 3);
      S.addTube([[0, 1.02, 1.6], [0, 1.86, 2.2], [0, 1.9, 2.75]], [0.2, 0.12, 0.045], 6, hullM, hullL, trim, true);
      Gl.addBlob(0, 1.94, 2.78, 0.1, 0.1, 0.1, trim, lin(0xff5a3c), 5, 2);
      S.addBlob(0, -0.92, 0.4, 0.62, 0.16, 0.9, hullD, dark, 8, 3);
      Gl.addBlob(0, -1.0, 0.4, 0.36, 0.05, 0.56, lin(0xc8fbff), glass, 6, 2);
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
      else if (s.kind === "cache" || s.kind === "lab") g = buildCache(s);
      else if (s.kind === "relay" || s.kind === "wreck" || s.kind === "survey" || s.kind === "gull" || s.kind === "skerry") g = buildIsleSite(s);
      if (g) { out.root.add(g); out.sites[s.id] = g; }
    });
    out.extras = X.buildExtras(scene, out.root);
    var pad = X.site("pad");
    var rp = buildRocketParts();
    var rocket = new T.Group();
    rocket.add(rp.stages.drive); rocket.add(rp.stages.fuel); rocket.add(rp.stages.hull); rocket.add(rp.stages.guidance);
    rocket.add(rp.flame);
    rocket.position.set(pad.x, X.siteY(pad), pad.z);
    out.root.add(rocket);
    out.rocket = rocket; out.rocketStages = rp.stages; out.rocketFlame = rp.flame; out.rocketFlameMat = rp.flameMat;
    X.setRocketStage(out, 0);
    out.ship = X.buildShipwreck(scene);
    return out;
  };


  /* ============================================================ precursor caches, scan fragments,
     loose salvage, Snapfin burrows, beacons and the habitat interior */
  function buildCache(site) {
    var S = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    var dk = lin(0x1a2c40), md = lin(0x35566f), lt = lin(0x8fc0d8), rune = lin(0xffd27a), hot = lin(0xfff6dc), violet = lin(0xb48cff);
    /* low circular plinth */
    S.addBlob(0, 0.22, 0, 3.1, 0.5, 3.1, dk, lin(0x0a1018), 12, 4);
    S.addBlob(0, 0.62, 0, 2.2, 0.3, 2.2, md, dk, 12, 4);
    /* three stubby pylons leaning in to cradle a relay orb */
    for (var k = 0; k < 3; k++) {
      var a = k / 3 * TAU + 0.5, px = Math.cos(a) * 2.0, pz = Math.sin(a) * 2.0;
      S.addTube([[px, 0.4, pz], [px * 0.92, 1.7, pz * 0.92], [px * 0.62, 2.95, pz * 0.62], [px * 0.34, 3.55, pz * 0.34]], [0.46, 0.38, 0.26, 0.12], 7, dk, md, lt, true);
      for (var r = 0; r < 3; r++) { var t = 0.25 + r * 0.22; Gl.addBlob(lerp(px, px * 0.34, t), lerp(0.4, 3.55, t), lerp(pz, pz * 0.34, t), 0.07, 0.14, 0.07, hot, rune, 5, 2); }
    }
    S.addBlob(0, 2.75, 0, 0.72, 0.72, 0.72, lt, md, 9, 5);
    Gl.addBlob(0, 2.75, 0, 0.5, 0.5, 0.5, hot, rune, 9, 5);
    Gl.addBlob(0, 2.75, 0.5, 0.24, 0.24, 0.14, hot, violet, 6, 3);
    /* terminal pedestal facing the open shelf */
    S.addTube([[0, 0.35, 3.0], [0, 1.35, 3.0]], [0.36, 0.26], 7, dk, md, lt, false);
    S.addBlob(0, 1.6, 3.02, 0.62, 0.4, 0.34, md, dk, 8, 4);
    Gl.addBlob(0, 1.72, 3.3, 0.42, 0.22, 0.08, hot, rune, 6, 3);
    for (var st = 0; st < 3; st++) S.addBlob(0, 0.1 + st * 0.2, 4.25 - st * 0.38, 1.25, 0.11, 0.3, st === 2 ? md : dk, dk, 8, 2);
    var g = meshPair(S, Gl, 0x081826, 0.55);
    g.position.set(site.x, floorY(site.x, site.z), site.z);
    return g;
  }
  X.buildCache = buildCache;

  /* Blueprint fragments: broken Precursor scanner pieces half-buried on the shelf. */
  X.FRAGMENTS = [
    { id: "frag-beacon-1", bp: "beacon", label: "Salvage Fragment", x: 7.5, z: 14.5, yOff: 1.2 },
    { id: "frag-beacon-2", bp: "beacon", label: "Salvage Fragment", x: -36, z: -25, yOff: 1.2 },
    { id: "frag-scanner-1", bp: "scanner", label: "Scanner Fragment", x: -30, z: -10, yOff: 1.2 },
    { id: "frag-scanner-2", bp: "scanner", label: "Scanner Fragment", x: -15, z: -4, yOff: 1.2 },
    { id: "frag-goliath-1", bp: "goliath", label: "Hull Fragment", x: 65, z: -68, yOff: 1.3 },
    { id: "frag-goliath-2", bp: "goliath", label: "Hull Fragment", x: -65, z: -63, yOff: 1.3 },
    { id: "frag-goliath-3", bp: "goliath", label: "Hull Fragment", x: 82, z: 68, yOff: 1.3 }
  ];
  /* Loose shiny salvage that Cinder Stalkers like to snatch. */
  X.LOOSE = [
    { id: "loose-1", x: -12, z: 68, yOff: 0.6 }, { id: "loose-2", x: 2, z: 78, yOff: 0.6 }, { id: "loose-3", x: 28, z: 84, yOff: 0.6 },
    { id: "loose-4", x: -24, z: 70, yOff: 0.6 }, { id: "loose-5", x: -30, z: -6, yOff: 0.6 }, { id: "loose-6", x: 22, z: 80, yOff: 0.6 }
  ];
  /* Snapfin burrows: harmless pods that spit an angry fish when you swim too close. */
  X.NESTS = [
    { id: "nest-1", x: -24, z: -16 }, { id: "nest-2", x: -34, z: -4 }, { id: "nest-3", x: 8, z: 76 },
    { id: "nest-4", x: 24, z: 88 }, { id: "nest-5", x: 70, z: 64 }, { id: "nest-6", x: 44, z: -44 }
  ];

  function fragmentMesh() {
    var S2 = new G.GeoBuilder(), G2 = new G.GeoBuilder();
    var dk = lin(0x1c3448), md = lin(0x3f6a86), lt = lin(0x8fd3ea), hot = lin(0x9ffcff), mint = lin(0x74ffd4);
    function arc(a0, a1, cy) {
      var prev = null;
      for (var a = a0; a <= a1 + 0.001; a += 0.24) {
        var p = [Math.cos(a) * 0.36, cy + Math.sin(a) * 0.36, 0];
        if (prev) S2.addTube([prev, p], [0.075, 0.075], 5, md, lt, hot, false);
        prev = p;
      }
    }
    arc(0.25, 2.6, 0.02); arc(3.5, 4.7, -0.04);
    S2.addBlob(0, 0, 0, 0.24, 0.3, 0.15, lt, dk, 8, 4);
    G2.addBlob(0, 0, 0.03, 0.11, 0.16, 0.1, hot, mint, 6, 3);
    S2.addTube([[-0.22, -0.36, 0.02], [0.2, -0.42, 0.04]], [0.055, 0.03], 5, dk, md, hot, true);
    return meshPair(S2, G2, 0x082430, 0.7);
  }
  function looseMesh() {
    var C = palette(), S2 = new G.GeoBuilder(), G2 = new G.GeoBuilder();
    S2.addBlob(0, 0, 0, 0.36, 0.24, 0.3, C.steel, C.steelD, 8, 4);
    S2.addBlob(0.2, 0.12, 0.08, 0.24, 0.15, 0.22, C.gold, C.steelD, 7, 3);
    S2.addTube([[-0.28, -0.06, 0.16], [0.26, 0.08, -0.14]], [0.065, 0.05], 5, C.steelD, C.steel, C.gold, false);
    S2.addBlob(-0.16, 0.14, -0.12, 0.16, 0.12, 0.14, C.cream, C.steelD, 6, 3);
    G2.addBlob(0.06, 0.21, 0.05, 0.13, 0.05, 0.13, lin(0xffffff), C.gold, 5, 2);
    return meshPair(S2, G2, 0x0a1826, 0.65);
  }
  function nestPodMesh() {
    var S2 = new G.GeoBuilder(), G2 = new G.GeoBuilder();
    var podD = lin(0x2a1a22), podM = lin(0x6a3a3c), rim = lin(0xff7a4a), hot = lin(0xffd08a);
    S2.addBlob(0, 0.25, 0, 0.78, 0.5, 0.78, podM, podD, 9, 4);
    S2.addTube([[0, 0.5, 0], [0.05, 1.05, 0.04], [0.02, 1.32, 0]], [0.44, 0.27, 0.16], 8, podM, podD, rim, true);
    for (var i = 0; i < 5; i++) {
      var a = i / 5 * TAU + 0.3;
      S2.addTube([[Math.cos(a) * 0.42, 0.14, Math.sin(a) * 0.42], [Math.cos(a) * 0.86, 0.58, Math.sin(a) * 0.86]], [0.09, 0.03], 5, podD, podM, rim, true);
    }
    G2.addBlob(0.02, 1.2, 0.02, 0.21, 0.12, 0.21, hot, rim, 6, 3);
    G2.addBlob(0, 0.74, 0, 0.3, 0.06, 0.3, rim, hot, 7, 2);
    return meshPair(S2, G2, 0x220c10, 0.65);
  }
  function snapfinMesh() {
    var S2 = new G.GeoBuilder(), G2 = new G.GeoBuilder();
    var hot = lin(0xff9a3c), dk = lin(0xb83a1e), tip = lin(0xffe07a);
    S2.addBlob(0, 0, 0, 0.3, 0.26, 0.42, hot, dk, 9, 5);
    for (var s = -1; s <= 1; s += 2) {
      S2.addTube([[s * 0.2, 0.14, 0.02], [s * 0.44, 0.4, 0.12], [s * 0.36, 0.56, 0.28]], [0.08, 0.055, 0.02], 5, dk, hot, tip, true);
      S2.addTube([[s * 0.2, -0.1, 0.06], [s * 0.42, -0.3, 0.2], [s * 0.34, -0.42, 0.36]], [0.07, 0.05, 0.02], 5, dk, hot, tip, true);
      G2.addBlob(s * 0.15, 0.09, -0.31, 0.065, 0.065, 0.045, lin(0xfff6c0), lin(0xffd24a), 5, 2);
    }
    S2.addTube([[0, 0.05, 0.36], [0, 0.14, 0.7], [0, 0.02, 0.96]], [0.16, 0.22, 0.04], 6, hot, lin(0xff7a2a), tip, true);
    G2.addBlob(0, -0.08, -0.2, 0.2, 0.12, 0.2, lin(0xfff0a0), lin(0xff7a2a), 6, 3);
    return meshPair(S2, G2, 0x3a1206, 0.8);
  }
  X.buildBeaconMesh = function () {
    var C = palette(), S2 = new G.GeoBuilder(), G2 = new G.GeoBuilder();
    S2.addBlob(0, 0.06, 0, 0.36, 0.1, 0.36, C.steelD, C.dark, 8, 3);
    S2.addTube([[0, 0.12, 0], [0, 0.86, 0]], [0.085, 0.06], 6, C.steelD, C.steel, C.gold, true);
    S2.addBlob(0, 0.92, 0, 0.16, 0.1, 0.16, C.steel, C.steelD, 7, 3);
    G2.addBlob(0, 1.06, 0, 0.19, 0.2, 0.19, lin(0xfff6d0), C.amber, 7, 4);
    G2.addBlob(0, 1.34, 0, 0.07, 0.1, 0.07, lin(0xffffff), C.amber, 5, 2);
    return meshPair(S2, G2, 0x0a1826, 0.6);
  };
  /* Gatherable island pickups: beach fibre, scrap and a few rich finds. */
  X.SURF_NODES = [
    { id: "surf-launch-1", res: "fiber", x: 12, z: 98 }, { id: "surf-launch-2", res: "fiber", x: 27, z: 109 }, { id: "surf-launch-3", res: "scrap", x: 25, z: 97 },
    { id: "surf-signal-1", res: "fiber", x: -106, z: 90 }, { id: "surf-signal-2", res: "fiber", x: -90, z: 102 }, { id: "surf-signal-3", res: "quartz", x: -103, z: 103 },
    { id: "surf-wreck-1", res: "fiber", x: -148, z: 20 }, { id: "surf-wreck-2", res: "scrap", x: -136, z: 32 }, { id: "surf-wreck-3", res: "fiber", x: -140, z: 20 },
    { id: "surf-tower-1", res: "fiber", x: 126, z: -57 }, { id: "surf-tower-2", res: "quartz", x: 137, z: -67 },
    { id: "surf-gull-1", res: "fiber", x: 122, z: 107 }, { id: "surf-gull-2", res: "fiber", x: 134, z: 116 }, { id: "surf-gull-3", res: "kelp", x: 131, z: 106 },
    { id: "surf-skerry-1", res: "fiber", x: 68, z: -136 }, { id: "surf-skerry-2", res: "ion", x: 77, z: -143 }, { id: "surf-skerry-3", res: "nickel", x: 66, z: -144 }
  ];
  X.PICK_LABEL = { fiber: "Beach Fiber", scrap: "Scrap", quartz: "Quartz", kelp: "Kelp Fiber", ion: "Ion Cell", nickel: "Nickel Ore" };
  function pickupMesh(res) {
    var S2 = new G.GeoBuilder(), G2 = new G.GeoBuilder();
    if (res === "fiber") {
      var dk = lin(0x2f5a26), md = lin(0x74b84a), lt = lin(0xe4f28a), gold = lin(0xffd477);
      for (var i = 0; i < 6; i++) {
        var a = i / 6 * TAU + 0.3, lean = 0.22 + (i % 3) * 0.1, h = 0.55 + (i % 2) * 0.28;
        S2.addTube([[0, -0.35, 0], [Math.cos(a) * lean * 0.5, -0.35 + h * 0.55, Math.sin(a) * lean * 0.5], [Math.cos(a) * lean, -0.35 + h, Math.sin(a) * lean]], [0.06, 0.045, 0.012], 4, dk, md, lt, true);
      }
      S2.addBlob(0, -0.32, 0, 0.22, 0.1, 0.2, gold, lin(0x9c6b3a), 6, 3);
      G2.addBlob(0, -0.14, 0, 0.1, 0.12, 0.1, lin(0xfffbe0), gold, 5, 2);
    } else if (res === "scrap") {
      var st = lin(0x7d909e), teal = lin(0x39a6a3), rust = lin(0xc26338), gld = lin(0xffbe62);
      S2.addBlob(-0.06, -0.08, 0, 0.3, 0.2, 0.26, st, lin(0x2a3948), 7, 4);
      S2.addBlob(0.12, -0.2, 0.05, 0.22, 0.14, 0.2, gld, rust, 6, 3);
      S2.addTube([[-0.28, -0.2, 0.14], [0.2, 0.02, -0.12]], [0.05, 0.04], 5, st, teal, gld, false);
      G2.addBlob(0.04, 0.06, 0.02, 0.08, 0.05, 0.08, lin(0xffffff), gld, 5, 2);
    } else if (res === "quartz") {
      S2.addBlob(0, -0.3, 0, 0.26, 0.14, 0.24, lin(0x44556a), lin(0x1f2d3d), 6, 3);
      S2.addTube([[0, -0.24, 0], [0.02, 0.16, 0.02], [0.05, 0.42, 0.02]], [0.13, 0.11, 0.02], 5, lin(0x177c9e), lin(0x55d5ee), lin(0xf2ffff), true);
      S2.addTube([[-0.06, -0.24, 0.04], [-0.16, 0.08, 0.1], [-0.2, 0.24, 0.12]], [0.08, 0.06, 0.012], 5, lin(0x177c9e), lin(0x55d5ee), lin(0xf2ffff), true);
      G2.addBlob(0.02, 0.1, 0.02, 0.06, 0.1, 0.06, lin(0xffffff), lin(0x55d5ee), 5, 2);
    } else if (res === "ion") {
      var iHi = lin(0xffd6fa), iMid = lin(0xff6ae0), iLo = lin(0x7a2a9c), iRock = lin(0x3a4660);
      S2.addBlob(0, -0.3, 0, 0.3, 0.14, 0.28, iRock, lin(0x161c2c), 7, 3);
      S2.addTube([[-0.1, -0.26, 0.04], [-0.08, 0.04, 0.02], [-0.04, 0.34, 0]], [0.08, 0.07, 0.03], 5, iRock, iLo, iMid, true);
      S2.addTube([[0.12, -0.26, -0.04], [0.1, 0, -0.02], [0.06, 0.24, 0]], [0.07, 0.06, 0.025], 5, iRock, iLo, iMid, true);
      G2.addBlob(0, 0.1, 0, 0.15, 0.2, 0.15, iHi, iMid, 6, 3);
    } else if (res === "nickel") {
      S2.addBlob(0, -0.3, 0, 0.3, 0.15, 0.26, lin(0x4c5a5e), lin(0x28343a), 7, 3);
      S2.addBlob(-0.1, -0.1, 0.05, 0.15, 0.14, 0.14, lin(0xd8f2a8), lin(0x6f8f4e), 6, 3);
      S2.addBlob(0.12, -0.02, -0.04, 0.13, 0.12, 0.12, lin(0xd8f2a8), lin(0x6f8f4e), 6, 3);
      G2.addBlob(0.02, 0.08, 0.04, 0.07, 0.07, 0.07, lin(0xf2ffd4), lin(0xd8f2a8), 5, 2);
    } else {
      var kDk = lin(0x2a4d24), kMd = lin(0x6da236), kLt = lin(0xd6e56e);
      for (var s = 0; s < 4; s++) { var ka = s / 4 * TAU + 0.4;
        S2.addTube([[Math.cos(ka) * 0.05, -0.34, Math.sin(ka) * 0.05], [Math.cos(ka) * 0.16, 0.02, Math.sin(ka) * 0.16], [Math.cos(ka) * 0.24, 0.34, Math.sin(ka) * 0.24]], [0.07, 0.055, 0.02], 4, kDk, kMd, kLt, true); }
      G2.addBlob(0, -0.1, 0, 0.1, 0.1, 0.1, lin(0xe0ffc0), kLt, 5, 2);
    }
    return meshPair(S2, G2, 0x081826, 0.6);
  }

  X.buildExtras = function (scene, root) {
    var out = { frags: {}, loose: {}, nests: {}, surf: {} };
    X.FRAGMENTS.forEach(function (fr) {
      fr.y = floorY(fr.x, fr.z) + (fr.yOff == null ? 1.2 : fr.yOff);
      var g = fragmentMesh(); g.position.set(fr.x, fr.y, fr.z); root.add(g); out.frags[fr.id] = g;
    });
    X.LOOSE.forEach(function (lo) {
      lo.ox = lo.x; lo.oz = lo.z;
      lo.y = floorY(lo.x, lo.z) + (lo.yOff == null ? 0.6 : lo.yOff);
      var g = looseMesh(); g.position.set(lo.x, lo.y, lo.z); root.add(g); out.loose[lo.id] = g;
    });
    X.NESTS.forEach(function (ne, i) {
      ne.y = floorY(ne.x, ne.z);
      var pod = nestPodMesh(); pod.position.set(ne.x, ne.y + 0.05, ne.z); pod.rotation.y = i * 1.3; root.add(pod);
      var fish = snapfinMesh(); fish.visible = false; fish.position.set(ne.x, ne.y + 1.4, ne.z); root.add(fish);
      out.nests[ne.id] = { pod: pod, fish: fish };
    });
    X.SURF_NODES.forEach(function (n) {
      n.y = (window.DDSurf && DDSurf.groundY ? DDSurf.groundY(n.x, n.z) : floorY(n.x, n.z)) + (n.res === "fiber" ? 0.4 : 0.5);
      var g = pickupMesh(n.res); g.position.set(n.x, n.y, n.z); root.add(g); out.surf[n.id] = g;
    });
    return out;
  };

  /* The inside of a built Habitat Room: a dry round room with a fabricator, storage
     locker, med fabricator, bed, grow bed and the exit hatch. Built once on first use. */
  X.buildHabitatInterior = function () {
    var C = palette();
    var sc = new T.Scene();
    sc.background = new T.Color(0x0a2030);
    sc.fog = new T.Fog(0x0a2030, 7, 16);
    sc.add(new T.HemisphereLight(0xd8f3ff, 0x2a4458, 1.05));
    var lamp = new T.PointLight(0xbfefff, 1.4, 9, 1.5); lamp.position.set(0, 2.0, 0.2); sc.add(lamp);
    var warm = new T.PointLight(0xffc27a, 0.75, 6, 1.8); warm.position.set(0.9, 1.4, -1.0); sc.add(warm);
    var metal = lin(0xbfc9cf), metalD = lin(0x5d7386), steel = lin(0x7e92a3), dark = lin(0x223244), floorC = lin(0x3a5266), floorD = lin(0x1d2e3e), cyan = lin(0x62efff), mint = lin(0x74ffd4), amber = lin(0xffb347), red = lin(0xff5a4a), cream = lin(0xf3ecd9), creamD = lin(0xc9bfa4), wood = lin(0x8a6a4a), woodD = lin(0x4f3826), green = lin(0x58b248), soil = lin(0x2a231c), white = lin(0xf4f8fb), sheet = lin(0x3f8ab0), sheetD = lin(0x245570);
    var S = new G.GeoBuilder(), Gl = new G.GeoBuilder();
    var R = 2.62, H = 2.42, doorA = PI / 2, gap = 0.5;
    /* floor and ceiling */
    S.addBlob(0, -0.16, 0, 2.82, 0.16, 2.82, floorD, dark, 16, 3);
    S.addBlob(0, 0.01, 0, 2.45, 0.03, 2.45, floorC, floorD, 16, 2);
    S.addBlob(0, H + 0.16, 0, 2.86, 0.22, 2.86, metalD, dark, 16, 4);
    /* curved wall panels leaving a doorway on +z */
    var aStart = doorA + gap, aEnd = doorA - gap + TAU, N = 14;
    for (var i = 0; i < N; i++) {
      var a0 = aStart + (aEnd - aStart) * i / N, a1 = aStart + (aEnd - aStart) * (i + 1) / N;
      var x0 = Math.cos(a0) * R, z0 = Math.sin(a0) * R, x1 = Math.cos(a1) * R, z1 = Math.sin(a1) * R;
      S.quadC([x0, 0, z0], [x1, 0, z1], [x1, 1.05, z1], [x0, 1.05, z0], metalD, metalD, steel, steel);
      S.quadC([x0, 1.05, z0], [x1, 1.05, z1], [x1, H, z1], [x0, H, z0], metal, metal, cream, cream);
    }
    /* lintel above the doorway and two door posts */
    var dx0 = Math.cos(doorA + gap) * R, dz0 = Math.sin(doorA + gap) * R, dx1 = Math.cos(doorA - gap) * R, dz1 = Math.sin(doorA - gap) * R;
    S.quadC([dx1, 2.06, dz1], [dx0, 2.06, dz0], [dx0, H, dz0], [dx1, H, dz1], metalD, metalD, metal, metal);
    S.addTube([[dx0, 0, dz0], [dx0, 2.2, dz0]], [0.11, 0.11], 6, dark, steel, metal, false);
    S.addTube([[dx1, 0, dz1], [dx1, 2.2, dz1]], [0.11, 0.11], 6, dark, steel, metal, false);
    /* ribs */
    for (var k = 0; k < 8; k++) {
      var ra = doorA + gap + 0.25 + k * (TAU - gap * 2 - 0.5) / 7;
      if (Math.abs(angNorm(ra - doorA)) < 0.32) continue;
      S.addTube([[Math.cos(ra) * (R - 0.06), 0, Math.sin(ra) * (R - 0.06)], [Math.cos(ra) * (R - 0.06), H, Math.sin(ra) * (R - 0.06)]], [0.09, 0.09], 5, dark, steel, metal, false);
    }
    /* round portholes with glow glass */
    var winA = [-2.45, -1.57, -0.72, 0.6, 2.6, 3.45];
    for (var w = 0; w < winA.length; w++) {
      var wa = winA[w], wx = Math.cos(wa), wz = Math.sin(wa);
      S.addBlob(wx * (R - 0.12), 1.68, wz * (R - 0.12), 0.42, 0.32, 0.42, metalD, dark, 10, 4);
      Gl.addBlob(wx * (R - 0.2), 1.68, wz * (R - 0.2), 0.3, 0.22, 0.3, lin(0xc8fbff), cyan, 9, 4);
    }
    /* ceiling light ring */
    for (var l = 0; l < 6; l++) {
      var la = l / 6 * TAU + 0.3;
      Gl.addBlob(Math.cos(la) * 1.25, H - 0.12, Math.sin(la) * 1.25, 0.22, 0.05, 0.22, lin(0xffffff), cyan, 7, 2);
    }
    /* thin floor trim ring */
    for (var t = 0; t < 24; t++) {
      var ta0 = t / 24 * TAU, ta1 = (t + 1) / 24 * TAU;
      S.addTube([[Math.cos(ta0) * 2.3, 0.05, Math.sin(ta0) * 2.3], [Math.cos(ta1) * 2.3, 0.05, Math.sin(ta1) * 2.3]], [0.035, 0.035], 4, amber, amber, amber, false);
    }
    var shell = new T.Mesh(S.geo(), structMat(0x0c1e2e, 0.6)); shell.frustumCulled = false;
    var shellGlow = new T.Mesh(Gl.geo(), glowMat()); shellGlow.frustumCulled = false;
    sc.add(shell); sc.add(shellGlow);

    function station(S2, G2, x, y, z, ry) {
      var g = meshPair(S2, G2, 0x0a1826, 0.6);
      g.position.set(x, y, z); g.rotation.y = ry || 0; g.frustumCulled = false; sc.add(g); return g;
    }
    /* --- fabricator --- */
    var Sf = new G.GeoBuilder(), Gf = new G.GeoBuilder();
    Sf.addBlob(0, 0.1, 0, 0.58, 0.14, 0.58, steel, dark, 9, 3);
    Sf.addTube([[0, 0.18, 0], [0, 1.05, 0]], [0.34, 0.24], 8, dark, steel, metal, false);
    Sf.addBlob(0, 1.26, 0.04, 0.62, 0.42, 0.44, cream, creamD, 9, 5);
    Gf.addBlob(0, 1.34, 0.42, 0.42, 0.2, 0.08, cyan, mint, 6, 3);
    Sf.addBlob(-0.52, 0.5, -0.06, 0.18, 0.34, 0.2, amber, lin(0xb86f24), 6, 4);
    Sf.addBlob(0.52, 0.44, -0.06, 0.16, 0.3, 0.18, steel, dark, 6, 4);
    station(Sf, Gf, -1.42, 0, -1.52, 0.75);
    /* --- storage locker --- */
    var Sl = new G.GeoBuilder(), Gl2 = new G.GeoBuilder();
    Sl.addBlob(0, 0.08, 0, 0.72, 0.1, 0.48, dark, dark, 9, 2);
    Sl.addBlob(0, 0.96, 0, 0.66, 0.9, 0.36, steel, dark, 10, 5);
    Sl.addBlob(-0.31, 0.96, 0.31, 0.3, 0.82, 0.06, metal, steel, 8, 4);
    Sl.addBlob(0.31, 0.96, 0.31, 0.3, 0.82, 0.06, metal, steel, 8, 4);
    Sl.addBlob(-0.06, 0.96, 0.37, 0.045, 0.2, 0.04, amber, lin(0xb86f24), 5, 3);
    Sl.addBlob(0.06, 0.96, 0.37, 0.045, 0.2, 0.04, amber, lin(0xb86f24), 5, 3);
    Sl.addBlob(0, 1.9, 0.02, 0.5, 0.1, 0.3, dark, dark, 8, 3);
    Gl2.addBlob(-0.3, 1.62, 0.38, 0.18, 0.05, 0.04, mint, cyan, 5, 2);
    Gl2.addBlob(0.3, 1.62, 0.38, 0.18, 0.05, 0.04, amber, amber, 5, 2);
    station(Sl, Gl2, 1.42, 0, -1.46, -0.75);
    /* --- med fabricator --- */
    var Sm = new G.GeoBuilder(), Gm = new G.GeoBuilder();
    Sm.addBlob(0, 0.3, 0, 0.5, 0.34, 0.34, steel, dark, 8, 3);
    Sm.addBlob(0, 1.22, 0, 0.56, 0.66, 0.26, white, creamD, 10, 5);
    Sm.addBlob(0, 0.96, 0.22, 0.34, 0.1, 0.16, steel, dark, 7, 3);
    Gm.addBlob(0, 1.32, 0.27, 0.24, 0.07, 0.05, red, lin(0xb8322a), 5, 2);
    Gm.addBlob(0, 1.32, 0.27, 0.07, 0.24, 0.05, red, lin(0xb8322a), 5, 2);
    Gm.addBlob(0, 0.78, 0.24, 0.22, 0.05, 0.05, mint, cyan, 5, 2);
    station(Sm, Gm, 0, 0, -2.08, 0);
    /* --- bed --- */
    var Sb = new G.GeoBuilder(), Gb = new G.GeoBuilder();
    Sb.addBlob(0, 0.24, 0, 0.48, 0.18, 0.92, wood, woodD, 8, 4);
    Sb.addTube([[0, 0.16, -0.88], [0, 0.78, -0.9]], [0.42, 0.42], 6, woodD, wood, wood, true);
    Sb.addBlob(0, 0.45, 0.02, 0.43, 0.13, 0.82, white, cream, 8, 4);
    Sb.addBlob(0, 0.56, -0.62, 0.34, 0.1, 0.22, white, creamD, 7, 3);
    Sb.addBlob(0, 0.55, 0.22, 0.45, 0.08, 0.55, sheet, sheetD, 8, 3);
    Gb.addBlob(-0.52, 0.72, -0.86, 0.06, 0.1, 0.06, amber, amber, 5, 2);
    station(Sb, Gb, 1.8, 0, 0.3, -PI / 2);
    /* --- grow bed --- */
    var Sg = new G.GeoBuilder(), Gg = new G.GeoBuilder();
    Sg.addBlob(0, 0.26, 0, 0.58, 0.16, 0.78, steel, dark, 9, 4);
    Sg.addBlob(0, 0.4, 0, 0.5, 0.08, 0.7, soil, lin(0x18140f), 8, 2);
    for (var p = 0; p < 5; p++) {
      var pz = -0.5 + p * 0.25, px = (p % 2 ? 0.16 : -0.16);
      Sg.addTube([[px, 0.42, pz], [px + 0.06, 0.7, pz - 0.04], [px, 0.94, pz + 0.02]], [0.07, 0.06, 0.035], 4, lin(0x1c4a24), green, lin(0xc8f08a), true);
      Gg.addBlob(px, 0.98, pz + 0.02, 0.1, 0.11, 0.1, lin(0xe0ffc0), lin(0x7dffca), 5, 2);
    }
    Sg.addTube([[-0.56, 0.2, -0.7], [-0.56, 1.65, -0.7], [-0.4, 1.8, -0.55]], [0.07, 0.06, 0.05], 5, dark, steel, metal, true);
    Sg.addBlob(-0.16, 1.78, 0.0, 0.42, 0.09, 0.62, metal, steel, 7, 3);
    Gg.addBlob(-0.16, 1.7, 0.0, 0.34, 0.04, 0.54, lin(0xe0ffd0), lin(0xb8ff8a), 6, 2);
    station(Sg, Gg, -1.82, 0, 0.25, PI / 2);
    /* --- exit hatch --- */
    var Sh = new G.GeoBuilder(), Gh = new G.GeoBuilder();
    Sh.addBlob(0, 1.05, 0, 0.74, 1.0, 0.12, steel, dark, 12, 5);
    Sh.addBlob(0, 1.05, -0.1, 0.5, 0.72, 0.07, metalD, steel, 10, 4);
    Gh.addBlob(0, 1.05, -0.15, 0.26, 0.26, 0.07, amber, lin(0xb86f24), 9, 4);
    Gh.addBlob(0, 2.14, -0.08, 0.16, 0.08, 0.08, lin(0xffffff), mint, 6, 2);
    station(Sh, Gh, 0, 0, 2.48, PI);
    var cam = new T.PerspectiveCamera(72, window.innerWidth / Math.max(1, window.innerHeight), 0.05, 30);
    var stations = [
      { id: "fab", label: "Use Fabricator", x: -1.42, y: 1.15, z: -1.52 },
      { id: "locker", label: "Open Storage Locker", x: 1.42, y: 1.05, z: -1.46 },
      { id: "medfab", label: "Use Med Fabricator", x: 0, y: 1.2, z: -2.08 },
      { id: "bed", label: "Rest in Bed", x: 1.72, y: 0.6, z: 0.3 },
      { id: "grow", label: "Check Grow Bed", x: -1.74, y: 0.6, z: 0.25 },
      { id: "hatch", label: "Leave Habitat", x: 0, y: 1.05, z: 2.42 }
    ];
    return { scene: sc, camera: cam, stations: stations, radius: 1.95, eye: 1.28 };
  };

  function angNorm(a) { a = ((a + PI) % TAU + TAU) % TAU - PI; return a; }

  window.DDExp = X;
  X._part = 4;
})();

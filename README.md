# Unblocked Arcade

A static site with a games hub and **851 browser games**. No framework, no build step,
no ads, no trackers, and no accounts. Every game plays as a guest right away.

822 of the games are imported from nineteen MIT-licensed collections and are credited in
[`CREDITS.md`](CREDITS.md). The other 29 — the sixteen restaurant games (Pizza Papa, Sundae Station, Burger Baron,
Dog House, Cupcake Corner, Donut Dash, Cheese Please, Taco Truck, Baker's Dozen, Pancake Palace,
Scoop Shop, Mocha Bar, Wing King, The Cluckery, Sushi Sprint, Paleteria), plus Poly Circuit,
Canyon Flip, Deepstone, Skyward Ascent, Neon Ridge, Stonewatch, Tidelock Forge, Blockreach,
Hollowroot, Driftdeep, Ironwake, Crownbreakers and Starlift Program — were written for this site.
They use no third-party art and use no commercial game assets. Eight of the 3D games use the local
three.js engine (MIT). Blockreach, Hollowroot, Driftdeep, Ironwake, Crownbreakers and Starlift
Program are six original games in the Minecraft-style sandbox, Terraria-style adventure,
Subnautica-style ocean survival, DOOM-style shooter, Castle Crashers-style brawler and
Kerbal-style space-simulation genres. They follow the structure, progression and story arc of
those genres with original names, art, code and synthesized Web Audio sound. Each has pause and
how-to-play screens, touch controls and a local progress save (localStorage).

- **Blockreach**: Survival and Creative modes, health, hunger, armour, XP, farming, smelting,
  chests, 21 mob types (including the Mire Hydra boss) plus the Pale Wyrm dragon, 47 advancements,
  130 recipes, four villagers with trading, enchanting, brewing and potions, fishing,
  levers/pistons/lamps, slabs and stairs, rain and thunder, the Emberdepths and Pale Void
  dimensions, three new biomes (Mirewood swamp, Amber Mesa, Golden Savanna), copper and tin with
  bronze and steel gear, corn, tomato and pumpkin crops, new foods and potions, glow lanterns and
  four new structures with loot, oak saplings that grow into trees, animal feeding and breeding,
  craftable Blast Kegs that chain-detonate, and falling critical hits.
- **Hollowroot**: twelve regions (adding the Mistmoor marsh and the Cinderwaste), nine NPCs with
  housing, shops and a healer, mana, new armour sets and trinkets, a grappling hook, summon staffs,
  sentries and whips, new ores and gear, fishing, brewing and potions, new wired mechanisms (timer
  relay, pressure plate, dart trap), Blood Moons, Thornraid invasions, starfall meteors, Mistfall
  and Emberfall events, twelve bosses (adding the Reed Widow, Cinderhorn and the Glass Seraph),
  six new enemy types, a Hardmode world conversion, 29 journal goals and placeable storage chests
  that keep their contents in the save.
- **Driftdeep**: above-water play on six walkable islands (Launch Cay, Signal Isle, Wreck Beach,
  Tower Rock, Gull Atoll, Pale Skerry) with a day/night sky and ocean surface, a 14-stage radio
  story, sixteen depth regions (adding Coral Spires, Frost Kelp, Whalefall Basin, Glass Reef,
  Sunken City and Abyss Gate), hunger, thirst and infection, 27 recipes, 13 blueprints, three
  crush-depth suit tiers, habitat modules you can walk inside, signal beacons and a scanner,
  precursor caches, three vehicles (Skiff, Rig and Goliath mobile base), stalking creatures and
  leviathans, island relay, salvage and survey sites, a cure and an escape rocket launch from
  Launch Cay, with surf rings on island shores, a visible sky wreck, solid wreck hulls, a follow
  camera that tilts with pitch and a cleaner hint bar.
- **Ironwake**: four episodes of five sectors plus four secret sectors (Episode IV: The Glass
  Winter), five difficulty levels, thirteen weapons, 17 enemy types plus five bosses (including
  The Glazier and The Architect), keycards, secret rooms, teleporters, jump pads, piston
  crushers, toxic and frozen floors, berserk/hazard-suit/invulnerability/area-map/backpack
  pickups plus nano repair, cryo fuel and a pulse scanner, rival infighting, an automap,
  intermission stats with par times, episode select and an ending, plus overkill gibbing, a large
  ammo readout, a full weapon slot bar and an infinite-ammo RIVET fallback.
- **Crownbreakers**: a sixteen-stage kingdom map, ten knights with four elements and four spells
  each, 20 enemy types, 2-player local co-op, XP and stat points, shops with 26 weapons, shields
  and 13 pets, sixteen bosses, Boss Rush, a trial arena, Endless Horde mode, seven camp upgrades,
  a level cap of 40, dodge/block, juggling combos and a multi-phase wizard finale, with sword
  deflection of enemy shots, a treasure chest with weapons and pets at the end of each area and
  save migration so older profiles keep their stage progress.
- **Starlift Program**: Career, Science and Sandbox modes, a 3D flight view with a rocket built
  from your design, a star system of fourteen planets and moons, 86 rocket parts, delta-v and TWR
  staging, a tech tree of fourteen technologies, thirteen science experiments, ten story, 27 side
  and eight epilogue contracts, crew, training, EVA, flags, a rover, multi-vessel tracking and
  docking, an IVA view, reentry heat and ablators, maneuver nodes, time warp, quicksave and an
  epilogue, with a 3D cockpit interior for IVA, planets with painted clouds and glowing
  atmospheres, a launch pad with retracting clamps and swing arms, and cratered 3D terrain.

All 29 games written for the site load `games/lib/arcade-kit.js`. It adds a gear panel with master
volume, calm motion mode, FPS chip, how-to-play, fullscreen and save reset, and it mirrors every
save to browser cookies so progress survives a cleared localStorage. The sixteen restaurant games
have an optional Kitchen bot that cooks each order. Poly Circuit and Canyon Flip race CPU rival
bots, and Crownbreakers has an AI ally knight. These bots run on your device; the site has no
online multiplayer server.

Every game written for the site has an animated title scene and a short, skippable starting
animation that leads into play: camera fly-ins and countdowns in the 3D games, chapter and boss
cards in the brawler and shooter, a launch sequence in Starlift Program, a descent to the drop pod
in Tidelock Forge, and a "DAY 1 - OPEN SHOP!" intro in the sixteen restaurant games. The
restaurant engine also animates the order ticket, ingredient drops, oven glow, cutting, serving,
tips and the end-of-day star count. The 3D games use rebuilt multi-part models and richer worlds
(Neon Ridge and Stonewatch use the Model Forge models listed below), and the hub thumbnails show
the current games.

Blender is not installed in this project, so the site has its own Blender-style modeling system,
**Model Forge** (`games/lib/model-forge.js`, `tools/model-forge/`). It has editable polygon
meshes, Add primitives, edit operators (extrude, inset, bevel, subdivide, smooth, mirror, loft,
lathe), Principled-style PBR materials, keyframe actions and `.glb` export. Its browser studio,
`tools/model-forge/studio.html`, has a viewport, outliner, properties, edit tools, a timeline and
GLB export. Run `node tools/model-forge/build-assets.mjs` to rebuild the models from
`tools/model-forge/models/*.mjs`, and `node tools/model-forge/test.mjs` to check that parts-only
nodes export and animate through the runtime. Neon Ridge (hover bike, barriers, gates, orbs,
crags) and Stonewatch (arc rifle, drones, brutes, pillars, braziers, guardian statues, Core,
pickups) load these
`.glb` models with `games/lib/model-forge-runtime.js` and play their animation clips. The
exported GLBs use indexed, quantized vertex data, and repeated static props (crags, pillars,
braziers) are drawn with instancing. Both games bake the scene light rig into vertex colors
(`ModelForgeRuntime.bakeLit`) so Forge models draw with `MeshBasicMaterial`; this keeps the
lit PBR look while avoiding per-fragment PBR shading in software WebGL. Stonewatch uses one
beacon point light and additive glow sprites at the braziers instead of four extra point lights.
Tidelock Forge is a first-person underwater survival game. Its world models come from the Tidelock
Forge model kit supplied with the project (`files.zip`); its wildlife (eel, stalker, brinejaw,
tideray, bloom drifter, glowmoth swarms, reef fish schools and the Warden) is built at runtime as
multi-part lofted meshes with PBR materials and skinned in the vertex shader. Its code, UI and
sound are original. Progress and best times save in browser cookies, with a localStorage mirror.
During play the game measures its own frame rate and steps rendering down through four quality
tiers (pixels, shadows, bloom,
particles, view distance) if it stays below 30 fps; steps are sticky, have a cooldown, and
never change gameplay. The pause menu has an optional FPS and tier readout. Add
`?quality=high`, `medium`, `low` or `min` to start at a chosen tier (the guard only steps down
from it), or `?adaptive=0` to turn the guard off.

## Layout

```
index.html              hub: search, categories, favourites, recently played, player overlay
css/style.css           hub styling
js/games-data.js        the game list (slug, title, category, icon, colour, one-line description)
js/app.js               hub logic (search, filter, favourites, recents, player)
games/<slug>/           one game per folder, each with its own index.html
games/lib/              shared helpers + fonts used by the triptych games
games/i18n.js           shared language file used by the mashukui games
games/gamekit.js etc.   shared files used by the wavde games
games/templates/        menus and effects shared by the LittleJS games
games/dist/             LittleJS engine used by the LittleJS games
games/assets/           stage helpers and a local three.min.js used by the 100-games set
games/vendor/           local Phaser engines used by the imported Phaser games
licenses/               full licence texts of all nineteen source collections
credits/                slug → source folder map for the triptych games
CREDITS.md              which games come from which repo, and the changes made
.github/workflows/pages.yml   GitHub Pages deploy
```

## Where the games come from

| Source | Games | Licence |
|---|---|---|
| [bytenimble/free-html5-games](https://github.com/bytenimble/free-html5-games) | 25 | MIT |
| [mashukui/web-games](https://github.com/mashukui/web-games) | 87 | MIT |
| [triptych/web-games-andrew](https://github.com/triptych/web-games-andrew) | 132 | MIT |
| [wavde/games](https://github.com/wavde/games) | 29 | MIT |
| [chirag127/games](https://github.com/chirag127/games) | 3 | MIT |
| [ritaban06/mini-js-games-hub](https://github.com/ritaban06/mini-js-games-hub) | 7 | MIT |
| [JeffreyHamilton6399/arcadia](https://github.com/JeffreyHamilton6399/arcadia) | 33 | MIT |
| [js13kGames/offline-pizza](https://github.com/js13kGames/offline-pizza) | 1 | MIT |
| [teamcalendar/projectgitgrub](https://github.com/teamcalendar/projectgitgrub) | 1 | MIT |
| [kwong09/sunny-side-cafe](https://github.com/kwong09/sunny-side-cafe) | 1 | MIT |
| [KilledByAPixel/LittleJSArcade](https://github.com/KilledByAPixel/LittleJSArcade) | 63 | MIT |
| [NnopponS/100-games](https://github.com/NnopponS/100-games) | 100 | MIT |
| [wangzifan396-wzf/mini-browser-games](https://github.com/wangzifan396-wzf/mini-browser-games) | 124 | MIT |
| [TomMalbran/games](https://github.com/TomMalbran/games) | 7 | MIT |
| [sausi-7/games](https://github.com/sausi-7/games) | 53 | MIT |
| [channingbreeze/games](https://github.com/channingbreeze/games) | 16 | MIT |
| [prateek121/90s-games](https://github.com/prateek121/90s-games) | 108 | MIT |
| [he-is-talha/html-css-javascript-games](https://github.com/he-is-talha/html-css-javascript-games) | 27 | MIT |
| [tvanas/html5-games](https://github.com/tvanas/html5-games) | 5 | MIT |

The licences allow re-publishing, so long as the copyright notice stays. That is why `licenses/`,
`credits/` and `CREDITS.md` must stay in the repo.

## Add a game

1. Copy the game's folder to `games/<slug>/` (it must contain `index.html`).
2. Add the licence text to `licenses/` and a line to `CREDITS.md`.
3. Add one entry to `js/games-data.js`:
   `{ slug:"my-game", title:"My Game", cat:"Arcade", icon:"🕹️", tint:"#6ee7ff,#0e7490", desc:"One line about it.", controls:"Arrows" }`
   `cat` must be one of: Arcade, Puzzle, Strategy, Sports, Cards, Word, Cooking, Casual.
   Optional `tags` add extra search words, for example `tags:"papa, pizzeria, chef"`.
4. Run `node tools/build-catalogue.mjs`. It rebuilds `games/index.html` and updates the counts in
   `index.html`. It also sets the `?v=` cache version on `js/games-data.js` from a hash of the
   file. Do not edit that version by hand.

## Run it locally

```bash
python3 -m http.server 3005
# open http://localhost:3005
```

or `npx serve .`

## Put it on GitHub

1. Make a new public repository on GitHub, with no README.
2. In this folder:

```bash
git init -b main
git add .
git commit -m "Unblocked Arcade: hub + 261 games"
git remote add origin https://github.com/<your-user>/<your-repo>.git
git push -u origin main
```

3. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
   The included workflow publishes the site on every push to `main`.
   (Or choose "Deploy from a branch" → `main` / `/ (root)`.)
4. Your site is at `https://<your-user>.github.io/<your-repo>/`.

The site is about 350 MB, mostly game art, audio and the LittleJS engine. GitHub Pages accepts it, but
the first publish takes a few minutes.

## Note

The name is only the theme of the collection. Whether a school, office or network lets you open the
site is outside the site's control. Play only where you have permission.

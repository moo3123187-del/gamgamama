# Credits and licences

822 of the 851 games in this arcade were not written for this site. They are imported, mostly
unchanged, from nineteen open-source collections. All of them use the MIT licence, which allows
copying, changing and re-publishing as long as the copyright notice is kept. One game also uses the
Twemoji font, which is CC-BY 4.0. Full licence texts are in [`licenses/`](licenses).

| Source | Copyright | Games here | Licence file |
|---|---|---|---|
| [bytenimble/free-html5-games](https://github.com/bytenimble/free-html5-games) | HTML5 Games Studio | 25 | `licenses/free-html5-games-LICENSE.txt` |
| [mashukui/web-games](https://github.com/mashukui/web-games) | mashukui (马哥python说) | 87 | `licenses/web-games-LICENSE.txt` |
| [triptych/web-games-andrew](https://github.com/triptych/web-games-andrew) | Andrew Wooldridge | 132 | `licenses/web-games-andrew-LICENSE.txt` |
| [wavde/games](https://github.com/wavde/games) | Tejas Wavde | 29 | `licenses/browser-games-wavde-LICENSE.txt` |
| [chirag127/games](https://github.com/chirag127/games) | Chirag Singhal | 3 | `licenses/oriz-games-chirag-LICENSE.txt` |
| [ritaban06/mini-js-games-hub](https://github.com/ritaban06/mini-js-games-hub) | Ritaban Ghosh | 7 | `licenses/mini-js-games-hub-MIT.txt` |
| [JeffreyHamilton6399/arcadia](https://github.com/JeffreyHamilton6399/arcadia) | Jeffrey Hamilton | 33 | `licenses/arcadia-MIT.txt` |
| [js13kGames/offline-pizza](https://github.com/js13kGames/offline-pizza) | Marc | 1 | `licenses/offline-pizza-MIT.txt` |
| [teamcalendar/projectgitgrub](https://github.com/teamcalendar/projectgitgrub) | teamcalendar (Ryan Luras, Arthur Jen, Zachary Tahsuda, Mark Myers) | 1 | `licenses/projectgitgrub-MIT.md` |
| [kwong09/sunny-side-cafe](https://github.com/kwong09/sunny-side-cafe) | kwong09 | 1 | `licenses/sunny-side-cafe-MIT.txt` |
| [prateek121/90s-games](https://github.com/prateek121/90s-games) | Prateek | 108 | `licenses/90s-games-MIT.txt` |
| [he-is-talha/html-css-javascript-games](https://github.com/he-is-talha/html-css-javascript-games) | Talha Bin Yousaf | 27 | `licenses/html-css-javascript-games-MIT.txt` |
| [tvanas/html5-games](https://github.com/tvanas/html5-games) | Thijs van As | 5 | `licenses/html5-games-tvanas-MIT.txt` |
| [KilledByAPixel/LittleJSArcade](https://github.com/KilledByAPixel/LittleJSArcade) | Frank Force | 63 | `licenses/LittleJSArcade-MIT.txt` |
| [NnopponS/100-games](https://github.com/NnopponS/100-games) | Worapon Sangsasri (NnopponS) | 100 | `licenses/100-games-MIT.txt` |
| [wangzifan396-wzf/mini-browser-games](https://github.com/wangzifan396-wzf/mini-browser-games) | wangzifan396-wzf | 124 | `licenses/mini-browser-games-MIT.txt` |
| [TomMalbran/games](https://github.com/TomMalbran/games) | Tomás Malbrán | 7 | `licenses/games-TomMalbran-MIT.txt` |
| [sausi-7/games](https://github.com/sausi-7/games) | Saurabh Singh | 53 | `licenses/games-sausi-MIT.txt` |
| [channingbreeze/games](https://github.com/channingbreeze/games) | channingbreeze | 16 | `licenses/games-channingbreeze-MIT.txt` |

## Games made for this site

**Pizza Papa** (`games/pizza-papa/`), **Sundae Station** (`games/sundae-station/`),
**Burger Baron** (`games/burger-baron/`), **Dog House** (`games/dog-house/`),
**Cupcake Corner** (`games/cupcake-corner/`), **Donut Dash** (`games/donut-dash/`),
**Cheese Please** (`games/cheese-please/`), **Taco Truck** (`games/taco-truck/`),
**Baker's Dozen** (`games/bakers-dozen/`), **Pancake Palace** (`games/pancake-palace/`),
**Scoop Shop** (`games/scoop-shop/`), **Mocha Bar** (`games/mocha-bar/`),
**Wing King** (`games/wing-king/`), **The Cluckery** (`games/cluckery/`),
**Sushi Sprint** (`games/sushi-sprint/`) and **Paleteria** (`games/paleteria/`) are original
restaurant games written for this arcade. They share the engine in `games/lib/papa-kitchen.js`,
the styling in `games/lib/papa-kitchen.css`, and the same four-station shift: build, cook, finish
(cut or top) and serve. They use no third-party code or art and are not copies of any commercial
game. The recipes and shop layouts are original; the engine only imitates the general
"take an order and cook it" genre. The title screen and header have a Kitchen bot switch that
reads the ticket and runs the shift (build, cook, finish, serve) with the same moves a player
uses.

**Poly Circuit** and **Canyon Flip** are also original games written for this arcade. Poly Circuit
can race up to three CPU rival cars, and Canyon Flip can race a rival rider bot. Crownbreakers
can call an AI ally knight. All bots are local code; there is no online play.

**Deepstone** (`games/deepstone/`) is an original 2D sandbox written for this arcade: a generated
world, tile lighting, crafting, creatures and a boss. All of its code, tile art, characters and
sound are made in the browser with canvas and Web Audio. It uses no third-party game files,
names or artwork.

**Skyward Ascent** (`games/skyward-ascent/`), **Neon Ridge** (`games/neon-ridge/`) and
**Stonewatch** (`games/stonewatch/`) are original 3D games written for this arcade. They use the
local three.js engine in `games/assets/three.min.js` (MIT licence, see `licenses/`). All models,
textures, levels and sounds are made in code. Skyward Ascent builds its climber and world in
code. Neon Ridge and Stonewatch use `.glb` models made with Model Forge, the arcade's own
Blender-style modeling system (`games/lib/model-forge.js`, `tools/model-forge/`). They use no
third-party art, names or game files.

**Tidelock Forge** (`games/tidelock-forge/`) is an original first-person underwater survival
game written for this arcade. You wake in a drop pod on a drowned atoll, gather salvage, quartz
and kelp, craft dive gear at the fabricator, scan reef creatures, and recover three drive cores
from sunken wrecks to light the rescue beacon. It uses the same local three.js engine
(`games/assets/three.min.js`). Its 3D models are packed from the Tidelock Forge model kit
supplied with the project (`files.zip`) into one compact binary file
(`games/tidelock-forge/models/tidelock.bin`). The game code, shaders, post-processing, UI,
particle effects and synthesized Web Audio sound are original.

**Blockreach** (`games/blockreach/`) is an original first-person voxel sandbox in the Minecraft
style. It generates a 96 × 96 × 48 block world (plus Emberdepths and Pale Void dimensions) in code,
meshes chunks with ambient occlusion and a procedural tile atlas, and adds Survival and Creative
modes, health, hunger, armour, XP, smelting, chests, farming, 47 advancements, 130 recipes, a
village of four traders, enchanting, brewing and potions, fishing, levers, pistons, lamps and
pressure plates, slabs and stairs, rain and thunder, 21 mob types including the Mire Hydra boss,
the Pale Wyrm dragon, three new biomes (Mirewood swamp, Amber Mesa, Golden Savanna), copper and
tin ores with bronze and steel gear, new crops, foods, potions, decorations and four new
structures with loot, and a win screen. It uses the local three.js engine
(`games/assets/three.min.js`); all art, UI, code and synthesized sound are original.

**Hollowroot** (`games/hollowroot/`) is an original 2D pixel-art sandbox in the Terraria style. It
generates a 440 × 170 tile world with twelve regions (forest, desert, tundra, blight, dungeon,
floating sky isle, underground jungle, sunken temple, the Underworld, the Mistmoor marsh and the
Cinderwaste), light, ores, chests and nine NPCs who move into player-built houses and run shops.
It adds mana, life crystals, new armour sets and trinkets, a grappling hook, summon staffs,
sentries and whips, fishing, brewing and potions, new ores and gear, wired mechanisms with levers,
lamps, spike traps, a timer relay, pressure plate and dart trap, Blood Moons, Thornraid invasions,
starfall meteors, Mistfall and Emberfall events, a Hardmode conversion, twelve bosses (including
the Reed Widow, Cinderhorn and the Glass Seraph), six new enemy types and 29 journal goals. Tile
art, characters, lighting, UI, code and synthesized sound are made in the browser with Canvas 2D
and Web Audio.

**Driftdeep** (`games/driftdeep/`) is an original first-person ocean survival game in the
Subnautica style. It builds an alien reef of sixteen biomes (ten home regions plus Coral Spires,
Frost Kelp, Whalefall Basin, Glass Reef, Sunken City and Abyss Gate), six islands above the water
(Launch Cay, Signal Isle, Wreck Beach, Tower Rock, Gull Atoll and Pale Skerry), wrecks, survivor
camps, Warden sites, precursor caches and animated creatures in code with three.js from
`games/assets/three.min.js`. It adds a day/night sky, walking on island ground, hunger, thirst,
oxygen, infection, 27 recipes, 13 blueprints, three crush-depth suit tiers, buildable habitat
modules with enterable interiors, signal beacons, a scanner, the Skiff, Rig and Goliath vehicles,
item-stealing Cinder Stalkers, leviathans that telegraph and grab, a 14-stage radio story from
crash to cure, and an escape rocket launch from Launch Cay. All art, models, UI, code and
synthesized sound are original.

**Ironwake** (`games/ironwake/`) is an original retro first-person shooter in the DOOM style. It
has four episodes of five sectors plus four secret sectors (Episode IV is The Glass Winter), five
difficulty levels, thirteen weapons, 17 enemy types plus five bosses (including The Glazier and
The Architect), keycard doors, secret rooms, teleporters, jump pads, piston crushers, damaging
floors, berserk, hazard suit, invulnerability, area map, backpack, nano repair, cryo fuel and
pulse scanner pickups, rival infighting, Night Terror respawning monsters, an automap,
intermission stats with par times, episode select, story briefings and an ending. Textures,
effects, models, UI, code and synthesized sound are made in code with the local three.js engine
(`games/assets/three.min.js`).

**Crownbreakers** (`games/crownbreakers/`) is an original side-scrolling cartoon beat 'em up in the
Castle Crashers style. It has a sixteen-stage kingdom map, ten playable knights, four elements with
four spells each, 20 enemy types, 2-player local co-op, XP, stat points, shops for 26 weapons,
7 shields and 13 pets, sixteen bosses, Boss Rush, a trial arena, Endless Horde mode, seven camp
upgrades, a level cap of 40, dodge and block moves, juggling combos, an AI ally knight, cutscenes
and an ending. Actors, animated rigs, backgrounds, UI, code and synthesized sound are drawn and
generated in the browser with Canvas 2D and Web Audio.

**Starlift Program** (`games/starlift/`) is an original rocket-building and orbital-flight
simulation in the Kerbal Space Program style. It has Career, Science and Sandbox modes, a star
system of fourteen planets and moons, 86 rocket parts with radial symmetry, staging, delta-v and
TWR readings, fourteen technologies, thirteen science experiments, ten story, 27 side and eight
epilogue contracts, a crew complex, training missions, EVA and flags, a drivable rover,
multi-vessel tracking and docking, an IVA cockpit view, reentry heat and ablators, maneuver
nodes, time warp and quicksave. Flight is drawn in 3D with the local three.js engine
(`games/assets/three.min.js`): the rocket is built from the chosen parts, with a launch complex,
planets, moons, the station, flames, smoke and an orbiting camera. The VAB, interface, code and
synthesized sound are made in the browser; flight uses inverse-square gravity, atmospheric drag
and Tsiolkovsky rocket staging computed in code.

## Fonts

The restaurant games load two fonts from `games/fonts/`, both under the
[SIL Open Font License 1.1](https://openfontlicense.org):

- **Baloo 2** by Ek Type, for menus and headings.
- **Patrick Hand** by Patrick W. Smith, for the hand-written notes.

Neither file is modified.

## Twemoji font

**Emoji Survivors** (`games/emoji-survivors/`) loads `twemoji.ttf`, the Twemoji Mozilla COLR/CPAL
colour font, so its emoji sprites look the same on every system. Twemoji graphics are licensed under
[CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/); the full notice is in
[`licenses/TWEMOJI-LICENSE.txt`](licenses/TWEMOJI-LICENSE.txt). The file is not modified.

**Poly Circuit** (`games/poly-circuit/`) and **Canyon Flip** (`games/canyon-flip/`) are original
driving games written for this arcade. Poly Circuit uses a small software 3D renderer in
`games/poly-circuit/game.js`. Both use no third-party code or art and are not copies of any
commercial game.

## Which folder each game came from

- **free-html5-games** and **web-games**: the folder name is in the source repo's `games/` folder or
  root; the mapping for every game is in the table at the bottom of this file.
- **triptych/web-games-andrew**: the source folder is `game-001` … `game-169`. The exact mapping is
  in [`credits/triptych-map.csv`](credits/triptych-map.csv) (slug ↔ `game-XXX` ↔ title).
  Only the 132 games under 6 MB were imported; the large 3D titles were left out to keep the site small.
- **wavde/games** and **chirag127/games**: the folder or file name is the game title, lowercased with
  dashes (`freecell`, `klondike`, `zip`, `hangman`, `trivia`, `wordle`).
- **mini-js-games-hub**: `cooking-challenge`, `burger-builder`, `8-ball-pool` (here `eight-ball-pool`),
  `blackjack`, `pinball-wizard`, `asteroids` and `city-builder` keep their folder names.
- **arcadia**: `slope` is here as `neon-slope`, `polytrack` as `polydrift`, `geometrydash` as
  `rhythm-dash`, `run3` as `tunnel-run` and `doodlejump` as `doodle-hop`.
- **offline-pizza**, **projectgitgrub** (here `gitgrub`) and **sunny-side-cafe** are single games.
  Their licence and README files are not copied into the game folders; the licence text is in
  `licenses/`.
- **LittleJSArcade**: the source file name, with camelCase split into dashes (`floppyBird.html` →
  `floppy-bird`). Its `templates/` and `dist/` folders are copied once to `games/templates/` and
  `games/dist/`; every game loads them from there.
- **100-games**: the numbered folder name without its number (`07-whack-a-mole` → `whack-a-mole`).
  The shared `assets/` folder is copied once to `games/assets/`. A documentation page called `report`
  was not included because it is not a game.
- **mini-browser-games**: the source file name (`air-hockey.html` → `air-hockey`). The game screens
  and instructions are in Chinese; the catalogue titles and descriptions on this site are in English.
- **TomMalbran/games**: the folder name plus `-retro` (`snake` → `snake-retro`). All seven games share
  the `games/utils/` folder, which is copied once.
- **sausi-7/games**: the registry folder name (`kaiju-krush`). Phaser 3.60 loads from
  `games/vendor/phaser-3.60.0.min.js`. Two games with characters from other companies were left out.
- **channingbreeze/games** (MIT, stated in its README): the folder name (`charge`). Phaser 2.6.2
  loads from `games/vendor/phaser-2.6.2.min.js`. The collection also holds unfinished demos and
  copies of famous games, so only sixteen finished, original games were taken.
- **mashukui** and **arcadia** were imported a second time. When a name was already in the catalogue
  the new copy got a suffix: `-lite` for mashukui and `-nova` for arcadia. A second bytenimble import
  held the same 25 games that were already here, so those copies were dropped.

Shared files that came with the games:

- `games/templates/`, `games/dist/` (LittleJS engine) — from **KilledByAPixel/LittleJSArcade**
- `games/assets/` (stage light, audio and mission helpers, plus local `three.min.js` and
  `three-r128.min.js` engines) — from **NnopponS/100-games** and the two three.js games
- `games/vendor/phaser-3.60.0.min.js` (Phaser game engine, MIT) — from **sausi-7/games**
- `games/vendor/phaser-2.6.2.min.js` (Phaser game engine, MIT) — from **channingbreeze/games**
- `games/i18n.js`, `games/analytics.js`-free language layer — from **mashukui/web-games**
- `games/lib/` (a11y, audio, PWA helpers and fonts) — from **triptych/web-games-andrew**
- `games/gamekit.js`, `games/net.js`, `games/manpage.js`, `games/shared.css`, `games/soft.css`,
  `games/manpage.css`, `games/manifest.json`, `games/fonts/`, `games/icons/`, `games/favicon.svg` —
  from **wavde/games**

## Changes made to the imported files

1. `games/i18n.js`: the line that loads the author's GoatCounter analytics script is set to an empty
   string, which the file's own comment describes as "nothing is loaded and no request is made".
   This site therefore sends no analytics anywhere.
2. Page titles of the games that still named their source hub were changed to the game name.
   The "← Back" link to the source hub was removed from the 8-Ball Pool page, and the renamed
   arcadia games (see above) had their on-page title changed to the new name. Gameplay code was not
   touched.
3. `games/sunny-side-cafe/`: the CSS and JS used absolute `https://kwong09.github.io/...` asset
   URLs; these now point to the local `assets/` folder, so the game works offline and does not
   depend on the author's site. The PNG images were resized to at most 900 px and re-compressed
   (30.7 MB → 11.4 MB). `blankImage.PNG` was renamed to `blankImage.png` to match its link, and
   `emptyImage.png` (linked by the script but missing from the source repo) was added as a copy of
   the blank image.
4. `games/doodle-hop/index.html`: the source started its animation loop before the first world was
   made, so the loop stopped with an error and the canvas stayed blank. One line now makes the first
   world at load time. Gameplay code is unchanged.
5. `games/gitgrub/aboutus.html`: a `<script>` tag pointed at `js/app.js`, which does not exist in the
   source repo, so it was removed. `LICENSE.md` was kept inside the folder because the game's own
   credits link to it.
6. The second bulk import removed the SaveOne footer ad from the mashukui pages, along with external
   scripts, stylesheets and fonts (Google Fonts included). Pages that needed Three.js now load the
   local `games/assets/three.min.js`, so no game makes a request to a third-party site.
7. Every game page now loads `js/game-audio.js` before its own scripts. This file reads the saved
   mute choice, so a game opened in a new tab starts silent too, including a game that makes sound
   while it loads. The player also sends the choice to the running game.
8. The sausi pages load Phaser from `games/vendor/` instead of a CDN, and their character pictures
   were copied into the game folders. No game makes a request to a third-party site.
9. Every game page now has the same `<title>` as its card in the hub, and the channingbreeze pages
   load Phaser 2.6.2 from `games/vendor/` instead of the shared file at the top of that repo.
9. Everything else in the game files is unchanged. Broken or third-party links inside a game page
   stay as their author wrote them.

## The hub

`index.html`, `css/style.css`, `js/app.js` (the page and its logic) and `js/games-data.js` (the game
list: titles, categories, one-line descriptions) are original code written for this project.

If you re-publish this site, keep `CREDITS.md`, `credits/` and `licenses/` in it.

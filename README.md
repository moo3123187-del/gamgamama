# Unblocked Arcade

A static site with a games hub and **851 browser games**. No framework, no build step,
no ads, no trackers, and no accounts. Every game plays as a guest right away.

822 of the games are imported from nineteen MIT-licensed collections and are credited in
[`CREDITS.md`](CREDITS.md). The other 29 — the sixteen restaurant games (Pizza Papa, Sundae Station, Burger Baron,
Dog House, Cupcake Corner, Donut Dash, Cheese Please, Taco Truck, Baker's Dozen, Pancake Palace,
Scoop Shop, Mocha Bar, Wing King, The Cluckery, Sushi Sprint, Paleteria), plus Poly Circuit,
Canyon Flip, Deepstone, Skyward Ascent, Neon Ridge, Stonewatch, Tidelock Forge, Blockreach,
Hollowroot, Driftdeep, Ironwake, Crownbreakers and Starlift Program — were written for this site.
They use no third-party art and use no commercial game assets. Seven of the 3D games use the local
three.js engine (MIT). Blockreach, Hollowroot, Driftdeep, Ironwake, Crownbreakers and Starlift
Program are six original games in the Minecraft-style sandbox, Terraria-style adventure,
Subnautica-style ocean survival, DOOM-style shooter, Castle Crashers-style brawler and
Kerbal-style space-simulation genres. They follow the structure, progression and story arc of
those genres with original names, art, code and synthesized Web Audio sound. Each has pause and
how-to-play screens, touch controls and a local progress save (localStorage).

- **Blockreach**: Survival and Creative modes, health, hunger, armour, XP, farming, smelting,
  chests, 12 mob types plus the Pale Wyrm dragon, 25 advancements, four villagers with trading, enchanting, brewing and
  potions, fishing, levers/pistons/lamps, slabs and stairs, rain, the Emberdepths and Pale Void
  dimensions and a dragon boss.
- **Hollowroot**: ten regions, NPCs with housing, shops and a healer, mana, armour sets, trinkets,
  a grappling hook, summon staffs, sentries and whips, fishing, brewing and potions, wired
  mechanisms, Blood Moons, Thornraid invasions, starfall meteors, nine bosses, a Hardmode world
  conversion and a quest journal.
- **Driftdeep**: a seven-stage radio story, ten depth biomes, hunger, thirst and infection, 19+
  recipes, habitat modules you can walk inside, signal beacons and a scanner, precursor caches,
  three vehicles (Skiff, Rig and Goliath mobile base), stalking creatures and leviathans, a cure
  and an escape rocket ending.
- **Ironwake**: three episodes of five sectors plus three secret sectors, five difficulty levels,
  nine weapons, 14 enemy types including three bosses, keycards, secret rooms, teleporters, piston
  crushers, toxic floors, berserk/hazard-suit/invulnerability/area-map/backpack pickups, rival
  infighting, an automap, intermission stats with par times, episode select and an ending.
- **Crownbreakers**: a twelve-stage kingdom map, eight knights with four elements and four spells
  each, 2-player local co-op, XP and stat points, shops with weapons, shields and pets, twelve
  bosses, Boss Rush, a trial arena, dodge/block, juggling combos and a multi-phase wizard finale.
- **Starlift Program**: Career, Science and Sandbox modes, a star system of planets and moons, 44
  rocket parts, delta-v and TWR staging, a tech tree, science experiments, story and side
  contracts, crew, training, EVA, flags, a rover, multi-vessel tracking and docking, an IVA view,
  reentry heat and ablators, maneuver nodes, time warp, quicksave and an epilogue.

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

## Hidden browser

The hub has a small web browser that stays out of the way. Open it with Ctrl+Shift+B
(Cmd+Shift+B on a Mac), with the small dot at the end of the footer, or with the dot in the
game player bar. It has its own address bar, Back and Forward buttons and a start page
(`js/browser.js`, styles at the end of `css/style.css`).

- **Search**: type words in the address bar or on the start page. The hub fetches DuckDuckGo
  Lite results through the free r.jina.ai reader, Wikipedia search results and the
  DuckDuckGo Instant Answer API at the same time, merges them (DuckDuckGo, Wikipedia and
  answers) and hides duplicates. Recent searches and pages are cached in localStorage for
  15–30 minutes, so Back and repeated searches answer at once.
- **Search engines run inside the hub**: type `google.com`, `bing.com`, `duckduckgo.com`,
  `yahoo.com`, `brave.com`, `ecosia.org`, `startpage.com` and other search-engine addresses.
  A home page opens the hub start page; a results address such as
  `google.com/search?q=rockets` or `bing.com/search?q=rockets` shows the hub results for
  that query. Adult searches through these addresses are blocked too.
- **YouTube**: `youtube.com/results?search_query=…` shows hub results from YouTube,
  `youtube.com` and `youtu.be` video links open a YouTube embed player inside the hub, and
  every player has an Open on YouTube link. Some videos turn embedding off or are
  region-locked; YouTube then shows its own short note in the player.
- **Reader view**: every page opens as a clean article inside the hub (title, headings,
  links, lists, tables, images). Links open in the reader, and Back returns to the last page.
  If r.jina.ai refuses a page, the hub tries two more public readers (allorigins and
  Microlink) and turns the returned HTML into clean text with its own small readability
  step. Web sites are never loaded in a frame (only the YouTube embed player is a frame), so
  Chrome never shows its "blocked" page.
- **Open in new tab**: the Open ↗ button (and the link on each article) opens the current
  page in a normal new tab for sites that need scripts or a login.
- **Blocked sites**: when a site refuses the reader (bot check, sign-in wall, no text), the
  browser shows a short note with Try again, Open in a new tab and Start page buttons.
  Sign-in sites such as Google apps, Discord, Instagram, TikTok, Netflix or Roblox get a
  note that says the site needs a full browser tab, with a direct Open in a new tab button.
- **Adult filter**: a built-in block list refuses adult domains (for example pornhub.com,
  xvideos.com, onlyfans.com, nhentai.net), adult address tokens and adult searches. Search
  results from adult domains are removed.
- **about:blank**: type `about:blank` or `about.blank` to show the start page. The
  `about:blank` button opens the whole hub in a new tab whose address bar stays `about:blank`
  (the tab title is the normal hub title). If a game is open, the new tab opens with that
  game. The address bar stays `about:blank` while a game runs in the tab. If the browser
  blocks the new tab, a visible note asks you to allow pop-ups for this site.
- The browser has no server of its own. Search and page reading call the public r.jina.ai
  reader, DuckDuckGo, Wikipedia, allorigins and Microlink directly from your browser. Sites
  that need scripts or a login show a short note instead; open those in a new tab.

QA: `node tools/qa-browser.mjs` (log in `tools/qa-browser.log`).

## Layout

```
index.html              hub: search, categories, favourites, recently played, player overlay
css/style.css           hub styling
js/games-data.js        the game list (slug, title, category, icon, colour, one-line description)
js/app.js               hub logic (search, filter, favourites, recents, player)
js/browser.js           hidden browser (search, reader view, adult filter, about:blank tab)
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

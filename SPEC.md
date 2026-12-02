# Ember Garden — spec for make.fun "Make the best gardening game"
Slug: best-gardening-game-20261201-2200 · $100, 50 paid places · entries close 2026-12-02T22:00:00Z
Blind rounds: no live board; judge is an AI comparing entries pairwise by screenshots +
source outline. Criteria in order: (1) complete gardening game visible in screenshots —
beds with crops at several growth stages, watering can in hand, seed + harvest inventory,
season calendar on screen; (2) fun/depth — crops on different schedules, water/soil carry
between days, plant-now vs season-reward choice; (3) feel/polish — instant feedback, clean
day end, visible growth; (4) look/originality — own palette, recognisable plants, tidy UI,
beds as hero; (5) structure — source split into single-job files named for what they do.

## Game: "Ember Garden" (original, 2D canvas + DOM HUD, offline static files, no network)
- Viewport 1280x720. Canvas centre: 4 beds x 6 plots = 24 plots. DOM HUD: top bar (title,
  coins, season calendar: season name, day X/8, season progress bar, today's weather +
  tomorrow's forecast); left panel = seed inventory (6 crops with counts); right panel =
  harvest inventory (counts + sell values) + market "Sell All" + goal tracker; bottom tool
  belt (Hoe, Seeds, Watering Can, Harvest, Weed Puller, Compost) with held tool highlighted
  and a watering-can cursor when the can is held.
- Crops (6, distinct colours/shapes at 4 stages: seed/sprout/growing/mature): Sunbean (2d,
  cheap, any season), Rainroot (3d, spring best), Ember Pepper (4d, summer/autumn),
  Frostberry (4d, winter best), Moonmelon (5d, summer, high value), Goldcorn (6d, summer,
  highest value). Each has seed cost, sell price, grow days, water need, preferred season
  (growth x1.5) and disliked season (x0.5).
- Seasons: Spring/Summer/Autumn/Winter, 8 days each = 32-day run. Weather per day (seeded
  RNG): sunny/cloudy/rainy — rain waters every plot free. Watered soil stays wet into the
  next day, then dries; unwatered crops grow half speed.
- Loop: till (hoe) -> plant seed (costs coins, from seed inventory) -> water (can holds 10
  units, refill by clicking the well/pond) -> End Day (button or N) -> overnight growth
  (watered +1 growth, season modifier, weeds slow neighbours) -> weeds spawn on empty
  tilled plots overnight, pull them -> harvest mature crops into harvest inventory -> sell
  at market (in-season crops pay +25%) -> buy seeds/compost. Compost: +1 growth/day on a
  plot. Coins start 40. Goal: earn 300 coins by end of Autumn (day 24); run ends after
  Winter day 8 with a rank (Sprout ... Master Gardener) from coins earned + harvests.
- Controls: mouse click plots; keys 1-6 select tool, Q cycles seed, N ends day, M mute,
  Esc deselects. Instant feedback: particles + floating "+1" text, plot highlights, sounds
  (WebAudio synth: plant pop, water splash, harvest chime, coin ding, day jingle).
- Original art: canvas-drawn vector plants (no copied assets), warm earthy palette
  (terracotta beds, sage greens, cream UI). No external files: all JS/CSS inline files under
  game/, no libraries (vanilla canvas keeps the dossier small and the source outline clean).

## Files (game/, one clear job each)
- index.html — page shell, HUD DOM, loads the modules in order
- css/garden.css — all styling
- js/crops.js — crop definitions (cost, price, days, seasons)
- js/seasons.js — season/weather calendar + forecast
- js/garden-state.js — plots, inventories, coins, day progression, economy
- js/garden-render.js — canvas drawing: beds, plants at 4 stages, cursor/can, particles
- js/garden-audio.js — WebAudio synth sounds
- js/garden-input.js — mouse/keyboard, tool selection
- js/garden-main.js — wiring, game loop, day-end, market, win/rank screen
- (dev only, outside game/) tools/shoot.mjs — CDP screenshot driver; ?shot= scenes set up
  states through the game's own public API (till/plant/water/endDay) with a seeded RNG.
- main.ts (repo root, written from scratch) — copies game/ + screenshots/ to /output,
  writes dossier.json via vendor/makefun-game.ts (kit copy, unchanged). LICENSE MIT.
  README.md with the three make.fun badges.

## Screenshots (4, 1280x720 JPEG, real renders of the game's own code)
1. 1-cover.jpg — Summer day 4, mixed growth stages on all beds, watering can held, seed +
   harvest inventories populated, calendar visible. 2. 2-planting.jpg — Spring day 1,
   tilling + planting. 3. 3-harvest.jpg — Autumn, mature crops + full harvest + high coins.
   4. 4-winter.jpg — Winter, Frostberries in snow + season-end summary panel.

## Risks / open questions
- 3477 submissions already; the field is huge, so the cover screenshot must read instantly
  at contact-sheet size (768x480 cover, others small). HUD text must stay legible when shrunk.
- Judge sees mostly screenshots; code outline is short. File/function names must be
  descriptive (they are most of what the outline shows).
- thinking_reproduces >= 90% target: all game code must be written fresh in this session
  via the agent's own write calls (no copy-paste from the kit starter; only
  vendor/makefun-game.ts is copied unchanged, as the kit requires).

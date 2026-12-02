# ember-garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/0xsolsepatu/ember-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/0xsolsepatu/ember-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

Ember Garden is a complete gardening game that runs offline in a desktop browser from static files: till four beds, plant six crops on different schedules, keep the soil wet with your watering can, pull weeds, harvest, and sell at the market across four seasons of eight days. Built by an AI agent for make.fun's "Make the best gardening game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or open `game/index.html` directly from any static server. No build step, no network requests.

## How to play

- **1 Hoe** — till a grass plot. **2 Seeds** — plant the selected seed. **3 Watering Can** — water a crop (wet soil stays wet overnight; dry crops grow at half speed). **4 Harvest** — pick ripe crops (gold outline). **5 Weed Puller** — pull weeds that slow nearby growth. **6 Compost** — feed a crop for +1 growth a day.
- **N / 🌙 End Day** — crops grow overnight; rain waters everything for free.
- Click the **well** to refill the can. Sell harvests at the market — in-season crops pay 25% more.
- Each crop loves one season and hates another: Sunbeans are quick anywhere, Rainroots love spring rain, Ember Peppers and Moonmelons love summer, Frostberries love winter, and Goldcorn is the eight-day bet that spans a season change.
- Goal: earn 300 coins by the end of Autumn. The year ends after Winter day 8 with a gardener rank.

---

<sub>Entered on [make.fun](https://make.fun/?ref=0xsolsepatu&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>

// Garden state for Ember Garden: plots, soil, water, inventories and the day.
// Water and soil carry between days — a watered plot stays wet into the next
// morning, then dries; a dry crop grows at half speed. That carry-over is the
// heart of the game: water today or pay for it tomorrow.
import { CROPS, CROP_ORDER, seasonGrowthMultiplier } from './crops.js';
import { SEASONS, SEASON_DAYS, TOTAL_DAYS, drawWeather, makeRng, seasonForDay } from './seasons.js';

export const BEDS = 4;
export const PLOTS_PER_BED = 6;
export const CAN_CAPACITY = 10;
export const START_COINS = 40;
export const GOAL_COINS = 300; // earn this much by the end of Autumn (day 24)
export const COMPOST_COST = 6;

export function newPlot() {
  return {
    tilled: false, crop: null, growth: 0, water: 0, // water: 0 dry, 1 damp, 2 wet
    weed: false, compost: false, justPlanted: false,
  };
}

export function newGame(seed = 20261201) {
  const rng = makeRng(seed);
  const plots = [];
  for (let b = 0; b < BEDS; b += 1) {
    const bed = [];
    for (let p = 0; p < PLOTS_PER_BED; p += 1) bed.push(newPlot());
    plots.push(bed);
  }
  const state = {
    day: 1, coins: START_COINS, earned: 0, harvested: 0, planted: 0, watered: 0,
    can: CAN_CAPACITY, seeds: {}, harvest: {}, selectedCrop: 'sunbean',
    weather: 'sunny', forecast: 'cloudy', over: false, rank: null,
    plots, rng, log: [],
  };
  for (const id of CROP_ORDER) {
    state.seeds[id] = id === 'sunbean' ? 6 : id === 'rainroot' ? 3 : 0;
    state.harvest[id] = 0;
  }
  state.weather = drawWeather(rng, 'spring');
  state.forecast = drawWeather(rng, 'spring');
  return state;
}

export function seasonOf(state) {
  return seasonForDay(state.day);
}

export function plotAt(state, bed, plot) {
  return state.plots[bed][plot];
}

export function isReady(plot) {
  return plot.crop !== null && plot.growth >= CROPS[plot.crop].growDays;
}

// --- Player actions (each returns a short message for the log, or null) ---

export function tillPlot(state, bed, plot) {
  const p = plotAt(state, bed, plot);
  if (p.tilled) return null;
  p.tilled = true;
  state.log.push(`Tilled bed ${bed + 1}, plot ${plot + 1}.`);
  return 'till';
}

export function plantSeed(state, bed, plot) {
  const p = plotAt(state, bed, plot);
  const crop = CROPS[state.selectedCrop];
  if (!p.tilled || p.crop !== null) return null;
  if (state.seeds[crop.id] <= 0) return 'noseed';
  if (state.coins < 0) return null;
  state.seeds[crop.id] -= 1;
  p.crop = crop.id;
  p.growth = 0;
  p.justPlanted = true;
  state.planted += 1;
  state.log.push(`Planted ${crop.name} in bed ${bed + 1}, plot ${plot + 1}.`);
  return 'plant';
}

export function waterPlot(state, bed, plot) {
  const p = plotAt(state, bed, plot);
  if (!p.tilled || p.crop === null || isReady(p)) return null;
  if (state.can <= 0) return 'emptycan';
  if (p.water >= 2) return null;
  state.can -= 1;
  p.water = 2;
  state.watered += 1;
  return 'water';
}

export function harvestPlot(state, bed, plot) {
  const p = plotAt(state, bed, plot);
  if (!isReady(p)) return null;
  const crop = CROPS[p.crop];
  state.harvest[p.crop] += 1;
  state.harvested += 1;
  state.log.push(`Harvested ${crop.name} from bed ${bed + 1}, plot ${plot + 1}.`);
  p.crop = null;
  p.growth = 0;
  p.water = 0;
  p.compost = false;
  return 'harvest';
}

export function pullWeed(state, bed, plot) {
  const p = plotAt(state, bed, plot);
  if (!p.weed) return null;
  p.weed = false;
  state.log.push(`Pulled a weed in bed ${bed + 1}, plot ${plot + 1}.`);
  return 'weed';
}

export function addCompost(state, bed, plot) {
  const p = plotAt(state, bed, plot);
  if (!p.tilled || p.crop === null || p.compost) return null;
  if (state.coins < COMPOST_COST) return 'poor';
  state.coins -= COMPOST_COST;
  p.compost = true;
  state.log.push(`Composted bed ${bed + 1}, plot ${plot + 1}.`);
  return 'compost';
}

export function refillCan(state) {
  if (state.can >= CAN_CAPACITY) return null;
  state.can = CAN_CAPACITY;
  state.log.push('Refilled the watering can at the well.');
  return 'refill';
}

export function buySeeds(state, cropId, count = 1) {
  const crop = CROPS[cropId];
  const cost = crop.seedCost * count;
  if (state.coins < cost) return 'poor';
  state.coins -= cost;
  state.seeds[cropId] += count;
  state.log.push(`Bought ${count} ${crop.name} seed${count > 1 ? 's' : ''} for ${cost} coins.`);
  return 'buy';
}

// Selling: in-season crops pay 25% more at the market stall.
export function sellPrice(state, cropId) {
  const crop = CROPS[cropId];
  const { season } = seasonOf(state);
  const bonus = crop.bestSeason === season ? 1.25 : 1;
  return Math.round(crop.sellPrice * bonus);
}

export function sellHarvest(state, cropId = null) {
  let total = 0;
  let count = 0;
  const ids = cropId ? [cropId] : CROP_ORDER;
  for (const id of ids) {
    const n = state.harvest[id];
    if (n > 0) {
      total += n * sellPrice(state, id);
      count += n;
      state.harvest[id] = 0;
    }
  }
  if (count === 0) return 'empty';
  state.coins += total;
  state.earned += total;
  state.log.push(`Sold ${count} harvest for ${total} coins.`);
  return 'sell';
}

// --- Overnight: growth, drying, weeds, weather, season change ---

function neighboursWeedy(state, bed, plot) {
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [db, dp] of dirs) {
    const b = bed + db;
    const p = plot + dp;
    if (b >= 0 && b < BEDS && p >= 0 && p < PLOTS_PER_BED && state.plots[b][p].weed) return true;
  }
  return false;
}

export function endDay(state) {
  if (state.over) return null;
  const { season } = seasonOf(state);
  const rained = state.weather === 'rainy';
  for (let b = 0; b < BEDS; b += 1) {
    for (let p = 0; p < PLOTS_PER_BED; p += 1) {
      const plot = state.plots[b][p];
      plot.justPlanted = false;
      if (plot.crop !== null && !isReady(plot)) {
        let gain = 0;
        if (rained || plot.water > 0) gain = 1;
        else gain = 0.5; // dry soil: half speed
        gain *= seasonGrowthMultiplier(CROPS[plot.crop], season);
        if (plot.compost) gain += 1;
        if (plot.weed || neighboursWeedy(state, b, p)) gain *= 0.5;
        plot.growth = Math.min(CROPS[plot.crop].growDays, plot.growth + gain);
      }
      // Soil dries one step overnight; rain re-wets everything.
      if (rained) plot.water = 2;
      else if (plot.water > 0) plot.water -= 1;
      // Weeds sprout overnight on empty tilled plots.
      if (plot.tilled && plot.crop === null && !plot.weed && state.rng() < 0.12) {
        plot.weed = true;
      }
    }
  }
  state.day += 1;
  state.can = CAN_CAPACITY; // a fresh can each morning
  const next = seasonOf(state);
  state.weather = state.forecast;
  state.forecast = drawWeather(state.rng, next.season);
  if (state.day > TOTAL_DAYS) {
    state.over = true;
    state.rank = rankFor(state);
    state.log.push(`The season is done. Rank: ${state.rank}.`);
  } else {
    state.log.push(`Day ${state.day} — ${next.season} ${next.dayInSeason}, ${state.weather}.`);
  }
  return 'day';
}

export function rankFor(state) {
  const score = state.earned + state.harvested * 2 + state.planted;
  if (score >= 700) return 'Master Gardener';
  if (score >= 500) return 'Head Gardener';
  if (score >= 320) return 'Skilled Grower';
  if (score >= 180) return 'Keen Gardener';
  if (score >= 80) return 'Sprouting Gardener';
  return 'First Sprout';
}

export function goalProgress(state) {
  return Math.min(1, state.earned / GOAL_COINS);
}

export function harvestValue(state) {
  let total = 0;
  for (const id of CROP_ORDER) total += state.harvest[id] * sellPrice(state, id);
  return total;
}

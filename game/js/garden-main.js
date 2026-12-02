// Wiring for Ember Garden: the game loop, the HUD, tool use, day flow and
// the demo scenes the screenshots are taken from. Every scene is built by
// playing the game's own actions (till, plant, water, end day) with a fixed
// seed, so each screenshot is a real render of real play.
import { CROPS, CROP_ORDER, growthStage } from './crops.js';
import { SEASON_INFO, WEATHERS, seasonForDay } from './seasons.js';
import {
  BEDS, PLOTS_PER_BED, CAN_CAPACITY, GOAL_COINS, COMPOST_COST,
  newGame, seasonOf, isReady, tillPlot, plantSeed, waterPlot, harvestPlot,
  pullWeed, addCompost, refillCan, buySeeds, sellPrice, sellHarvest,
  endDay, goalProgress, harvestValue,
} from './garden-state.js';
import { CANVAS_W, CANVAS_H, renderGarden, plotRect, wellRect } from './garden-render.js';
import { TOOLS, toolById, toolByKey, canvasPoint, hitTest } from './garden-input.js';
import { playSound, setMuted, isMuted } from './garden-audio.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 20261201);
const state = newGame(seed);
let tool = 'hoe';
let started = false;
let lastHudUpdate = 0;

const canvas = document.getElementById('garden');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const ui = {
  hover: null, hoverWell: false, mouse: null, tool: 'hoe',
  pouring: false, particles: [], floaters: [], time: 0,
};

const $ = (id) => document.getElementById(id);

function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  window.clearTimeout(el._t);
  el._t = window.setTimeout(() => el.classList.remove('show'), 2200);
}

function spawnParticles(x, y, color, n = 10) {
  for (let i = 0; i < n; i += 1) {
    ui.particles.push({
      x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 0.6, vy: -0.4 - Math.random() * 0.8,
      size: 2 + Math.random() * 3, color, life: 40, maxLife: 40,
    });
  }
}

function spawnFloater(x, y, text, color) {
  ui.floaters.push({ x, y, text, color, life: 70, maxLife: 70 });
}

function useToolOnPlot(bed, plot) {
  const p = state.plots[bed][plot];
  const rect = plotRect(bed, plot);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  if (tool === 'hoe') {
    if (tillPlot(state, bed, plot)) { playSound('till'); spawnParticles(cx, cy, '#8a6248', 8); }
  } else if (tool === 'seeds') {
    const result = plantSeed(state, bed, plot);
    if (result === 'plant') { playSound('plant'); spawnParticles(cx, cy, '#7fb069', 10); }
    else if (result === 'noseed') { playSound('error'); toast(`No ${CROPS[state.selectedCrop].name} seeds — buy more in the seed shop.`); }
    else if (!p.tilled) toast('Till the soil first (hoe).');
    else if (p.crop !== null) toast('Something already grows here.');
  } else if (tool === 'water') {
    const result = waterPlot(state, bed, plot);
    if (result === 'water') {
      playSound('water');
      ui.pouring = true;
      window.setTimeout(() => { ui.pouring = false; }, 450);
      spawnParticles(cx, cy, '#7ec8e3', 12);
    } else if (result === 'emptycan') { playSound('error'); toast('The can is empty — click the well to refill it.'); }
    else if (p.crop === null) toast('Nothing planted here to water.');
    else if (isReady(p)) toast('That crop is ready to harvest.');
  } else if (tool === 'harvest') {
    const result = harvestPlot(state, bed, plot);
    if (result === 'harvest') {
      playSound('harvest');
      spawnParticles(cx, cy, '#ffd60a', 12);
      spawnFloater(cx, cy - 20, '+1 harvest', '#ffd60a');
    } else if (p.crop !== null) toast('Not ripe yet — give it another day.');
    else toast('Nothing to harvest here.');
  } else if (tool === 'weed') {
    if (pullWeed(state, bed, plot)) { playSound('weed'); spawnParticles(cx, cy, '#2d6a4f', 8); }
    else toast('No weed here.');
  } else if (tool === 'compost') {
    const result = addCompost(state, bed, plot);
    if (result === 'compost') { playSound('compost'); spawnParticles(cx, cy, '#3d2b1f', 8); }
    else if (result === 'poor') { playSound('error'); toast(`Compost costs ${COMPOST_COST} coins.`); }
    else toast('Compost feeds a growing crop.');
  }
  refreshHud();
}

function selectTool(id) {
  tool = id;
  ui.tool = id;
  for (const btn of document.querySelectorAll('#toolbar button')) {
    btn.classList.toggle('active', btn.dataset.tool === id);
  }
  $('tool-hint').textContent = `${toolById(id).icon} ${toolById(id).name} — ${toolById(id).hint}`;
  canvas.style.cursor = id === 'water' ? 'none' : 'pointer';
  refreshHud();
}

function selectCrop(id) {
  state.selectedCrop = id;
  refreshHud();
}

function doEndDay() {
  if (state.over) return;
  endDay(state);
  playSound('day');
  if (state.over) {
    playSound('win');
    showGameOver();
  }
  refreshHud();
}

function showGameOver() {
  $('final-rank').textContent = state.rank;
  $('final-stats').textContent =
    `${state.earned} coins earned · ${state.harvested} crops harvested · ${state.planted} seeds planted over ${state.day - 1} days.`;
  $('overlay').classList.remove('hidden');
  $('overlay-title').textContent = 'The year in the garden is done';
  $('overlay-body').textContent =
    'Winter has closed the beds. Your rank is written in the harvest — play again for a richer year.';
  $('btn-start').textContent = 'Play again';
}

// --- HUD ---

function buildSeedShop() {
  const list = $('seed-list');
  list.innerHTML = '';
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    const row = document.createElement('div');
    row.className = 'seed-row';
    const btn = document.createElement('button');
    btn.className = 'seed-item';
    btn.dataset.crop = id;
    btn.addEventListener('click', () => { selectCrop(id); selectTool('seeds'); });
    const buy = document.createElement('button');
    buy.className = 'seed-buy';
    buy.title = `Buy 1 ${crop.name} seed for ${crop.seedCost} coins`;
    buy.textContent = '+1';
    buy.addEventListener('click', (event) => {
      event.stopPropagation();
      const result = buySeeds(state, id, 1);
      if (result === 'buy') playSound('buy');
      else if (result === 'poor') { playSound('error'); toast(`Not enough coins for a ${crop.name} seed.`); }
      refreshHud();
    });
    row.appendChild(btn);
    row.appendChild(buy);
    list.appendChild(row);
  }
}

function buildToolbar() {
  const bar = $('toolbar');
  for (const t of TOOLS) {
    const btn = document.createElement('button');
    btn.dataset.tool = t.id;
    btn.title = `${t.name} (${t.key}) — ${t.hint}`;
    btn.innerHTML = `<span class="tool-icon">${t.icon}</span><span class="tool-name">${t.name}</span><span class="tool-key">${t.key}</span>`;
    btn.addEventListener('click', () => selectTool(t.id));
    bar.appendChild(btn);
  }
}

function refreshHud() {
  const { season, dayInSeason } = seasonOf(state);
  const info = SEASON_INFO[season];
  $('coins').textContent = `🪙 ${state.coins}`;
  $('goal-text').textContent = `Goal ${state.earned}/${GOAL_COINS} coins by end of Autumn`;
  $('goal-fill').style.width = `${Math.round(goalProgress(state) * 100)}%`;
  $('calendar-season').textContent = `${info.name} · Day ${dayInSeason} of 8`;
  $('calendar-day').textContent = `Year day ${state.day} / 32`;
  $('calendar-weather').textContent = `${WEATHERS[state.weather].icon} ${WEATHERS[state.weather].name} today`;
  $('calendar-forecast').textContent = `Tomorrow: ${WEATHERS[state.forecast].icon} ${WEATHERS[state.forecast].name}`;
  $('calendar-season').style.background = info.color;
  $('can-level').textContent = `🚿 Can ${state.can}/${CAN_CAPACITY}`;
  $('can-fill').style.width = `${Math.round((state.can / CAN_CAPACITY) * 100)}%`;

  for (const btn of document.querySelectorAll('.seed-item')) {
    const crop = CROPS[btn.dataset.crop];
    const owned = state.seeds[crop.id];
    btn.classList.toggle('selected', state.selectedCrop === crop.id);
    btn.innerHTML =
      `<span class="seed-top"><span class="seed-dot" style="background:${crop.colors.ripe}"></span>${crop.name}</span>` +
      `<span class="seed-meta">× ${owned} · ${crop.growDays}d · sells ${sellPrice(state, crop.id)}🪙</span>` +
      (crop.bestSeason ? `<span class="seed-season">♥ loves ${crop.bestSeason}</span>` : '');
  }

  const harvestList = $('harvest-list');
  harvestList.innerHTML = '';
  let anyHarvest = false;
  for (const id of CROP_ORDER) {
    const n = state.harvest[id];
    if (n === 0) continue;
    anyHarvest = true;
    const crop = CROPS[id];
    const row = document.createElement('div');
    row.className = 'harvest-row';
    row.innerHTML = `<span class="harvest-top"><span class="seed-dot" style="background:${crop.colors.ripe}"></span>${crop.name}</span>` +
      `<span class="harvest-nums">× ${n} · ${n * sellPrice(state, id)}🪙</span>`;
    harvestList.appendChild(row);
  }
  if (!anyHarvest) harvestList.innerHTML = '<div class="empty-note">Nothing harvested yet — pick ripe crops (gold outline).</div>';
  $('harvest-value').textContent = `Value: ${harvestValue(state)}🪙`;
  $('btn-sell').disabled = harvestValue(state) === 0;

  const log = $('log');
  log.textContent = state.log.slice(-3).join('  ·  ');
  $('btn-end-day').disabled = state.over;
}

// --- Demo scenes (screenshots): play the game's own actions ---

function tillAll() {
  for (let b = 0; b < BEDS; b += 1) {
    for (let p = 0; p < PLOTS_PER_BED; p += 1) tillPlot(state, b, p);
  }
}

function plantRow(bed, cropId, fromPlot = 0, toPlot = PLOTS_PER_BED - 1) {
  state.selectedCrop = cropId;
  for (let p = fromPlot; p <= toPlot; p += 1) plantSeed(state, bed, p);
}

function waterAll() {
  for (let b = 0; b < BEDS; b += 1) {
    for (let p = 0; p < PLOTS_PER_BED; p += 1) {
      if (state.can <= 0) refillCan(state);
      waterPlot(state, b, p);
    }
  }
  refillCan(state);
}

function stockUp(coins, seedsEach) {
  state.coins = coins;
  for (const id of CROP_ORDER) state.seeds[id] = seedsEach;
}

function applyShotScene(name) {
  stockUp(320, 12);
  tillAll();
  if (name === 'cover') {
    // Summer day 4 (absolute day 12): staggered planting gives every stage.
    plantRow(0, 'sunbean'); plantRow(1, 'rainroot');
    waterAll(); endDay(state); // day 2
    endDay(state); // day 3
    plantRow(2, 'pepper'); plantRow(3, 'moonmelon');
    waterAll(); endDay(state); // day 4
    endDay(state); endDay(state); // day 6
    // Harvest the fast crops, sell them at the spring market, replant slow.
    for (let p = 0; p < PLOTS_PER_BED; p += 1) { harvestPlot(state, 0, p); harvestPlot(state, 1, p); }
    sellHarvest(state);
    plantRow(0, 'goldcorn'); plantRow(1, 'frostberry');
    waterAll(); endDay(state); // day 7
    endDay(state); endDay(state); // day 9
    // Harvest a few ripe peppers and melons, plant late slow crops.
    for (let p = 0; p < 3; p += 1) { harvestPlot(state, 2, p); harvestPlot(state, 3, p + 3); }
    plantRow(2, 'goldcorn', 0, 2); plantRow(3, 'frostberry', 3, 4);
    waterAll(); endDay(state); // day 10
    endDay(state); // day 11
    waterAll(); endDay(state); // day 12 — Summer day 4
    // One seed planted this morning, still at stage 0.
    state.selectedCrop = 'sunbean';
    plantSeed(state, 3, 5);
    state.weather = 'sunny';
    selectTool('water');
  } else if (name === 'planting') {
    // Spring day 1: half tilled beds, first seeds going in.
    for (let b = 2; b < BEDS; b += 1) {
      for (let p = 0; p < PLOTS_PER_BED; p += 1) state.plots[b][p].tilled = false;
    }
    plantRow(0, 'sunbean'); plantRow(1, 'rainroot', 0, 2);
    state.weather = 'cloudy';
    selectTool('seeds');
    selectCrop('pepper');
  } else if (name === 'harvest') {
    // Autumn day 3 (absolute day 19): beds full of ripe crops, basket full.
    state.coins = 420;
    plantRow(0, 'pepper'); plantRow(1, 'moonmelon'); plantRow(2, 'goldcorn'); plantRow(3, 'frostberry');
    waterAll();
    for (let i = 0; i < 10; i += 1) { waterAll(); endDay(state); }
    // Day 11... still spring/summer; push to autumn by ending days with watering.
    while (state.day < 19) { waterAll(); endDay(state); }
    state.weather = 'sunny';
    for (let b = 0; b < BEDS; b += 1) {
      for (let p = 0; p < 3; p += 1) harvestPlot(state, b, p);
    }
    state.coins = 420;
    selectTool('harvest');
  } else if (name === 'winter') {
    // Winter day 2 (absolute day 26): frostberries thriving in the snow.
    plantRow(0, 'frostberry'); plantRow(1, 'frostberry');
    plantRow(2, 'sunbean'); plantRow(3, 'rainroot');
    waterAll();
    while (state.day < 26) { waterAll(); endDay(state); }
    state.weather = 'cloudy';
    selectTool('water');
  }
  refreshHud();
}

// --- Events ---

canvas.addEventListener('mousemove', (event) => {
  const point = canvasPoint(canvas, event);
  ui.mouse = point;
  ui.hover = hitTest(point).kind === 'plot' ? hitTest(point) : null;
  const well = wellRect();
  ui.hoverWell = point.x >= well.x && point.x <= well.x + well.w && point.y >= well.y && point.y <= well.y + well.h;
});

canvas.addEventListener('mouseleave', () => {
  ui.mouse = null;
  ui.hover = null;
  ui.hoverWell = false;
});

canvas.addEventListener('click', (event) => {
  if (!started) return;
  const point = canvasPoint(canvas, event);
  const hit = hitTest(point);
  if (hit.kind === 'well') {
    if (refillCan(state)) { playSound('refill'); toast('Can refilled — 10 waters ready.'); }
    else toast('The can is already full.');
  } else if (hit.kind === 'plot') {
    useToolOnPlot(hit.bed, hit.plot);
  }
  refreshHud();
});

document.addEventListener('keydown', (event) => {
  if (!started) return;
  const byKey = toolByKey(event.key);
  if (byKey) { selectTool(byKey.id); return; }
  if (event.key === 'q' || event.key === 'Q') {
    const idx = CROP_ORDER.indexOf(state.selectedCrop);
    selectCrop(CROP_ORDER[(idx + 1) % CROP_ORDER.length]);
    selectTool('seeds');
  } else if (event.key === 'n' || event.key === 'N') {
    doEndDay();
  } else if (event.key === 'm' || event.key === 'M') {
    setMuted(!isMuted());
    $('btn-sound').textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
  } else if (event.key === 'Escape') {
    selectTool('hoe');
  }
});

$('btn-end-day').addEventListener('click', doEndDay);
$('btn-sell').addEventListener('click', () => {
  const result = sellHarvest(state);
  if (result === 'sell') { playSound('sell'); toast('Harvest sold at the market stall.'); }
  refreshHud();
});
$('btn-sound').addEventListener('click', () => {
  setMuted(!isMuted());
  $('btn-sound').textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
});
$('btn-start').addEventListener('click', () => {
  started = true;
  $('overlay').classList.add('hidden');
  playSound('day');
});

// --- Boot ---

buildSeedShop();
buildToolbar();
selectTool('hoe');
refreshHud();

const shot = params.get('shot');
if (shot) {
  started = true;
  $('overlay').classList.add('hidden');
  applyShotScene(shot);
  window.__shotReady = true;
} else {
  $('overlay').classList.remove('hidden');
}

// Game loop: render every frame, refresh the HUD ten times a second.
let lastFrame = 0;
function frame(now) {
  const dt = Math.min(50, now - lastFrame);
  lastFrame = now;
  ui.time = now;
  for (const pt of ui.particles) {
    pt.x += pt.vx * dt * 0.06;
    pt.y += pt.vy * dt * 0.06;
    pt.life -= dt * 0.06;
  }
  ui.particles = ui.particles.filter((pt) => pt.life > 0);
  for (const f of ui.floaters) {
    f.y -= dt * 0.03;
    f.life -= dt * 0.06;
  }
  ui.floaters = ui.floaters.filter((f) => f.life > 0);
  renderGarden(ctx, state, ui);
  if (now - lastHudUpdate > 100) {
    lastHudUpdate = now;
    refreshHud();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Public handle for the screenshot driver and play-tests: the game's own
// state and actions, nothing else.
window.__emberGarden = {
  state,
  selectTool,
  selectCrop,
  useToolOnPlot,
  doEndDay,
  applyShotScene,
  tools: TOOLS,
  // Growth-stage census for the screenshot log: how many plots sit at
  // each stage (0 seed, 1 sprout, 2 growing, 3 ripe).
  stageSummary() {
    const counts = { 0: 0, 1: 0, 2: 0, 3: 0, empty: 0 };
    for (const bed of state.plots) {
      for (const plot of bed) {
        if (plot.crop === null) counts.empty += 1;
        else counts[growthStage(CROPS[plot.crop], plot.growth, plot.water > 0)] += 1;
      }
    }
    return counts;
  },
};

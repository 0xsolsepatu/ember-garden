// Canvas rendering for Ember Garden: beds, soil, plants, weather, cursor.
// The beds are the hero: soil reads dry (pale, cracked) or wet (dark, glossy)
// at a glance, and every crop is recognisable at every growth stage by its
// own silhouette and colour.
import { CROPS, growthStage } from './crops.js';
import { SEASON_INFO, seasonForDay } from './seasons.js';
import { BEDS, PLOTS_PER_BED, isReady } from './garden-state.js';

export const CANVAS_W = 960;
export const CANVAS_H = 480;

// Bed geometry: four beds stacked, six plots each, the well at bottom right.
const BED_X = 24;
const BED_W = 640;
const BED_H = 84;
const BED_GAP = 10;
const BED_TOP = 30;
const PLOT_GAP = 6;
const PLOT_W = (BED_W - PLOT_GAP * (PLOTS_PER_BED - 1)) / PLOTS_PER_BED;
const WELL = { x: 724, y: 398, r: 40 };

export function plotRect(bed, plot) {
  return {
    x: BED_X + plot * (PLOT_W + PLOT_GAP),
    y: BED_TOP + bed * (BED_H + BED_GAP),
    w: PLOT_W,
    h: BED_H,
  };
}

export function wellRect() {
  return { x: WELL.x - WELL.r, y: WELL.y - WELL.r, w: WELL.r * 2, h: WELL.r * 2 };
}

export function plotAtPoint(x, y) {
  for (let b = 0; b < BEDS; b += 1) {
    for (let p = 0; p < PLOTS_PER_BED; p += 1) {
      const r = plotRect(b, p);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { bed: b, plot: p };
    }
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLeaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// One plant, drawn by crop and stage. Stage 0 is seeds in the soil,
// 1 a sprout, 2 a growing plant, 3 the mature plant with its fruit.
function drawPlant(ctx, crop, stage, cx, baseY, scale) {
  const c = crop.colors;
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);
  if (stage === 0) {
    ctx.fillStyle = '#5b3a29';
    for (const [dx, dy] of [[-8, -2], [0, -5], [8, -2]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stage === 1) {
    ctx.strokeStyle = c.leaf;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(0, -10, 0, -14);
    ctx.stroke();
    drawLeaf(ctx, 0, -12, 12, -0.7, c.sprout);
    drawLeaf(ctx, 0, -12, 12, 0.7 + Math.PI, c.sprout);
  } else if (stage === 2) {
    // Growing: a taller stem, broad leaves and the first bud in the
    // crop's ripe colour, so it reads as clearly bigger than a sprout.
    ctx.strokeStyle = c.leaf;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(3, -20, 0, -34);
    ctx.stroke();
    drawLeaf(ctx, 0, -16, 20, -0.8, c.leaf);
    drawLeaf(ctx, 0, -22, 20, 0.9 + Math.PI, c.leaf);
    drawLeaf(ctx, 0, -30, 16, -0.3, c.sprout);
    ctx.fillStyle = c.ripe;
    ctx.beginPath();
    ctx.arc(0, -36, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Mature: each crop's own silhouette.
    if (crop.id === 'goldcorn') {
      ctx.strokeStyle = '#588157';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(3, -22, 0, -44);
      ctx.stroke();
      drawLeaf(ctx, 0, -18, 20, -0.9, '#588157');
      drawLeaf(ctx, 0, -26, 20, 1.0 + Math.PI, '#588157');
      ctx.fillStyle = c.ripe;
      ctx.beginPath();
      ctx.ellipse(-6, -26, 6, 12, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(7, -32, 6, 12, 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop.id === 'moonmelon') {
      ctx.strokeStyle = c.leaf;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-14, -8, -22, -4);
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(14, -10, 24, -6);
      ctx.stroke();
      drawLeaf(ctx, -10, -6, 14, -0.6, c.leaf);
      drawLeaf(ctx, 10, -8, 14, 0.6 + Math.PI, c.leaf);
      ctx.fillStyle = c.ripe;
      ctx.beginPath();
      ctx.arc(-16, -2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d6a4f';
      ctx.beginPath();
      ctx.arc(18, -4, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop.id === 'frostberry') {
      ctx.strokeStyle = c.leaf;
      ctx.lineWidth = 3;
      for (const a of [-0.9, -0.3, 0.3, 0.9]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.sin(a) * 12, -16, Math.sin(a) * 18, -26);
        ctx.stroke();
      }
      ctx.fillStyle = c.ripe;
      for (const [dx, dy] of [[-14, -18], [-6, -28], [6, -24], [14, -16], [0, -32]]) {
        ctx.beginPath();
        ctx.arc(dx, dy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-14, -18, 1.5, 0, Math.PI * 2);
      ctx.arc(6, -24, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (crop.id === 'pepper') {
      ctx.strokeStyle = c.leaf;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(0, -18, 0, -28);
      ctx.stroke();
      drawLeaf(ctx, 0, -12, 16, -0.8, c.leaf);
      drawLeaf(ctx, 0, -16, 16, 0.8 + Math.PI, c.leaf);
      drawLeaf(ctx, 0, -24, 13, -0.2, c.leaf);
      ctx.fillStyle = c.ripe;
      for (const [dx, dy] of [[-9, -20], [8, -26], [0, -32]]) {
        ctx.beginPath();
        ctx.ellipse(dx, dy, 4.5, 7, dx * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (crop.id === 'rainroot') {
      ctx.strokeStyle = c.leaf;
      ctx.lineWidth = 3;
      for (const a of [-0.7, 0, 0.7]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.sin(a) * 10, -14, Math.sin(a) * 16, -24);
        ctx.stroke();
      }
      ctx.fillStyle = c.ripe;
      ctx.beginPath();
      ctx.arc(-8, -4, 5, 0, Math.PI * 2);
      ctx.arc(7, -3, 5, 0, Math.PI * 2);
      ctx.arc(0, -6, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // sunbean: a vine with yellow pods.
      ctx.strokeStyle = c.leaf;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-8, -18, 2, -34);
      ctx.stroke();
      drawLeaf(ctx, 0, -14, 14, -0.8, c.leaf);
      drawLeaf(ctx, 0, -22, 14, 0.9 + Math.PI, c.leaf);
      ctx.fillStyle = c.ripe;
      for (const [dx, dy] of [[-6, -26], [5, -32], [-2, -18]]) {
        ctx.beginPath();
        ctx.ellipse(dx, dy, 3.5, 6, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawSoil(ctx, rect, plot, hover) {
  const { x, y, w, h } = rect;
  if (!plot.tilled) {
    ctx.fillStyle = '#7da65c';
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.fillStyle = '#8fb96e';
    ctx.beginPath();
    ctx.arc(x + w * 0.3, y + h * 0.35, 5, 0, Math.PI * 2);
    ctx.arc(x + w * 0.65, y + h * 0.6, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (plot.water === 2) {
    ctx.fillStyle = '#4a3226'; // wet soil: dark and glossy
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, x + 4, y + 4, w - 8, 10, 5);
    ctx.fill();
  } else if (plot.water === 1) {
    ctx.fillStyle = '#6b4a33'; // damp soil
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
  } else {
    ctx.fillStyle = '#8a6248'; // dry soil: pale with cracks
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,35,20,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.25, y + h * 0.3);
    ctx.lineTo(x + w * 0.4, y + h * 0.55);
    ctx.lineTo(x + w * 0.35, y + h * 0.75);
    ctx.moveTo(x + w * 0.7, y + h * 0.25);
    ctx.lineTo(x + w * 0.6, y + h * 0.5);
    ctx.stroke();
  }
  if (plot.compost) {
    ctx.fillStyle = '#3d2b1f';
    for (const [dx, dy] of [[0.15, 0.8], [0.5, 0.85], [0.8, 0.78]]) {
      ctx.beginPath();
      ctx.arc(x + w * dx, y + h * dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (hover) {
    ctx.strokeStyle = '#fff8e7';
    ctx.lineWidth = 3;
    roundRect(ctx, x + 1, y + 1, w - 2, h - 2, 8);
    ctx.stroke();
  }
  if (isReady(plot)) {
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 7);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawWeeds(ctx, rect) {
  const { x, y, w, h } = rect;
  ctx.strokeStyle = '#2d6a4f';
  ctx.lineWidth = 2;
  for (const [fx, fy, lean] of [[0.3, 0.5, -0.4], [0.5, 0.45, 0.2], [0.68, 0.55, 0.5]]) {
    ctx.beginPath();
    ctx.moveTo(x + w * fx, y + h * fy);
    ctx.quadraticCurveTo(x + w * fx + lean * 12, y + h * fy - 12, x + w * fx + lean * 18, y + h * fy - 20);
    ctx.stroke();
  }
}

// The watering can the player holds: drawn just above the cursor when the
// can is the active tool, ember-orange so it stands out from the green
// plants, with droplets while watering.
export function drawWateringCan(ctx, x, y, pouring) {
  ctx.save();
  ctx.translate(x + 8, y - 22);
  ctx.scale(1.35, 1.35);
  ctx.fillStyle = '#e4572e';
  roundRect(ctx, -16, -12, 30, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#c7441f';
  ctx.beginPath();
  ctx.moveTo(14, -6);
  ctx.lineTo(30, 2);
  ctx.lineTo(14, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8f2f14';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-16, -2, 8, Math.PI * 0.6, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.arc(-2, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  if (pouring) {
    ctx.fillStyle = '#7ec8e3';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(32 + i * 3, 10 + i * 7, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawWell(ctx, state, hover) {
  const { x, y, r } = WELL;
  ctx.fillStyle = '#8a6248';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6fb3d8';
  ctx.beginPath();
  ctx.arc(x, y, r - 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(x - 12, y - 14, 14, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5b3a29';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - r - 4, y - 18);
  ctx.lineTo(x - r - 4, y - 52);
  ctx.moveTo(x + r + 4, y - 18);
  ctx.lineTo(x + r + 4, y - 52);
  ctx.stroke();
  ctx.fillStyle = '#a34a28';
  ctx.beginPath();
  ctx.moveTo(x - r - 12, y - 52);
  ctx.lineTo(x + r + 12, y - 52);
  ctx.lineTo(x, y - 78);
  ctx.closePath();
  ctx.fill();
  // Well labels on a dark pill so they read on any season's ground.
  ctx.fillStyle = 'rgba(61,43,31,0.78)';
  roundRect(ctx, x - 52, y + r + 6, 104, 36, 8);
  ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WELL', x, y + r + 20);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('click to refill the can', x, y + r + 36);
  if (hover) {
    ctx.strokeStyle = '#fff8e7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  void state;
}

function drawWeatherOverlay(ctx, state, time) {
  if (state.weather === 'rainy') {
    ctx.strokeStyle = 'rgba(174,194,224,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 40; i += 1) {
      const rx = ((i * 173 + time * 0.35) % (CANVAS_W + 40)) - 20;
      const ry = (i * 97 + time * 0.9) % (CANVAS_H + 40) - 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
      ctx.stroke();
    }
  } else if (state.weather === 'sunny') {
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.arc(CANVAS_W - 60, 46, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,10,0.6)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + time * 0.0002;
      ctx.beginPath();
      ctx.moveTo(CANVAS_W - 60 + Math.cos(a) * 32, 46 + Math.sin(a) * 32);
      ctx.lineTo(CANVAS_W - 60 + Math.cos(a) * 42, 46 + Math.sin(a) * 42);
      ctx.stroke();
    }
  }
  const { season } = seasonForDay(state.day);
  if (season === 'winter') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 36; i += 1) {
      const sx = (i * 211 + time * 0.05) % (CANVAS_W + 20) - 10;
      const sy = (i * 131 + time * 0.16) % (CANVAS_H + 20) - 10;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Full frame: ground, beds, plants, well, weather, particles, cursor tool.
export function renderGarden(ctx, state, ui) {
  const { season: seasonKey } = seasonForDay(state.day);
  const info = SEASON_INFO[seasonKey] || SEASON_INFO.spring;
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, info.sky);
  sky.addColorStop(1, '#fdf6e3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Rolling ground.
  ctx.fillStyle = info.ground;
  ctx.beginPath();
  ctx.moveTo(0, CANVAS_H - 40);
  ctx.quadraticCurveTo(CANVAS_W / 2, CANVAS_H - 70, CANVAS_W, CANVAS_H - 40);
  ctx.lineTo(CANVAS_W, CANVAS_H);
  ctx.lineTo(0, CANVAS_H);
  ctx.closePath();
  ctx.fill();

  // Bed labels and plots.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (let b = 0; b < BEDS; b += 1) {
    for (let p = 0; p < PLOTS_PER_BED; p += 1) {
      const rect = plotRect(b, p);
      const plot = state.plots[b][p];
      const hover = ui.hover && ui.hover.bed === b && ui.hover.plot === p;
      drawSoil(ctx, rect, plot, hover);
      if (plot.crop !== null) {
        const crop = CROPS[plot.crop];
        const stage = growthStage(crop, plot.growth, plot.water > 0);
        drawPlant(ctx, crop, stage, rect.x + rect.w / 2, rect.y + rect.h - 12, 1);
      }
      if (plot.weed) drawWeeds(ctx, rect);
    }
  }

  drawWell(ctx, state, ui.hoverWell);

  // Particles (water drops, sparkles) and floating texts.
  for (const pt of ui.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  drawWeatherOverlay(ctx, state, ui.time);

  // The tool in hand, drawn at the cursor.
  if (ui.mouse && ui.tool === 'water') {
    drawWateringCan(ctx, ui.mouse.x, ui.mouse.y, ui.pouring);
  }
}

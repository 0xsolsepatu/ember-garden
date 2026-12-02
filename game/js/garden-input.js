// Mouse and keyboard input for Ember Garden.
// Tools: 1 hoe, 2 seeds, 3 watering can, 4 harvest, 5 weed puller, 6 compost.
// Click a plot to use the held tool; click the well to refill the can.
// Q cycles the seed, N ends the day, M mutes, Esc puts the tool away.
import { plotAtPoint, wellRect } from './garden-render.js';

export const TOOLS = [
  { id: 'hoe', key: '1', name: 'Hoe', icon: '⛏', hint: 'Till soil' },
  { id: 'seeds', key: '2', name: 'Seeds', icon: '🌱', hint: 'Plant the selected seed' },
  { id: 'water', key: '3', name: 'Watering Can', icon: '🚿', hint: 'Water a crop' },
  { id: 'harvest', key: '4', name: 'Harvest', icon: '🧺', hint: 'Pick ripe crops' },
  { id: 'weed', key: '5', name: 'Weed Puller', icon: '🌿', hint: 'Pull weeds' },
  { id: 'compost', key: '6', name: 'Compost', icon: '🍂', hint: 'Feed a crop (+1 growth/day)' },
];

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) ?? TOOLS[0];
}

export function toolByKey(key) {
  return TOOLS.find((t) => t.key === key) ?? null;
}

// Convert a mouse event on the canvas element to canvas coordinates,
// accounting for the canvas's displayed size versus its pixel size.
export function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

// What did the player click on: a plot, the well, or empty ground?
export function hitTest(point) {
  const plot = plotAtPoint(point.x, point.y);
  if (plot) return { kind: 'plot', ...plot };
  const well = wellRect();
  if (point.x >= well.x && point.x <= well.x + well.w && point.y >= well.y && point.y <= well.y + well.h) {
    return { kind: 'well' };
  }
  return { kind: 'none' };
}

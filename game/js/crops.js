// Crop catalogue for Ember Garden: every crop's economy, schedule and seasons.
// A crop pays off on its own schedule: fast cheap Sunbeans fund the slow, rich
// Goldcorn that spans a season change, so each day asks what to plant now versus
// what the coming season rewards.
export const CROPS = {
  sunbean: {
    id: 'sunbean', name: 'Sunbean', seedCost: 3, sellPrice: 7, growDays: 2, waterPerDay: 1,
    bestSeason: null, worstSeason: null,
    blurb: 'Quick and cheerful. Pays for itself in two days, any season.',
    colors: { sprout: '#7fb069', leaf: '#4e9b47', ripe: '#f2c14e' },
  },
  rainroot: {
    id: 'rainroot', name: 'Rainroot', seedCost: 5, sellPrice: 13, growDays: 3, waterPerDay: 1,
    bestSeason: 'spring', worstSeason: 'summer',
    blurb: 'Loves spring rain. Wilts a little under summer sun.',
    colors: { sprout: '#8ecae6', leaf: '#2a9d8f', ripe: '#e07a5f' },
  },
  pepper: {
    id: 'pepper', name: 'Ember Pepper', seedCost: 8, sellPrice: 20, growDays: 4, waterPerDay: 1,
    bestSeason: 'summer', worstSeason: 'winter',
    blurb: 'Hot and proud. Summer makes it grow half again as fast.',
    colors: { sprout: '#90be6d', leaf: '#43aa8b', ripe: '#e4572e' },
  },
  frostberry: {
    id: 'frostberry', name: 'Frostberry', seedCost: 8, sellPrice: 22, growDays: 4, waterPerDay: 1,
    bestSeason: 'winter', worstSeason: 'summer',
    blurb: 'Sweetest after frost. Summer heat slows it right down.',
    colors: { sprout: '#a3c4f3', leaf: '#5e60ce', ripe: '#b8e0ff' },
  },
  moonmelon: {
    id: 'moonmelon', name: 'Moonmelon', seedCost: 14, sellPrice: 38, growDays: 5, waterPerDay: 2,
    bestSeason: 'summer', worstSeason: 'winter',
    blurb: 'A slow, thirsty giant. Worth a fortune at the summer market.',
    colors: { sprout: '#95d5b2', leaf: '#2d6a4f', ripe: '#74c69d' },
  },
  goldcorn: {
    id: 'goldcorn', name: 'Goldcorn', seedCost: 20, sellPrice: 65, growDays: 8, waterPerDay: 1,
    bestSeason: 'summer', worstSeason: 'winter',
    blurb: 'The long bet: eight days spanning a season change, the richest harvest.',
    colors: { sprout: '#b5e48c', leaf: '#588157', ripe: '#ffd60a' },
  },
};

export const CROP_ORDER = ['sunbean', 'rainroot', 'pepper', 'frostberry', 'moonmelon', 'goldcorn'];

// Growth stages shown on the plant: 0 seed, 1 sprout, 2 growing, 3 mature/ready.
export function growthStage(crop, growth, wateredToday) {
  if (growth >= crop.growDays) return 3;
  if (growth >= crop.growDays * 0.66) return 2;
  if (growth >= crop.growDays * 0.33) return 1;
  return 0;
}

// Season multiplier: the crop's best season grows half again as fast,
// its worst season half as fast, everything else at full speed.
export function seasonGrowthMultiplier(crop, season) {
  if (crop.bestSeason === season) return 1.5;
  if (crop.worstSeason === season) return 0.5;
  return 1;
}

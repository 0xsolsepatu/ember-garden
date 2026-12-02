// Seasons, weather and the calendar for Ember Garden.
// Four seasons of 8 days each. Weather is drawn each morning from a seeded
// random stream so a screenshot scene replays the same sky every time:
// rain waters every plot for free, sun dries the soil faster.
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_DAYS = 8;
export const TOTAL_DAYS = SEASONS.length * SEASON_DAYS; // 32

export const SEASON_INFO = {
  spring: { name: 'Spring', color: '#8ecae6', sky: '#bde0fe', ground: '#a7c957', blurb: 'Soft rain wakes the beds.' },
  summer: { name: 'Summer', color: '#f4a261', sky: '#ffe8a3', ground: '#bcb96a', blurb: 'Long sun, thirsty soil.' },
  autumn: { name: 'Autumn', color: '#e76f51', sky: '#ffd6a5', ground: '#b08968', blurb: 'Golden light, fat harvests.' },
  winter: { name: 'Winter', color: '#90a8d0', sky: '#dfe7f3', ground: '#e9edf2', blurb: 'Frost on the beds. Only the hardy thrive.' },
};

export const WEATHERS = {
  sunny: { name: 'Sunny', icon: '☀', rain: false },
  cloudy: { name: 'Cloudy', icon: '☁', rain: false },
  rainy: { name: 'Rainy', icon: '🌧', rain: true },
};

// Season and day-of-season for an absolute day number (1-based).
export function seasonForDay(day) {
  const index = Math.floor((day - 1) / SEASON_DAYS) % SEASONS.length;
  return { season: SEASONS[index], dayInSeason: ((day - 1) % SEASON_DAYS) + 1 };
}

// Pick tomorrow's weather from the seeded stream. Rain is likelier in
// spring, sun likelier in summer — the forecast the calendar shows.
export function drawWeather(rng, season) {
  const roll = rng();
  if (season === 'spring') return roll < 0.45 ? 'rainy' : roll < 0.8 ? 'cloudy' : 'sunny';
  if (season === 'summer') return roll < 0.12 ? 'rainy' : roll < 0.45 ? 'cloudy' : 'sunny';
  if (season === 'autumn') return roll < 0.3 ? 'rainy' : roll < 0.65 ? 'cloudy' : 'sunny';
  return roll < 0.35 ? 'rainy' : roll < 0.6 ? 'cloudy' : 'sunny'; // winter: cold rain/sleet
}

// A small deterministic RNG (mulberry32) so demo scenes and replays agree.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

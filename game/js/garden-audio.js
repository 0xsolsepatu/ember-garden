// Synthesised sounds for Ember Garden: no audio files, every sound is a
// small WebAudio patch built at run time. The game stays silent until the
// player's first click (browsers require a gesture before audio).
let audioCtx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  return audioCtx;
}

function tone(freq, duration, type, volume, when = 0, slideTo = null) {
  if (muted) return;
  const ctx = ensureCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

function noiseBurst(duration, volume, filterFreq) {
  if (muted) return;
  const ctx = ensureCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
}

// One named sound per game action. Callers pass the action name only.
export function playSound(name) {
  switch (name) {
    case 'till':
      noiseBurst(0.12, 0.25, 500);
      break;
    case 'plant':
      tone(520, 0.12, 'sine', 0.2, 0, 780);
      break;
    case 'water':
      noiseBurst(0.35, 0.2, 1800);
      tone(300, 0.2, 'sine', 0.06, 0, 180);
      break;
    case 'harvest':
      tone(660, 0.1, 'triangle', 0.22);
      tone(880, 0.16, 'triangle', 0.22, 0.08);
      break;
    case 'sell':
      tone(880, 0.1, 'square', 0.1);
      tone(1174, 0.18, 'square', 0.1, 0.09);
      break;
    case 'buy':
      tone(740, 0.1, 'triangle', 0.18);
      break;
    case 'weed':
      noiseBurst(0.15, 0.2, 900);
      break;
    case 'compost':
      noiseBurst(0.2, 0.18, 400);
      break;
    case 'refill':
      tone(420, 0.1, 'sine', 0.15, 0, 640);
      tone(640, 0.14, 'sine', 0.15, 0.1, 880);
      break;
    case 'day':
      tone(523, 0.14, 'triangle', 0.2);
      tone(659, 0.14, 'triangle', 0.2, 0.12);
      tone(784, 0.22, 'triangle', 0.2, 0.24);
      break;
    case 'error':
      tone(180, 0.16, 'square', 0.12, 0, 140);
      break;
    case 'win':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.2, i * 0.13));
      break;
    default:
      break;
  }
}

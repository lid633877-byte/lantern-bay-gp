// Procedural WebAudio: engine hum, countdown beeps, item jingles, boost
// whoosh, spin slide and a finish fanfare. No audio files, works offline.

import { G } from './state.js';

let ctx = null;
let engineOsc = null;
let engineGain = null;
let engineFilter = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 700;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();
}

// Called every frame: pitch and volume follow the kart's speed.
export function updateEngine(speedPercent, boosting) {
  if (!ctx || !engineOsc) return;
  const on = !G.muted && (G.mode === 'racing' || G.mode === 'countdown') && !G.paused;
  const target = on ? 0.028 + speedPercent * 0.05 : 0;
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + speedPercent * 165 + (boosting ? 40 : 0), ctx.currentTime, 0.05);
  engineFilter.frequency.setTargetAtTime(500 + speedPercent * 1400, ctx.currentTime, 0.1);
}

function tone(freq, dur, type = 'square', vol = 0.12, when = 0, slideTo = null) {
  if (!ctx || G.muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.14, fromHz = 400, toHz = 2400) {
  if (!ctx || G.muted) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(fromHz, t);
  filter.frequency.exponentialRampToValueAtTime(toHz, t + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  countBeep() { tone(440, 0.16, 'square', 0.14); },
  goBeep() { tone(880, 0.45, 'square', 0.16); },
  pickup() { tone(660, 0.09, 'square', 0.1); tone(990, 0.12, 'square', 0.1, 0.08); },
  itemReady() { tone(784, 0.1, 'triangle', 0.14); tone(1175, 0.16, 'triangle', 0.14, 0.09); },
  boost() { noise(0.55, 0.16, 300, 3200); tone(220, 0.4, 'sawtooth', 0.05, 0, 660); },
  driftReady() { tone(1319, 0.12, 'triangle', 0.12); },
  bump() { tone(110, 0.18, 'sine', 0.22, 0, 55); noise(0.12, 0.1, 900, 200); },
  spin() { tone(900, 0.7, 'square', 0.09, 0, 180); },
  shieldUp() { tone(523, 0.14, 'triangle', 0.13); tone(1047, 0.22, 'triangle', 0.13, 0.1); },
  shieldPop() { noise(0.25, 0.14, 1800, 500); tone(1568, 0.2, 'triangle', 0.1); },
  firework() { noise(0.4, 0.12, 600, 3800); },
  explosion() { noise(0.45, 0.2, 1600, 120); tone(90, 0.4, 'sine', 0.2, 0, 40); },
  lap() { tone(659, 0.12, 'square', 0.11); tone(988, 0.2, 'square', 0.11, 0.11); },
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.15, i * 0.16));
  },
};

// LANTERN BAY GP — entry point. Wires input, audio, race updates, rendering
// and the HUD into one requestAnimationFrame loop. Offline, no assets.

import { G, initTrack, resetRace, showBanner } from './state.js';
import { initInput, input } from './input.js';
import { render, updateParticles } from './render.js';
import { drawHud, START_BTN, AGAIN_BTN } from './hud.js';
import { updateRace, playerBoosting } from './karts.js';
import { ensureAudio, updateEngine, sfx } from './audio.js';
import { stageShot } from './shots.js';
import { MAX_SPEED } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

initTrack();
resetRace();
G.mode = 'title';

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

function startRace() {
  ensureAudio();
  resetRace();
}

function inside(btn, x, y) {
  return x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h;
}

initInput(canvas, {
  onAnyInput: () => ensureAudio(),
  onPause: () => {
    if (G.mode === 'racing' || G.mode === 'countdown') G.paused = !G.paused;
  },
  onRestart: () => { if (G.mode !== 'title') startRace(); },
  onMute: () => { G.muted = !G.muted; },
  onClick: (x, y) => {
    if (G.mode === 'title' && inside(START_BTN, x, y)) { startRace(); return; }
    if (G.mode === 'finished' && inside(AGAIN_BTN, x, y)) { startRace(); return; }
    if (G.mode === 'racing') input.itemQueued = true;
  },
});

let lastCountdownBeep = 4;
function updateCountdown(dt) {
  G.countdown -= dt;
  const n = Math.ceil(G.countdown - 0.6);
  if (G.countdown > 0.6 && n < lastCountdownBeep && n >= 1) {
    lastCountdownBeep = n;
    sfx.countBeep();
  }
  if (G.countdown <= 0) {
    G.mode = 'racing';
    G.lapStart = 0;
    lastCountdownBeep = 4;
    showBanner('GO!', 0.9);
    sfx.goBeep();
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.wall += dt;
  if (!G.frozen && !G.paused) {
    if (G.mode === 'countdown') updateCountdown(dt);
    else if (G.mode === 'racing') updateRace(dt);
    else if (G.mode === 'finished') {
      // Coast to a stop behind the results panel.
      G.speed = Math.max(0, G.speed - MAX_SPEED * 0.35 * dt);
      G.playerZ += G.speed * dt;
      for (const r of G.racers.slice(1)) {
        r.speed = Math.max(0, r.speed - MAX_SPEED * 0.3 * dt);
        r.z += r.speed * dt;
      }
    }
    updateParticles(dt);
  }
  updateEngine(G.speed / MAX_SPEED, playerBoosting());
  render(ctx);
  drawHud(ctx);
}
requestAnimationFrame(frame);

// Test hook: lets the playtest script drive and assert real race state.
window.__lantern = { G, resetRace, startRace, stageShot };

// Shared race state: one object every module reads and updates.

import { ROSTER, TOTAL_LAPS, SEG_LEN } from './config.js';
import { buildTrack, trackOutline } from './track.js';

export const G = {
  mode: 'title', // title | countdown | racing | finished
  paused: false,
  frozen: false, // screenshot staging holds the scene still
  time: 0,       // race clock (seconds, racing only)
  wall: 0,       // always-running clock for animation
  track: null,
  outline: null,
  racers: [],
  playerZ: 0,    // total progress in world units (grid slots start negative)
  playerX: 0,    // road offset: -1..1 is on the road
  speed: 0,
  steerVis: 0,
  shake: 0,
  lap: 1,
  position: 6,
  bestLap: null,
  lapStart: 0,
  countdown: 0,
  banner: '',
  bannerUntil: 0,
  heldItem: null,
  rouletteUntil: 0,
  shield: false,
  boostUntil: 0,
  spinUntil: 0,
  bumpCooldownUntil: 0,
  drifting: false,
  driftCharge: 0,
  driftDir: 0,
  boxesTaken: new Map(), // "seg:box" -> respawn wall time
  slicks: [],            // {z (mod track), offset, born}
  fireworks: [],         // {z (total), offset, born}
  particles: [],
  finishOrder: [],       // racer indexes in finishing order
  results: null,
  skyOffset: 0,
  hillOffset: 0,
  coverTitle: false, // screenshot staging: game-name ribbon on the cover
  padCooldownUntil: 0,
  muted: false,
  stats: { itemsUsed: 0, drifts: 0, spins: 0, bumps: 0 },
};

export function initTrack() {
  G.track = buildTrack();
  G.outline = trackOutline(G.track);
}

// Grid slots: two columns behind the line. You start 6th, with traffic ahead
// to hunt down — and a full grid for the start screenshot.
const GRID = [
  { slot: 5, offset: 0.42 },   // YOU
  { slot: 0, offset: -0.42 },  // MIRA pole
  { slot: 1, offset: 0.42 },   // JUN
  { slot: 2, offset: -0.42 },  // SABLE
  { slot: 3, offset: 0.42 },   // PIKE
  { slot: 4, offset: -0.42 },  // ROOK
  { slot: 6, offset: -0.42 },  // OTTO
  { slot: 7, offset: 0.42 },   // WREN
];

export function resetRace() {
  G.mode = 'countdown';
  G.paused = false;
  G.time = 0;
  G.countdown = 3.6;
  G.speed = 0;
  G.playerX = GRID[0].offset;
  G.playerZ = -(GRID[0].slot * 2.2 + 2) * SEG_LEN;
  G.lap = 1;
  G.position = 6;
  G.bestLap = null;
  G.lapStart = 0;
  G.banner = '';
  G.heldItem = null;
  G.rouletteUntil = 0;
  G.shield = false;
  G.boostUntil = 0;
  G.spinUntil = 0;
  G.drifting = false;
  G.driftCharge = 0;
  G.boxesTaken.clear();
  G.slicks = [];
  G.fireworks = [];
  G.particles = [];
  G.finishOrder = [];
  G.results = null;
  G.coverTitle = false;
  G.padCooldownUntil = 0;
  G.stats = { itemsUsed: 0, drifts: 0, spins: 0, bumps: 0 };
  G.racers = ROSTER.map((r, i) => ({
    index: i,
    name: r.name,
    body: r.body, dark: r.dark, helmet: r.helmet, stripe: r.stripe,
    z: -(GRID[i].slot * 2.2 + 2) * SEG_LEN,
    offset: GRID[i].offset,
    targetOffset: GRID[i].offset,
    speed: 0,
    skill: i === 0 ? 1 : 0.90 + ((i * 37) % 10) * 0.011, // 0.90..0.999
    wanderPhase: i * 1.7,
    spinUntil: 0,
    boostUntil: 0,
    itemTimer: 6 + i * 3.1,
    finished: false,
    finishTime: null,
    wheelSpin: 0,
  }));
}

export function racerLap(z) {
  const lap = Math.floor(z / G.track.trackLength) + 1;
  return Math.max(1, Math.min(TOTAL_LAPS, lap));
}

export function showBanner(text, seconds = 1.6) {
  G.banner = text;
  G.bannerUntil = G.wall + seconds;
}

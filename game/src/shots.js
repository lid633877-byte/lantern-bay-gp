// Deterministic screenshot staging (?shot=cover|grid|item|finish).
// Each scene is a real render of the game's own code, frozen mid-action:
// the cover is a drift-boost chase with the item row ahead, then the start
// grid under the gantry, a shield/oil moment, and the finish standings.

import { SEG_LEN, MAX_SPEED } from './config.js';
import { G, resetRace, showBanner } from './state.js';
import { spawnWorldParticles } from './items.js';

function placeRacer(index, z, offset, opts = {}) {
  const r = G.racers[index];
  r.z = z;
  r.offset = offset;
  r.targetOffset = offset;
  r.speed = opts.speed ?? MAX_SPEED * 0.9;
  r.spinUntil = opts.spin ? G.wall + 99 : 0;
  r.boostUntil = opts.boost ? G.wall + 99 : 0;
  r.finished = false;
  r.finishTime = null;
}

export function stageShot(name) {
  resetRace();
  G.frozen = true;
  const trackLen = G.track.trackLength;
  if (name === 'grid') {
    // On the grid under the FINISH gantry, lights green, GO!
    G.mode = 'countdown';
    G.countdown = 0.5;
    G.position = 6;
    G.lap = 1;
    G.time = 0;
    G.heldItem = null;
    return true;
  }
  if (name === 'cover') {
    // Lap 2, drift-boosting through the harbor sweeper, three rivals ahead,
    // a row of item boxes coming up, TURBO ready in the slot.
    G.mode = 'racing';
    G.playerZ = trackLen + 88 * SEG_LEN;
    G.playerX = -0.18;
    G.speed = MAX_SPEED * 1.24;
    G.lap = 2;
    G.position = 4;
    G.time = 38.4;
    G.heldItem = 'turbo';
    G.drifting = true;
    G.driftDir = 1;
    G.driftCharge = 1.3;
    G.steerVis = 0.8;
    G.boostUntil = G.wall + 99;
    placeRacer(1, G.playerZ + 19 * SEG_LEN, 0.34, { boost: true });
    placeRacer(2, G.playerZ + 12 * SEG_LEN, -0.42);
    placeRacer(3, G.playerZ + 7 * SEG_LEN, 0.52);
    placeRacer(4, G.playerZ - 9 * SEG_LEN, -0.3);
    placeRacer(5, G.playerZ - 16 * SEG_LEN, 0.25);
    placeRacer(6, G.playerZ - 24 * SEG_LEN, -0.5);
    placeRacer(7, G.playerZ - 33 * SEG_LEN, 0.1);
    G.racers[0].z = G.playerZ;
    showBanner('DRIFT BOOST!', 99);
    spawnWorldParticles(G.playerZ - SEG_LEN, G.playerX - 0.35, 26, ['#4cc9f0', '#e6f7ff', '#ffc53d'], { size: 52, life: 99 });
    return true;
  }
  if (name === 'item') {
    // Shield bubble up, a rival spinning on an oil slick ahead, OIL in hand.
    G.mode = 'racing';
    G.playerZ = trackLen + 492 * SEG_LEN;
    G.playerX = 0.12;
    G.speed = MAX_SPEED * 0.96;
    G.lap = 2;
    G.position = 2;
    G.time = 51.7;
    G.heldItem = 'oil';
    G.shield = true;
    G.steerVis = -0.4;
    placeRacer(1, G.playerZ + 15 * SEG_LEN, -0.3);
    placeRacer(2, G.playerZ + 8 * SEG_LEN, 0.38, { spin: true });
    placeRacer(3, G.playerZ - 8 * SEG_LEN, -0.45);
    placeRacer(4, G.playerZ - 15 * SEG_LEN, 0.3);
    placeRacer(5, G.playerZ - 22 * SEG_LEN, -0.15);
    placeRacer(6, G.playerZ - 30 * SEG_LEN, 0.5);
    placeRacer(7, G.playerZ - 39 * SEG_LEN, -0.35);
    G.racers[0].z = G.playerZ;
    const slickZ = ((G.playerZ + 8 * SEG_LEN) % trackLen + trackLen) % trackLen;
    G.slicks.push({ z: slickZ, offset: 0.38, born: G.wall - 2, owner: 0 });
    showBanner('SHIELD UP!', 99);
    spawnWorldParticles(G.playerZ + 8 * SEG_LEN, 0.38, 18, ['#ffc53d', '#ff5964', '#fff3e4'], { size: 44, life: 99 });
    return true;
  }
  if (name === 'finish') {
    // Across the line first: confetti, gantry, full standings.
    G.mode = 'finished';
    G.playerZ = 3 * trackLen - 10 * SEG_LEN;
    G.playerX = 0;
    G.speed = MAX_SPEED * 0.8;
    G.lap = 3;
    G.position = 1;
    G.time = 64.2;
    G.bestLap = 20.8;
    G.heldItem = null;
    G.racers[0].finished = true;
    G.racers[0].finishTime = 64.2;
    G.racers[0].z = G.playerZ;
    const order = [0, 1, 3, 2, 5, 4, 7, 6];
    const times = [64.2, 65.9, 67.4, 68.1, 70.3, 71.6, 73.9, 75.2];
    order.forEach((idx, i) => {
      if (idx !== 0) placeRacer(idx, G.playerZ - (6 + i * 5) * SEG_LEN, (i % 2 ? -0.45 : 0.45));
    });
    G.results = order.map((idx, i) => ({
      place: i + 1,
      name: G.racers[idx].name,
      color: G.racers[idx].body,
      time: times[i],
      isPlayer: idx === 0,
    }));
    G.stats = { itemsUsed: 4, drifts: 6, spins: 0, bumps: 2 };
    for (let i = 0; i < 6; i++) {
      spawnWorldParticles(G.playerZ + SEG_LEN * (2 + i * 2), (i - 2.5) * 0.35, 22,
        ['#ff5964', '#ffc53d', '#2ec4b6', '#4cc9f0', '#fff3e4'], { size: 34, life: 99, rise: 0.8 });
    }
    return true;
  }
  G.frozen = false;
  return false;
}

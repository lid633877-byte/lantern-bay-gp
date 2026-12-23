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
    // Lap 2, drift-boosting in 3RD: two rivals ahead to hunt down, a boost
    // pad and a row of item boxes coming up, TURBO ready in the slot.
    G.mode = 'racing';
    G.coverTitle = true;
    G.playerZ = trackLen + 88 * SEG_LEN;
    G.playerX = -0.1;
    G.speed = MAX_SPEED * 1.32;
    G.lap = 2;
    G.position = 3;
    G.time = 38.4;
    G.heldItem = 'turbo';
    G.drifting = true;
    G.driftDir = 1;
    G.driftCharge = 1.3;
    G.steerVis = 0.8;
    G.boostUntil = G.wall + 99;
    placeRacer(1, G.playerZ + 11 * SEG_LEN, 0.44, { boost: true }); // leader
    placeRacer(3, G.playerZ + 17 * SEG_LEN, -0.48); // second, further up the road
    placeRacer(2, G.playerZ - 9 * SEG_LEN, 0.3);
    placeRacer(4, G.playerZ - 15 * SEG_LEN, -0.3);
    placeRacer(5, G.playerZ - 21 * SEG_LEN, 0.25);
    placeRacer(6, G.playerZ - 28 * SEG_LEN, -0.5);
    placeRacer(7, G.playerZ - 36 * SEG_LEN, 0.1);
    G.racers[0].z = G.playerZ;
    showBanner('DRIFT BOOST!', 99);
    spawnWorldParticles(G.playerZ - SEG_LEN, G.playerX - 0.35, 26, ['#4cc9f0', '#e6f7ff', '#ffc53d'], { size: 52, life: 99 });
    spawnWorldParticles(G.playerZ - SEG_LEN * 1.4, G.playerX - 0.3, 20, ['#d8d2e8', '#efeaf8'], { size: 84, life: 99, rise: 0.3 });
    return true;
  }
  if (name === 'item') {
    // Shield bubble up, your firework just detonated on the leader who is
    // spinning on your oil slick, OIL ready to drop again.
    G.mode = 'racing';
    G.playerZ = trackLen + 492 * SEG_LEN;
    G.playerX = 0.12;
    G.speed = MAX_SPEED * 1.02;
    G.lap = 2;
    G.position = 2;
    G.time = 51.7;
    G.heldItem = 'oil';
    G.shield = true;
    G.steerVis = -0.4;
    placeRacer(2, G.playerZ + 8 * SEG_LEN, 0.38, { spin: true }); // leader, hit
    placeRacer(1, G.playerZ - 7 * SEG_LEN, -0.45);
    placeRacer(3, G.playerZ - 13 * SEG_LEN, 0.3);
    placeRacer(4, G.playerZ - 19 * SEG_LEN, -0.15);
    placeRacer(5, G.playerZ - 26 * SEG_LEN, 0.5);
    placeRacer(6, G.playerZ - 33 * SEG_LEN, -0.35);
    placeRacer(7, G.playerZ - 41 * SEG_LEN, 0.1);
    G.racers[0].z = G.playerZ;
    const slickZ = ((G.playerZ + 8 * SEG_LEN) % trackLen + trackLen) % trackLen;
    G.slicks.push({ z: slickZ, offset: 0.38, born: G.wall - 2, owner: 0 });
    G.fireworks.push({ z: G.playerZ + 4.6 * SEG_LEN, offset: 0.02, born: G.wall });
    showBanner('FIREWORK HIT!', 99);
    spawnWorldParticles(G.playerZ + 8 * SEG_LEN, 0.38, 52,
      ['#fff3e4', '#ffd166', '#ff5964', '#4cc9f0', '#ff8fab'], { size: 60, life: 99, rise: 0.7 });
    spawnWorldParticles(G.playerZ + 8 * SEG_LEN, 0.38, 28,
      ['#ffc53d', '#ff8c42'], { size: 36, life: 99, rise: 1.1 });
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

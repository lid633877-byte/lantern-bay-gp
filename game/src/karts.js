// Kart physics and rival AI: throttle, steering, drift-charge boost,
// offroad slowdown, bump collisions, rubber-banding and live positions.

import {
  SEG_LEN, MAX_SPEED, ACCEL, BRAKING, DECEL, OFFROAD_LIMIT, OFFROAD_DECEL,
  BOOST_MULT, TOTAL_LAPS,
} from './config.js';
import { G, racerLap, showBanner } from './state.js';
import { findSegment } from './track.js';
import { input, steerAxis } from './input.js';
import { spawnWorldParticles, useHeldItem, updateItemBoxes, updateHazards } from './items.js';
import { sfx } from './audio.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function increase(start, inc, max) {
  let result = start + inc;
  while (result >= max) result -= max;
  while (result < 0) result += max;
  return result;
}

export function playerBoosting() { return G.wall < G.boostUntil; }
export function playerSpinning() { return G.wall < G.spinUntil; }

function updatePlayer(dt) {
  const seg = findSegment(G.track, G.playerZ);
  const speedPercent = G.speed / MAX_SPEED;
  const steer = steerAxis();
  const spinning = playerSpinning();
  const boosting = playerBoosting();
  const topSpeed = MAX_SPEED * (boosting ? BOOST_MULT : 1);

  // Drift: hold SPACE while steering at speed to charge a boost.
  const wantDrift = input.drift && steer !== 0 && G.speed > MAX_SPEED * 0.48 && Math.abs(G.playerX) <= 1.05 && !spinning;
  if (wantDrift && !G.drifting) {
    G.drifting = true;
    G.driftDir = steer;
    G.driftCharge = 0;
    G.stats.drifts++;
  }
  if (G.drifting) {
    if (!input.drift || spinning) {
      // Release: cash the charge in as boost.
      if (G.driftCharge > 0.45 && !spinning) {
        const tier = G.driftCharge > 1.15 ? 1.7 : 1.05;
        G.boostUntil = Math.max(G.boostUntil, G.wall + tier);
        showBanner(G.driftCharge > 1.15 ? 'SUPER DRIFT BOOST!' : 'DRIFT BOOST!', 1.0);
        sfx.boost();
      }
      G.drifting = false;
      G.driftCharge = 0;
    } else {
      const before = G.driftCharge;
      G.driftCharge += dt;
      if (before <= 0.45 && G.driftCharge > 0.45) sfx.driftReady();
      if (before <= 1.15 && G.driftCharge > 1.15) sfx.driftReady();
      spawnWorldParticles(G.playerZ - SEG_LEN, G.playerX - G.driftDir * 0.35, 3,
        G.driftCharge > 1.15 ? ['#4cc9f0', '#e6f7ff'] : G.driftCharge > 0.45 ? ['#ffc53d', '#ff8c42'] : ['#e8e4f5', '#cfc8e8'],
        { size: 44, life: 0.55 });
      // Tire smoke billowing off the rear wheels while drifting.
      spawnWorldParticles(G.playerZ - SEG_LEN * 1.4, G.playerX - G.driftDir * 0.3, 2,
        ['#d8d2e8', '#b8b0cc', '#efeaf8'], { size: 78, life: 0.85, rise: 0.25 });
    }
  }

  const steerRate = (G.drifting ? 2.45 : 1.95) * dt * clamp(speedPercent * 1.6, 0, 1);
  if (!spinning) {
    G.playerX += steer * steerRate;
    // Centrifugal push throws you wide on curves; drifting fights it.
    G.playerX -= steerRate * speedPercent * seg.curve * (G.drifting ? 0.16 : 0.30);
  }
  G.steerVis += ((spinning ? Math.sin(G.wall * 14) : steer) - G.steerVis) * Math.min(1, dt * 10);
  G.playerX = clamp(G.playerX, -2.6, 2.6);

  if (spinning) {
    G.speed = Math.max(MAX_SPEED * 0.12, G.speed - MAX_SPEED * 1.5 * dt);
  } else if (input.up) {
    G.speed += (boosting ? ACCEL * 1.7 : ACCEL) * dt;
  } else if (input.down) {
    G.speed += BRAKING * dt;
  } else {
    G.speed += DECEL * dt;
  }
  if (G.drifting) G.speed = Math.min(G.speed, MAX_SPEED * 0.94);
  if (Math.abs(G.playerX) > 1 && G.speed > OFFROAD_LIMIT) {
    G.speed += OFFROAD_DECEL * dt;
    G.shake = Math.max(G.shake, 0.35);
    if (Math.random() < 0.6) {
      spawnWorldParticles(G.playerZ - SEG_LEN, G.playerX, 2, ['#d9b380', '#b98d5e'], { size: 36, life: 0.5 });
    }
  }
  G.speed = clamp(G.speed, 0, topSpeed);
  if (!boosting && G.speed > MAX_SPEED) G.speed = Math.max(MAX_SPEED, G.speed - MAX_SPEED * 0.55 * dt);

  const prevLap = G.lap;
  G.playerZ += G.speed * dt;
  G.lap = racerLap(G.playerZ);
  // Boost pads: hit the glowing chevrons for a free burst of speed.
  const padSeg = findSegment(G.track, G.playerZ);
  if (padSeg.pad && Math.abs(G.playerX) < 0.52 && G.wall > G.padCooldownUntil && !spinning) {
    G.padCooldownUntil = G.wall + 3;
    G.boostUntil = Math.max(G.boostUntil, G.wall + 1.5);
    showBanner('BOOST PAD!', 1.0);
    sfx.boost();
    spawnWorldParticles(G.playerZ, G.playerX, 18, ['#4cc9f0', '#2ec4b6', '#fff3e4'], { size: 40, life: 0.5 });
  }
  if (G.lap > prevLap && G.mode === 'racing') {
    const lapTime = G.time - G.lapStart;
    if (G.bestLap === null || lapTime < G.bestLap) G.bestLap = lapTime;
    G.lapStart = G.time;
    if (G.lap === TOTAL_LAPS) { showBanner('FINAL LAP!', 1.8); sfx.lap(); }
    else { showBanner('LAP ' + G.lap + ' / ' + TOTAL_LAPS, 1.4); sfx.lap(); }
  }
  if (boosting && Math.random() < 0.9) {
    spawnWorldParticles(G.playerZ - SEG_LEN * 1.2, G.playerX, 2, ['#ff8c42', '#ffc53d', '#fff3e4'], { size: 30, life: 0.3 });
  }
  G.skyOffset = increase(G.skyOffset, 0.0011 * seg.curve * (G.playerZ / SEG_LEN % 1) * speedPercent, 1);
  G.hillOffset = increase(G.hillOffset, 0.0022 * seg.curve * speedPercent * dt * 60, 1);
}

function updateRival(r, dt) {
  const seg = findSegment(G.track, r.z);
  const spinning = G.wall < r.spinUntil;
  // Racing line: wander, lean into curves, dodge the player a little.
  r.targetOffset = Math.sin(G.wall * 0.35 + r.wanderPhase) * 0.55 - seg.curve * 0.045;
  const dzPlayer = r.z - G.playerZ;
  if (Math.abs(dzPlayer) < SEG_LEN * 6 && Math.abs(r.offset - G.playerX) < 0.6) {
    r.targetOffset += (r.offset < G.playerX ? -0.55 : 0.55);
  }
  r.offset += clamp(r.targetOffset - r.offset, -dt * 0.9, dt * 0.9);
  r.offset = clamp(r.offset, -0.88, 0.88);

  let target = MAX_SPEED * r.skill;
  target *= 1 - Math.min(0.16, Math.abs(seg.curve) * 0.022); // brake for corners
  // Mild rubber-banding keeps the pack honest but beatable.
  if (dzPlayer < -SEG_LEN * 55) target *= 1.045;
  else if (dzPlayer > SEG_LEN * 55) target *= 0.965;
  if (G.wall < r.boostUntil) target = MAX_SPEED * 1.3;
  if (spinning) target = MAX_SPEED * 0.1;
  const rate = r.speed < target ? ACCEL * 0.8 : MAX_SPEED * 1.1;
  r.speed += clamp(target - r.speed, -rate * dt, rate * dt);
  r.z += r.speed * dt;
  r.wheelSpin += r.speed * dt * 0.002;

  // Rivals use items too: oil when you're closing in, turbo when behind.
  r.itemTimer -= dt;
  if (r.itemTimer <= 0 && !r.finished && G.mode === 'racing') {
    r.itemTimer = 9 + Math.random() * 9;
    if (dzPlayer > SEG_LEN * 4 && dzPlayer < SEG_LEN * 42 && Math.random() < 0.65) {
      const z = ((r.z - SEG_LEN * 2) % G.track.trackLength + G.track.trackLength) % G.track.trackLength;
      G.slicks.push({ z, offset: r.offset, born: G.wall, owner: r.index });
    } else if (dzPlayer < -SEG_LEN * 8) {
      r.boostUntil = G.wall + 1.6;
    }
  }
  if (!r.finished && r.z >= TOTAL_LAPS * G.track.trackLength) {
    r.finished = true;
    r.finishTime = G.time;
    G.finishOrder.push(r.index);
  }
}

function bumpCollisions() {
  if (G.wall < G.bumpCooldownUntil || playerSpinning()) return;
  for (const r of G.racers.slice(1)) {
    const dz = r.z - G.playerZ;
    if (Math.abs(dz) < SEG_LEN * 1.7 && Math.abs(r.offset - G.playerX) < 0.52) {
      G.speed = Math.min(G.speed, Math.max(r.speed * 0.92, MAX_SPEED * 0.3));
      G.playerX += (G.playerX < r.offset ? -0.16 : 0.16);
      r.offset += (r.offset < G.playerX ? -0.1 : 0.1);
      G.shake = 0.7;
      G.bumpCooldownUntil = G.wall + 0.55;
      G.stats.bumps++;
      sfx.bump();
      spawnWorldParticles(G.playerZ + SEG_LEN, G.playerX, 10, ['#ffc53d', '#fff3e4'], { size: 26, life: 0.35 });
      return;
    }
  }
}

export function computePositions() {
  const order = G.racers.map((r) => ({ index: r.index, z: r.index === 0 ? G.playerZ : r.z }));
  order.sort((a, b) => b.z - a.z);
  G.position = order.findIndex((o) => o.index === 0) + 1;
  return order;
}

export function updateRace(dt) {
  G.time += dt;
  if (input.itemQueued) { input.itemQueued = false; useHeldItem(); }
  updatePlayer(dt);
  for (const r of G.racers.slice(1)) updateRival(r, dt);
  G.racers[0].z = G.playerZ;
  G.racers[0].offset = G.playerX;
  G.racers[0].speed = G.speed;
  bumpCollisions();
  updateItemBoxes(dt);
  updateHazards(dt);
  computePositions();
  G.shake = Math.max(0, G.shake - dt * 2.4);
  if (!G.racers[0].finished && G.playerZ >= TOTAL_LAPS * G.track.trackLength) {
    G.racers[0].finished = true;
    G.racers[0].finishTime = G.time;
    G.finishOrder.push(0);
    finishRace();
  }
}

function finishRace() {
  const order = computePositions().map((o) => o.index);
  // Anyone already home keeps their place; the rest rank by progress.
  const ranked = [...G.finishOrder];
  for (const idx of order) if (!ranked.includes(idx)) ranked.push(idx);
  G.results = ranked.map((idx, i) => ({
    place: i + 1,
    name: G.racers[idx].name,
    color: G.racers[idx].body,
    time: G.racers[idx].finishTime,
    isPlayer: idx === 0,
  }));
  G.position = ranked.indexOf(0) + 1;
  G.mode = 'finished';
  showBanner('FINISH!', 2.6);
  sfx.fanfare();
  for (let i = 0; i < 5; i++) {
    spawnWorldParticles(G.playerZ + SEG_LEN * (2 + i * 2), (i - 2) * 0.4, 26,
      ['#ff5964', '#ffc53d', '#2ec4b6', '#4cc9f0', '#fff3e4'], { size: 30, life: 1.4, rise: 1 });
  }
}

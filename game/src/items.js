// Item boxes and the four pickups: TURBO, SHIELD, OIL and FIREWORK.
// Driving through a glowing box starts a short roulette, then the item sits
// in your slot until you fire it with E or a click.

import { SEG_LEN, ITEM_KEYS, TOTAL_LAPS } from './config.js';
import { G, showBanner } from './state.js';
import { findSegment } from './track.js';
import { sfx } from './audio.js';

export function spawnParticles(x, y, count, colors, spread = 3.2, up = -2) {
  for (let i = 0; i < count; i++) {
    G.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * spread,
      vy: up + (Math.random() - 0.5) * spread * 0.7,
      life: 0.5 + Math.random() * 0.7,
      born: G.wall,
      size: 3 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      world: false,
    });
  }
}

// World-space particles ride the road (drift smoke, boost sparks, confetti).
export function spawnWorldParticles(z, offset, count, colors, opts = {}) {
  for (let i = 0; i < count; i++) {
    G.particles.push({
      z, offset: offset + (Math.random() - 0.5) * 0.3,
      vz: (opts.vz ?? -600) * (0.5 + Math.random()),
      voff: (Math.random() - 0.5) * 0.8,
      rise: opts.rise ?? 0,
      life: opts.life ?? (0.4 + Math.random() * 0.5),
      born: G.wall,
      size: opts.size ?? (26 + Math.random() * 40),
      color: colors[Math.floor(Math.random() * colors.length)],
      world: true,
      gravity: opts.gravity ?? 0,
    });
  }
}

function rollItem() {
  // Trailing racers draw stronger items; the leader mostly gets defence.
  const pos = G.position;
  const weights = pos <= 2
    ? { turbo: 2, shield: 4, oil: 4, firework: 1 }
    : pos <= 5
      ? { turbo: 4, shield: 3, oil: 3, firework: 3 }
      : { turbo: 5, shield: 2, oil: 2, firework: 5 };
  let total = 0;
  for (const k of ITEM_KEYS) total += weights[k];
  let roll = Math.random() * total;
  for (const k of ITEM_KEYS) { roll -= weights[k]; if (roll <= 0) return k; }
  return 'turbo';
}

export function updateItemBoxes(dt) {
  // Roulette finished?
  if (G.rouletteUntil && G.wall >= G.rouletteUntil) {
    G.rouletteUntil = 0;
    G.heldItem = rollItem();
    sfx.itemReady();
  }
  if (G.heldItem || G.rouletteUntil) return;
  // Check every segment the kart's nose sweeps this frame, so a fast kart
  // can never jump clean over a box row between frames.
  for (let dz = -400; dz <= 1000; dz += SEG_LEN) {
    const seg = findSegment(G.track, G.playerZ + dz);
    if (!seg.boxes) continue;
    for (let b = 0; b < seg.boxes.length; b++) {
      const key = seg.index + ':' + b;
      if ((G.boxesTaken.get(key) ?? 0) > G.wall) continue;
      if (Math.abs(G.playerX - seg.boxes[b]) < 0.45) {
        G.boxesTaken.set(key, G.wall + 7);
        G.rouletteUntil = G.wall + 0.8;
        sfx.pickup();
        spawnWorldParticles(G.playerZ + dz, seg.boxes[b], 16, ['#ffc53d', '#fff3e4', '#ff8fab'], { size: 34 });
        return;
      }
    }
  }
}

export function useHeldItem() {
  if (!G.heldItem || G.mode !== 'racing') return;
  const item = G.heldItem;
  G.heldItem = null;
  G.stats.itemsUsed++;
  if (item === 'turbo') {
    G.boostUntil = G.wall + 2.1;
    showBanner('TURBO!', 1.1);
    sfx.boost();
  } else if (item === 'shield') {
    G.shield = true;
    showBanner('SHIELD UP!', 1.2);
    sfx.shieldUp();
  } else if (item === 'oil') {
    const z = ((G.playerZ - SEG_LEN * 2) % G.track.trackLength + G.track.trackLength) % G.track.trackLength;
    G.slicks.push({ z, offset: G.playerX, born: G.wall, owner: 0 });
    showBanner('OIL SLICK!', 1.1);
    sfx.pickup();
  } else if (item === 'firework') {
    G.fireworks.push({ z: G.playerZ + SEG_LEN * 3, offset: G.playerX, born: G.wall });
    showBanner('FIREWORK AWAY!', 1.1);
    sfx.firework();
  }
}

// A hit spins a kart exactly once — unless a shield eats it.
export function hitPlayer(source) {
  if (G.wall < G.spinUntil) return;
  if (G.shield) {
    G.shield = false;
    showBanner('SHIELD BLOCKED IT!', 1.3);
    sfx.shieldPop();
    spawnParticles(640, 520, 26, ['#4cc9f0', '#e6f7ff', '#fff3e4']);
    return;
  }
  G.spinUntil = G.wall + 1.25;
  G.drifting = false;
  G.driftCharge = 0;
  G.stats.spins++;
  showBanner(source === 'oil' ? 'OIL! YOU SPIN!' : 'HIT! YOU SPIN!', 1.3);
  sfx.spin();
}

export function spinRival(racer, why) {
  if (G.wall < racer.spinUntil || racer.finished) return;
  racer.spinUntil = G.wall + 1.4;
  spawnWorldParticles(racer.z, racer.offset, 22, ['#ffc53d', '#ff5964', '#fff3e4'], { size: 40 });
  if (why === 'firework') {
    // A proper explosion: a bright core burst plus a ring of sparks.
    spawnWorldParticles(racer.z, racer.offset, 46,
      ['#fff3e4', '#ffd166', '#ff5964', '#4cc9f0', '#ff8fab'],
      { size: 58, life: 0.9, rise: 0.7 });
    spawnWorldParticles(racer.z, racer.offset, 26,
      ['#ffc53d', '#ff8c42'], { size: 34, life: 1.25, rise: 1.1 });
    sfx.explosion();
    showBanner(racer.name + ' SPINS OUT!', 1.2);
  }
}

export function updateHazards(dt) {
  const trackLen = G.track.trackLength;
  const playerMod = ((G.playerZ % trackLen) + trackLen) % trackLen;
  // Oil slicks: player and rivals alike.
  for (const slick of G.slicks) {
    if (G.wall - slick.born < 0.6) continue; // grace for the dropper
    let dz = Math.abs(playerMod - slick.z);
    dz = Math.min(dz, trackLen - dz);
    if (slick.owner !== 0 && dz < SEG_LEN * 1.1 && Math.abs(G.playerX - slick.offset) < 0.42) {
      hitPlayer('oil');
      slick.born = -999; // consumed
    }
    for (const r of G.racers.slice(1)) {
      const rMod = ((r.z % trackLen) + trackLen) % trackLen;
      let rdz = Math.abs(rMod - slick.z);
      rdz = Math.min(rdz, trackLen - rdz);
      if (rdz < SEG_LEN * 1.1 && Math.abs(r.offset - slick.offset) < 0.42 && G.wall > r.spinUntil) {
        spinRival(r, 'oil');
        slick.born = -999;
      }
    }
  }
  G.slicks = G.slicks.filter((s) => G.wall - s.born < 26);
  // Fireworks race ahead and spin the first rival they meet.
  for (const fw of G.fireworks) {
    fw.z += dt * 21000;
    spawnWorldParticles(fw.z, fw.offset, 2, ['#ff5964', '#ffc53d', '#fff3e4'], { size: 30, life: 0.35 });
    for (const r of G.racers.slice(1)) {
      if (Math.abs(r.z - fw.z) < SEG_LEN * 1.6 && Math.abs(r.offset - fw.offset) < 0.62) {
        spinRival(r, 'firework');
        fw.born = -999;
        break;
      }
    }
    if (fw.z - G.playerZ > SEG_LEN * 90) fw.born = -999;
  }
  G.fireworks = G.fireworks.filter((f) => f.born > 0);
  void TOTAL_LAPS;
}

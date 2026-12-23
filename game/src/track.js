// The Lantern Bay circuit: a segmented pseudo-3D loop around the harbor.
// Straights, sweepers, a lantern chicane and a hill climb, with item-box rows,
// lantern posts, crates, signs and bunting placed along the edges.

import { SEG_LEN, RUMBLE } from './config.js';

const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
const HILL = { none: 0, low: 22, medium: 44, high: 70 };

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].y2;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    y1: lastY(segments),
    y2: y,
    alt: Math.floor(n / RUMBLE) % 2,
    sprites: [],
    boxes: null, // array of road offsets when this segment holds an item row
  });
}

function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

function addStraight(segments, n = 25) { addRoad(segments, n, n, n, CURVE.none, HILL.none); }
function addCurve(segments, n = 25, curve = CURVE.medium, hill = HILL.none) { addRoad(segments, n, n, n, curve, hill); }
function addHill(segments, n = 25, hill = HILL.medium) { addRoad(segments, n, n, n, CURVE.none, hill); }
function addSCurves(segments) {
  addRoad(segments, 14, 14, 14, -CURVE.easy, HILL.none);
  addRoad(segments, 14, 14, 14, CURVE.medium, HILL.low);
  addRoad(segments, 14, 14, 14, CURVE.easy, -HILL.low);
  addRoad(segments, 14, 14, 14, -CURVE.medium, HILL.none);
  addRoad(segments, 14, 14, 14, -CURVE.easy, -HILL.low);
}

function addDownhillToStart(segments) {
  addRoad(segments, 20, 20, 20, -CURVE.easy, -lastY(segments) / SEG_LEN);
}

// Deterministic scenery so every run (and every screenshot) matches.
// The circuit is a pier promenade: lantern posts, market stalls, crowd
// stands, moored sailboats, tire walls on the fast corners and lantern
// arches strung over the road.
function decorate(segments) {
  for (let n = 0; n < segments.length; n++) {
    const seg = segments[n];
    if (n % 6 === 0) {
      seg.sprites.push({ kind: 'lantern', offset: -1.55 });
      seg.sprites.push({ kind: 'lantern', offset: 1.55 });
    }
    if (n % 17 === 5) seg.sprites.push({ kind: 'crate', offset: n % 34 === 5 ? -2.1 : 2.1 });
    if (n % 23 === 9) seg.sprites.push({ kind: 'barrel', offset: n % 46 === 9 ? 2.3 : -2.3 });
    if (n % 41 === 20) seg.sprites.push({ kind: 'sign', offset: 2.6, text: ['LANTERN BAY', 'TURBO ->', 'PIER 9', 'DRIFT!', 'SUNSET GP'][Math.floor(n / 41) % 5] });
    if (n % 31 === 12) seg.sprites.push({ kind: 'bunting', offset: 0 });
    if (n % 53 === 30) seg.sprites.push({ kind: 'palm', offset: n % 106 === 30 ? -3.1 : 3.1 });
    if (n % 47 === 14) seg.sprites.push({ kind: 'stall', offset: n % 94 === 14 ? -2.75 : 2.75 });
    if (n % 97 === 30) seg.sprites.push({ kind: 'crowd', offset: n % 194 === 30 ? 3.05 : -3.05 });
    if (n % 61 === 25) seg.sprites.push({ kind: 'boat', offset: n % 122 === 25 ? -3.7 : 3.7 });
    if (n % 89 === 40) seg.sprites.push({ kind: 'arch', offset: 0 });
    if (n % 19 === 7) seg.sprites.push({ kind: 'flag', offset: n % 38 === 7 ? -2.0 : 2.0 });
    if (n % 26 === 17 && Math.abs(seg.curve) > 2.5) {
      seg.sprites.push({ kind: 'tirewall', offset: seg.curve > 0 ? -2.15 : 2.15 });
    }
  }
  // Item-box rows: four glowing boxes across the road, again and again.
  for (let n = 46; n < segments.length - 90; n += 58) {
    segments[n].boxes = [-0.72, -0.24, 0.24, 0.72];
  }
  // Boost pads: glowing chevron strips down the middle of the road.
  // Drive over one for a free burst of speed.
  for (let n = 96; n < segments.length - 40; n += 130) {
    for (let k = 0; k < 3; k++) segments[n + k].pad = true;
  }
}

export function buildTrack() {
  const segments = [];
  addStraight(segments, 22);                       // start/finish straight
  addCurve(segments, 26, CURVE.easy, HILL.low);    // harbor sweeper
  addStraight(segments, 16);
  addCurve(segments, 24, -CURVE.medium, HILL.none);
  addHill(segments, 22, HILL.medium);              // lighthouse climb
  addCurve(segments, 24, CURVE.hard, -HILL.low);   // lantern hairpin
  addStraight(segments, 14);
  addSCurves(segments);                            // pier S-curves
  addCurve(segments, 26, -CURVE.easy, HILL.high);
  addStraight(segments, 18);
  addCurve(segments, 24, CURVE.medium, -HILL.medium);
  addHill(segments, 20, -HILL.low);
  addCurve(segments, 22, -CURVE.hard, HILL.none);  // final corner
  addDownhillToStart(segments);
  decorate(segments);
  const trackLength = segments.length * SEG_LEN;
  return { segments, trackLength };
}

export function findSegment(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[(idx + n) % n];
}

// A little closed-loop outline for the minimap, integrated from the curves.
export function trackOutline(track) {
  const pts = [];
  let x = 0, y = 0, heading = -Math.PI / 2;
  for (const seg of track.segments) {
    heading += seg.curve * 0.00105;
    x += Math.cos(heading);
    y += Math.sin(heading);
    pts.push([x, y]);
  }
  // Smooth the outline so the minimap reads as one clean loop.
  const smoothed = pts.map((_, i) => {
    let sx = 0, sy = 0, count = 0;
    for (let k = -18; k <= 18; k++) {
      const p = pts[(i + k + pts.length) % pts.length];
      sx += p[0]; sy += p[1]; count++;
    }
    return [sx / count, sy / count];
  });
  pts.length = 0;
  pts.push(...smoothed);
  // Close the loop by easing the drift out across the lap.
  const [ex, ey] = pts[pts.length - 1];
  for (let i = 0; i < pts.length; i++) {
    const t = i / pts.length;
    pts[i] = [pts[i][0] - ex * t, pts[i][1] - ey * t];
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [px, py] of pts) {
    minX = Math.min(minX, px); maxX = Math.max(maxX, px);
    minY = Math.min(minY, py); maxY = Math.max(maxY, py);
  }
  return pts.map(([px, py]) => [(px - minX) / (maxX - minX), (py - minY) / (maxY - minY)]);
}

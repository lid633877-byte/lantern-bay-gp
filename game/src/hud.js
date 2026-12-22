// HUD and screens: huge LAP / POSITION readouts, item slot, minimap,
// banners, countdown, title and results — readable at a glance, shrunk.

import { VIEW_W as W, VIEW_H as H, TOTAL_LAPS, RACER_COUNT, MAX_SPEED, ITEMS, PALETTE } from './config.js';
import { G } from './state.js';
import { playerBoosting, playerSpinning } from './karts.js';

export const START_BTN = { x: W / 2 - 190, y: 512, w: 380, h: 76 };
export const AGAIN_BTN = { x: W / 2 - 170, y: 586, w: 340, h: 68 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(28,16,51,${alpha})`;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,233,0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
}

function bigText(ctx, text, x, y, size, color = PALETTE.paper, align = 'center') {
  ctx.font = `900 ${size}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, size / 9);
  ctx.strokeStyle = 'rgba(28,16,51,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + s.toFixed(1).padStart(4, '0');
}

function ordinal(n) {
  return n + (n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH');
}

export function drawItemIcon(ctx, item, cx, cy, size) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size;
  if (item === 'turbo') {
    const grad = ctx.createLinearGradient(0, s * 0.5, 0, -s * 0.55);
    grad.addColorStop(0, '#ff5964');
    grad.addColorStop(0.55, '#ff8c42');
    grad.addColorStop(1, '#ffd166');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.55);
    ctx.quadraticCurveTo(s * 0.42, -s * 0.05, s * 0.3, s * 0.34);
    ctx.quadraticCurveTo(s * 0.16, s * 0.52, 0, s * 0.52);
    ctx.quadraticCurveTo(-s * 0.16, s * 0.52, -s * 0.3, s * 0.34);
    ctx.quadraticCurveTo(-s * 0.42, -s * 0.05, 0, -s * 0.55);
    ctx.fill();
    ctx.fillStyle = '#fff3e4';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.18);
    ctx.quadraticCurveTo(s * 0.2, s * 0.14, s * 0.12, s * 0.36);
    ctx.quadraticCurveTo(0, s * 0.46, -s * 0.12, s * 0.36);
    ctx.quadraticCurveTo(-s * 0.2, s * 0.14, 0, -s * 0.18);
    ctx.fill();
  } else if (item === 'shield') {
    ctx.fillStyle = 'rgba(76,201,240,0.35)';
    ctx.strokeStyle = '#4cc9f0';
    ctx.lineWidth = s * 0.09;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.46, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4cc9f0';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.34);
    ctx.lineTo(s * 0.26, -s * 0.2);
    ctx.lineTo(s * 0.26, s * 0.08);
    ctx.quadraticCurveTo(s * 0.26, s * 0.3, 0, s * 0.4);
    ctx.quadraticCurveTo(-s * 0.26, s * 0.3, -s * 0.26, s * 0.08);
    ctx.lineTo(-s * 0.26, -s * 0.2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.paper;
    ctx.font = `900 ${Math.round(s * 0.34)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('✓', 0, s * 0.03);
  } else if (item === 'oil') {
    ctx.fillStyle = '#17141f';
    ctx.beginPath(); ctx.ellipse(0, s * 0.22, s * 0.48, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4cc9f0';
    ctx.lineWidth = s * 0.05;
    ctx.beginPath(); ctx.ellipse(0, s * 0.22, s * 0.32, s * 0.12, 0, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
    ctx.strokeStyle = '#ff8fab';
    ctx.beginPath(); ctx.ellipse(0, s * 0.22, s * 0.2, s * 0.07, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.fillStyle = '#17141f';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.52);
    ctx.quadraticCurveTo(s * 0.3, -s * 0.05, s * 0.24, s * 0.12);
    ctx.quadraticCurveTo(s * 0.14, s * 0.3, 0, s * 0.3);
    ctx.quadraticCurveTo(-s * 0.14, s * 0.3, -s * 0.24, s * 0.12);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.05, 0, -s * 0.52);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.ellipse(-s * 0.09, -s * 0.02, s * 0.06, s * 0.11, 0.4, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'firework') {
    ctx.strokeStyle = '#ffc53d';
    ctx.lineWidth = s * 0.07;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.16, Math.sin(a) * s * 0.16 - s * 0.08);
      ctx.lineTo(Math.cos(a) * s * 0.46, Math.sin(a) * s * 0.46 - s * 0.08);
      ctx.stroke();
      ctx.fillStyle = i % 2 ? '#ff5964' : '#4cc9f0';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5 - s * 0.08, s * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff5964';
    roundRect(ctx, -s * 0.13, s * 0.18, s * 0.26, s * 0.34, s * 0.05); ctx.fill();
    ctx.fillStyle = PALETTE.paper;
    ctx.fillRect(-s * 0.13, s * 0.3, s * 0.26, s * 0.08);
  }
  ctx.restore();
}

// Schematic circuit loop for the minimap (harbor sweeper, hairpin, S-curves).
const MAP_LOOP = [
  [0.30, 0.88], [0.62, 0.88], [0.86, 0.74], [0.90, 0.48], [0.74, 0.34],
  [0.80, 0.14], [0.56, 0.06], [0.38, 0.20], [0.44, 0.38], [0.26, 0.46],
  [0.10, 0.36], [0.08, 0.62], [0.16, 0.82],
];

function mapPoint(frac) {
  const n = MAP_LOOP.length;
  const pos = ((frac % 1) + 1) % 1 * n;
  const i = Math.floor(pos) % n;
  const j = (i + 1) % n;
  const t = pos - Math.floor(pos);
  return [
    MAP_LOOP[i][0] + (MAP_LOOP[j][0] - MAP_LOOP[i][0]) * t,
    MAP_LOOP[i][1] + (MAP_LOOP[j][1] - MAP_LOOP[i][1]) * t,
  ];
}

function drawMinimap(ctx, x, y, w, h) {
  panel(ctx, x, y, w, h, 0.62);
  ctx.strokeStyle = 'rgba(255,246,233,0.9)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const [px, py] = mapPoint(i / 60);
    const sx = x + 14 + px * (w - 28);
    const sy = y + 14 + py * (h - 28);
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  }
  ctx.closePath(); ctx.stroke();
  const trackLen = G.track.trackLength;
  const dot = (z, color, r) => {
    const [px, py] = mapPoint((((z % trackLen) + trackLen) % trackLen) / trackLen);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + 14 + px * (w - 28), y + 14 + py * (h - 28), r, 0, Math.PI * 2); ctx.fill();
  };
  for (const r of G.racers.slice(1)) dot(r.z, r.body, 5.5);
  const [px, py] = mapPoint((((G.playerZ % trackLen) + trackLen) % trackLen) / trackLen);
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.coral;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(x + 14 + px * (w - 28), y + 14 + py * (h - 28), 8, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
}

function drawItemSlot(ctx) {
  const x = 26, y = H - 168, w = 196, h = 142;
  panel(ctx, x, y, w, h, 0.82);
  ctx.fillStyle = 'rgba(255,246,233,0.75)';
  ctx.font = '800 17px Arial, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('ITEM  [E]', x + 16, y + 22);
  if (G.rouletteUntil) {
    const keys = Object.keys(ITEMS);
    const flash = keys[Math.floor(G.wall * 14) % keys.length];
    drawItemIcon(ctx, flash, x + w / 2, y + 78, 74);
    bigText(ctx, '???', x + w / 2, y + h - 20, 26, PALETTE.gold);
  } else if (G.heldItem) {
    const pulse = 1 + Math.sin(G.wall * 5) * 0.05;
    drawItemIcon(ctx, G.heldItem, x + w / 2, y + 74, 78 * pulse);
    bigText(ctx, ITEMS[G.heldItem].label, x + w / 2, y + h - 20, 30, ITEMS[G.heldItem].color === '#3a3a4a' ? PALETTE.paper : ITEMS[G.heldItem].color);
  } else if (G.shield) {
    drawItemIcon(ctx, 'shield', x + w / 2, y + 74, 78);
    bigText(ctx, 'SHIELD ON', x + w / 2, y + h - 20, 26, '#4cc9f0');
  } else {
    ctx.strokeStyle = 'rgba(255,246,233,0.4)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    roundRect(ctx, x + w / 2 - 38, y + 38, 76, 76, 14); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,246,233,0.55)';
    ctx.font = '900 40px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', x + w / 2, y + 78);
    bigText(ctx, 'HIT A BOX!', x + w / 2, y + h - 20, 24, 'rgba(255,246,233,0.8)');
  }
}

function drawSpeedometer(ctx) {
  const kmh = Math.round(G.speed / MAX_SPEED * 148);
  const x = W - 252, y = H - 168, w = 226, h = 142;
  panel(ctx, x, y, w, h, 0.82);
  bigText(ctx, String(kmh), x + w / 2 - 26, y + 56, 76, playerBoosting() ? PALETTE.gold : PALETTE.paper);
  ctx.fillStyle = 'rgba(255,246,233,0.8)';
  ctx.font = '800 22px Arial, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('km/h', x + w / 2 + 42, y + 74);
  // Speed bar.
  ctx.fillStyle = 'rgba(255,246,233,0.22)';
  roundRect(ctx, x + 18, y + h - 34, w - 36, 16, 8); ctx.fill();
  const pct = Math.min(1, G.speed / (MAX_SPEED * 1.42));
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#2ec4b6');
  grad.addColorStop(0.65, '#ffc53d');
  grad.addColorStop(1, '#ff5964');
  ctx.fillStyle = grad;
  if (pct > 0.02) { roundRect(ctx, x + 18, y + h - 34, (w - 36) * pct, 16, 8); ctx.fill(); }
  if (playerBoosting()) bigText(ctx, 'BOOST!', x + w / 2, y + 20, 24, PALETTE.gold);
  else if (playerSpinning()) bigText(ctx, 'SPINNING!', x + w / 2, y + 20, 24, PALETTE.coral);
  else if (G.drifting) bigText(ctx, 'DRIFTING…', x + w / 2, y + 20, 24, '#4cc9f0');
}

export function drawHud(ctx) {
  if (G.mode === 'title') { drawTitle(ctx); return; }
  // LAP top-left, POSITION top-right, clock top-center.
  panel(ctx, 26, 22, 252, 104);
  ctx.fillStyle = 'rgba(255,246,233,0.8)';
  ctx.font = '800 22px Arial, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('LAP', 48, 52);
  bigText(ctx, G.lap + ' / ' + TOTAL_LAPS, 152, 92, 62, G.lap === TOTAL_LAPS ? PALETTE.gold : PALETTE.paper);
  panel(ctx, W - 278, 22, 252, 104);
  ctx.fillStyle = 'rgba(255,246,233,0.8)';
  ctx.font = '800 22px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('POSITION', W - 48, 52);
  bigText(ctx, ordinal(G.position), W - 152, 92, 62, G.position === 1 ? PALETTE.gold : PALETTE.paper);
  ctx.fillStyle = 'rgba(255,246,233,0.75)';
  ctx.font = '800 20px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('of ' + RACER_COUNT, W - 48, 92);
  panel(ctx, W / 2 - 118, 22, 236, 64, 0.66);
  bigText(ctx, formatTime(G.time), W / 2, 55, 40);
  drawMinimap(ctx, 26, 142, 196, 148);
  drawItemSlot(ctx);
  drawSpeedometer(ctx);
  // Controls reminder, small at the bottom centre.
  ctx.fillStyle = 'rgba(255,246,233,0.72)';
  ctx.font = '700 17px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('↑ drive · ←→ steer · SPACE drift · E item · P pause', W / 2, H - 16);

  if (G.mode === 'countdown') {
    const n = Math.ceil(G.countdown - 0.6);
    if (G.countdown > 0.6) bigText(ctx, String(Math.max(1, n)), W / 2, 232, 150, PALETTE.coral);
    else bigText(ctx, 'GO!', W / 2, 232, 150, '#38b000');
    bigText(ctx, 'LANTERN BAY GP — 3 LAPS', W / 2, 332, 38, PALETTE.gold);
  }
  if (G.banner && G.wall < G.bannerUntil && G.mode !== 'finished') {
    const remain = G.bannerUntil - G.wall;
    const scale = remain > 1.35 && remain < 2.2 ? 1 + (remain - 1.35) * 0.35 : 1;
    ctx.save();
    ctx.translate(W / 2, 196);
    ctx.scale(scale, scale);
    bigText(ctx, G.banner, 0, 0, 74, PALETTE.gold);
    ctx.restore();
  }
  if (G.paused) {
    ctx.fillStyle = 'rgba(22,11,46,0.62)';
    ctx.fillRect(0, 0, W, H);
    bigText(ctx, 'PAUSED', W / 2, 300, 96);
    bigText(ctx, 'P resume · R restart · M sound ' + (G.muted ? 'off' : 'on'), W / 2, 386, 32, PALETTE.gold);
  }
  if (G.mode === 'finished') drawResults(ctx);
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(22,11,46,0.34)';
  ctx.fillRect(0, 0, W, H);
  bigText(ctx, 'LANTERN BAY', W / 2, 128, 118, PALETTE.paper);
  bigText(ctx, '★ GP ★', W / 2, 228, 92, PALETTE.gold);
  bigText(ctx, 'Sunset harbor kart racing — 8 karts · 3 laps · items & drift boost', W / 2, 306, 32, PALETTE.paper);
  // Item legend.
  const items = ['turbo', 'shield', 'oil', 'firework'];
  items.forEach((item, i) => {
    const cx = W / 2 + (i - 1.5) * 196;
    panel(ctx, cx - 86, 344, 172, 128, 0.8);
    drawItemIcon(ctx, item, cx, 392, 66);
    bigText(ctx, ITEMS[item].label, cx, 448, 25, ITEMS[item].color === '#3a3a4a' ? PALETTE.paper : ITEMS[item].color);
  });
  const btn = START_BTN;
  const grad = ctx.createLinearGradient(0, btn.y, 0, btn.y + btn.h);
  grad.addColorStop(0, '#ff8c42');
  grad.addColorStop(1, '#ff5964');
  ctx.fillStyle = grad;
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 20); ctx.fill();
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 3;
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 20); ctx.stroke();
  bigText(ctx, '🏁 START RACE', W / 2, btn.y + btn.h / 2 + 2, 44, PALETTE.paper);
  bigText(ctx, '↑/W drive · ←→ steer · SPACE drift-charge · E use item · click also works', W / 2, 632, 26, 'rgba(255,246,233,0.92)');
  bigText(ctx, 'Grab a ? box, drift the hairpin, cross the finish first!', W / 2, 672, 26, PALETTE.gold);
}

function drawResults(ctx) {
  ctx.fillStyle = 'rgba(22,11,46,0.42)';
  ctx.fillRect(0, 0, W, H);
  const place = G.position;
  bigText(ctx, place === 1 ? '🏆 YOU WIN!' : 'FINISH — ' + ordinal(place), W / 2, 96, 92, place === 1 ? PALETTE.gold : PALETTE.paper);
  bigText(ctx, 'Time ' + formatTime(G.racers[0].finishTime) + ' · Best lap ' + formatTime(G.bestLap) +
    ' · Items ' + G.stats.itemsUsed + ' · Drifts ' + G.stats.drifts, W / 2, 162, 30, PALETTE.paper);
  const x = W / 2 - 300, y = 196, w = 600, rowH = 44;
  panel(ctx, x, y, w, rowH * 8 + 18, 0.88);
  (G.results ?? []).forEach((row, i) => {
    const ry = y + 12 + i * rowH + rowH / 2;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,197,61,0.28)';
      roundRect(ctx, x + 10, ry - rowH / 2 + 3, w - 20, rowH - 6, 10); ctx.fill();
    }
    ctx.fillStyle = row.color;
    ctx.beginPath(); ctx.arc(x + 44, ry, 13, 0, Math.PI * 2); ctx.fill();
    bigText(ctx, ordinal(row.place), x + 116, ry, 30, row.place === 1 ? PALETTE.gold : PALETTE.paper);
    bigText(ctx, row.name, x + 196, ry, 30, PALETTE.paper, 'left');
    bigText(ctx, row.time ? formatTime(row.time) : '—', x + w - 36, ry, 28, 'rgba(255,246,233,0.85)', 'right');
  });
  const btn = AGAIN_BTN;
  const grad = ctx.createLinearGradient(0, btn.y, 0, btn.y + btn.h);
  grad.addColorStop(0, '#2ec4b6');
  grad.addColorStop(1, '#1d9488');
  ctx.fillStyle = grad;
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 18); ctx.fill();
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = 3;
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 18); ctx.stroke();
  bigText(ctx, 'RACE AGAIN (R)', W / 2, btn.y + btn.h / 2 + 2, 36, PALETTE.paper);
}

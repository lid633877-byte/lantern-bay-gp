// Rendering: sunset harbor backdrop, pseudo-3D segmented road, lantern
// posts and signs, item boxes, oil slicks, fireworks, eight distinct karts
// and particles. Everything is drawn in code — no image assets.

import {
  VIEW_W as W, VIEW_H as H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, PLAYER_Z,
  DRAW_DIST, FOG_DENSITY, PALETTE, MAX_SPEED,
} from './config.js';
import { G } from './state.js';
import { findSegment } from './track.js';
import { playerBoosting, playerSpinning } from './karts.js';
import { input } from './input.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function overlap(x1, w1, x2, w2, pct = 1) {
  const half = pct / 2;
  return !((x1 + w1 * half) < (x2 - w2 * half) || (x1 - w1 * half) > (x2 + w2 * half));
}
void overlap;

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x ?? 0) - cameraX;
  p.camera.y = (p.world.y ?? 0) - cameraY;
  p.camera.z = (p.world.z ?? 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------- backdrop
function drawBackdrop(ctx) {
  const horizon = H * 0.52;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 2);
  // Sea below the horizon (the road covers the middle of it).
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, '#2a8a94');
  sea.addColorStop(1, PALETTE.sea);
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, W, H - horizon);
  ctx.fillStyle = 'rgba(255,217,160,0.5)';
  for (let i = 0; i < 46; i++) {
    const sx = ((i * 173.3 + G.wall * 14) % W);
    const sy = horizon + 8 + (i * 37.7) % (H - horizon - 30);
    ctx.fillRect(sx, sy, 14 + (i % 4) * 9, 2.4);
  }
  // Sun, low over the water, drifting with the curves.
  const sunX = W * 0.68 - G.skyOffset * W * 0.6;
  const sunY = horizon - 66;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,209,102,0.95)');
  glow.addColorStop(0.35, 'rgba(255,150,80,0.55)');
  glow.addColorStop(1, 'rgba(255,126,71,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
  // Clouds.
  ctx.fillStyle = 'rgba(255,190,170,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 211 + 60 - G.skyOffset * W * 1.4) % (W + 260) + W + 260) % (W + 260) - 130;
    const cy = 44 + (i * 53) % 150;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74, 17, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 7, 52, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mountain silhouettes.
  ctx.fillStyle = PALETTE.mountain;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= W; x += 64) {
    const px = x + ((G.hillOffset * W * 0.8) % 64);
    ctx.lineTo(px, horizon - 34 - Math.abs(Math.sin((x + G.hillOffset * 900) * 0.008)) * 86);
  }
  ctx.lineTo(W, horizon);
  ctx.closePath(); ctx.fill();
  drawFerrisWheel(ctx, 168 - G.skyOffset * W * 0.35, horizon - 96, 104);
  drawHarborCrane(ctx, W - 210 - G.skyOffset * W * 0.3, horizon);
}

function drawFerrisWheel(ctx, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = 'rgba(28,16,51,0.9)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3;
  const rot = G.wall * 0.07;
  for (let i = 0; i < 8; i++) {
    const a = rot + i * Math.PI / 4;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = ['#ffc53d', '#ff8fab', '#4cc9f0', '#2ec4b6'][i % 4];
    roundRect(ctx, x - 11, y - 4, 22, 18, 5); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,233,0.95)';
    ctx.beginPath(); ctx.arc(x, y + 22, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(28,16,51,0.9)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy + r + 26); ctx.lineTo(cx, cy);
  ctx.lineTo(cx + r * 0.55, cy + r + 26);
  ctx.stroke();
  ctx.restore();
}

function drawHarborCrane(ctx, x, horizon) {
  ctx.save();
  ctx.strokeStyle = 'rgba(28,16,51,0.85)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x, horizon); ctx.lineTo(x, horizon - 168);
  ctx.lineTo(x + 168, horizon - 168);
  ctx.moveTo(x, horizon - 168); ctx.lineTo(x + 96, horizon);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 140, horizon - 168); ctx.lineTo(x + 140, horizon - 92);
  ctx.stroke();
  ctx.fillStyle = 'rgba(28,16,51,0.85)';
  ctx.fillRect(x + 116, horizon - 92, 48, 34);
  ctx.restore();
}

// ------------------------------------------------------------------- karts
export function drawKart(ctx, cx, baseY, w, racer, opts = {}) {
  const h = w * 0.74;
  const top = baseY - h;
  ctx.save();
  ctx.translate(cx, baseY);
  if (opts.spinAngle) ctx.rotate(opts.spinAngle);
  else if (opts.tilt) ctx.rotate(opts.tilt);
  ctx.translate(-cx, -baseY);

  // Shadow.
  ctx.fillStyle = 'rgba(10,6,26,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, baseY - h * 0.02, w * 0.52, h * 0.09, 0, 0, Math.PI * 2); ctx.fill();

  const tireW = w * 0.21, tireH = h * 0.46;
  const drawTire = (tx, ty, tw, th) => {
    ctx.fillStyle = '#17141f';
    roundRect(ctx, tx - tw / 2, ty - th, tw, th, tw * 0.32); ctx.fill();
    ctx.fillStyle = '#2c2838';
    roundRect(ctx, tx - tw * 0.34, ty - th * 0.92, tw * 0.68, th * 0.84, tw * 0.24); ctx.fill();
    ctx.fillStyle = '#e8e4f5';
    ctx.beginPath(); ctx.arc(tx, ty - th * 0.34, tw * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = racer.body;
    ctx.beginPath(); ctx.arc(tx, ty - th * 0.34, tw * 0.1, 0, Math.PI * 2); ctx.fill();
  };
  drawTire(cx - w * 0.40, baseY, tireW, tireH);
  drawTire(cx + w * 0.40, baseY, tireW, tireH);
  drawTire(cx - w * 0.34, baseY - h * 0.30, tireW * 0.72, tireH * 0.66);
  drawTire(cx + w * 0.34, baseY - h * 0.30, tireW * 0.72, tireH * 0.66);

  // Boost flames from the exhausts.
  if (opts.boost) {
    for (const side of [-1, 1]) {
      const fx = cx + side * w * 0.13;
      const flick = 0.75 + Math.random() * 0.55;
      const flame = ctx.createLinearGradient(0, baseY - h * 0.16, 0, baseY + h * 0.3 * flick);
      flame.addColorStop(0, '#fff3e4');
      flame.addColorStop(0.35, '#ffc53d');
      flame.addColorStop(1, 'rgba(255,89,100,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.055, baseY - h * 0.16);
      ctx.lineTo(fx + w * 0.055, baseY - h * 0.16);
      ctx.lineTo(fx, baseY + h * 0.34 * flick);
      ctx.closePath(); ctx.fill();
    }
  }

  // Body shell.
  const bodyGrad = ctx.createLinearGradient(0, top + h * 0.3, 0, baseY);
  bodyGrad.addColorStop(0, racer.body);
  bodyGrad.addColorStop(1, racer.dark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.42, baseY - h * 0.06);
  ctx.lineTo(cx - w * 0.34, baseY - h * 0.42);
  ctx.quadraticCurveTo(cx, baseY - h * 0.52, cx + w * 0.34, baseY - h * 0.42);
  ctx.lineTo(cx + w * 0.42, baseY - h * 0.06);
  ctx.quadraticCurveTo(cx, baseY + h * 0.03, cx - w * 0.42, baseY - h * 0.06);
  ctx.fill();
  // Racing stripe down the middle.
  ctx.fillStyle = 'rgba(255,246,233,0.9)';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.07, baseY - h * 0.47);
  ctx.lineTo(cx + w * 0.07, baseY - h * 0.47);
  ctx.lineTo(cx + w * 0.09, baseY - h * 0.05);
  ctx.lineTo(cx - w * 0.09, baseY - h * 0.05);
  ctx.closePath(); ctx.fill();
  // Brake lights.
  ctx.fillStyle = opts.brake ? '#ff2e3e' : '#a31621';
  for (const side of [-1, 1]) {
    roundRect(ctx, cx + side * w * 0.27 - w * 0.075, baseY - h * 0.30, w * 0.15, h * 0.075, h * 0.03);
    ctx.fill();
    if (opts.brake) {
      ctx.fillStyle = 'rgba(255,46,62,0.35)';
      ctx.beginPath(); ctx.arc(cx + side * w * 0.27, baseY - h * 0.26, w * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff2e3e';
    }
  }
  // Exhaust pipes.
  ctx.fillStyle = '#cfd4e6';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(cx + side * w * 0.13, baseY - h * 0.13, w * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3a4a';
    ctx.beginPath(); ctx.arc(cx + side * w * 0.13, baseY - h * 0.13, w * 0.026, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cfd4e6';
  }
  // Number plate.
  ctx.fillStyle = PALETTE.paper;
  roundRect(ctx, cx - w * 0.11, baseY - h * 0.34, w * 0.22, h * 0.17, w * 0.03); ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 ${Math.round(h * 0.13)}px Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String((racer.index ?? 0) + 1), cx, baseY - h * 0.25);

  // Spoiler wing on struts.
  ctx.fillStyle = '#241a3d';
  ctx.fillRect(cx - w * 0.26, top + h * 0.20, w * 0.05, h * 0.26);
  ctx.fillRect(cx + w * 0.21, top + h * 0.20, w * 0.05, h * 0.26);
  const wingGrad = ctx.createLinearGradient(0, top + h * 0.06, 0, top + h * 0.20);
  wingGrad.addColorStop(0, racer.body);
  wingGrad.addColorStop(1, racer.dark);
  ctx.fillStyle = wingGrad;
  roundRect(ctx, cx - w * 0.46, top + h * 0.06, w * 0.92, h * 0.13, h * 0.05); ctx.fill();
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `900 ${Math.round(h * 0.085)}px Arial, sans-serif`;
  ctx.fillText('LANTERN BAY', cx, top + h * 0.125);

  // Driver: suit, arms, helmet with stripe.
  ctx.fillStyle = racer.dark;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.17, baseY - h * 0.40);
  ctx.quadraticCurveTo(cx - w * 0.19, top + h * 0.34, cx - w * 0.10, top + h * 0.30);
  ctx.lineTo(cx + w * 0.10, top + h * 0.30);
  ctx.quadraticCurveTo(cx + w * 0.19, top + h * 0.34, cx + w * 0.17, baseY - h * 0.40);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = racer.dark;
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.14, top + h * 0.38);
  ctx.lineTo(cx - w * 0.27, baseY - h * 0.42);
  ctx.moveTo(cx + w * 0.14, top + h * 0.38);
  ctx.lineTo(cx + w * 0.27, baseY - h * 0.42);
  ctx.stroke();
  const helmetR = w * 0.145;
  const helmetY = top + h * 0.27;
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(cx, helmetY, helmetR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.stripe;
  ctx.beginPath();
  ctx.moveTo(cx - helmetR * 0.34, helmetY - helmetR * 0.94);
  ctx.quadraticCurveTo(cx, helmetY - helmetR * 1.12, cx + helmetR * 0.34, helmetY - helmetR * 0.94);
  ctx.lineTo(cx + helmetR * 0.30, helmetY + helmetR * 0.92);
  ctx.quadraticCurveTo(cx, helmetY + helmetR * 1.05, cx - helmetR * 0.30, helmetY + helmetR * 0.92);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(cx - helmetR * 0.42, helmetY - helmetR * 0.42, helmetR * 0.3, helmetR * 0.18, -0.6, 0, Math.PI * 2); ctx.fill();

  // Shield bubble.
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(76,201,240,0.95)';
    ctx.lineWidth = Math.max(2, w * 0.014);
    ctx.fillStyle = 'rgba(76,201,240,0.16)';
    ctx.beginPath(); ctx.ellipse(cx, baseY - h * 0.42, w * 0.58, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(230,247,255,0.8)';
    ctx.beginPath(); ctx.ellipse(cx, baseY - h * 0.42, w * 0.50, h * 0.54, 0, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
  }
  ctx.restore();

  // Rival name tag.
  if (opts.nameTag && w > 70) {
    ctx.save();
    ctx.font = `800 ${Math.round(clamp(w * 0.11, 13, 26))}px Arial, sans-serif`;
    const tw = ctx.measureText(racer.name).width + 18;
    ctx.fillStyle = 'rgba(28,16,51,0.78)';
    roundRect(ctx, cx - tw / 2, top - clamp(w * 0.16, 22, 40), tw, clamp(w * 0.14, 20, 34), 9);
    ctx.fill();
    ctx.fillStyle = racer.body;
    ctx.beginPath(); ctx.arc(cx - tw / 2 + 13, top - clamp(w * 0.16, 22, 40) + clamp(w * 0.14, 20, 34) / 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.paper;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(racer.name, cx + 7, top - clamp(w * 0.16, 22, 40) + clamp(w * 0.14, 20, 34) / 2 + 1);
    ctx.restore();
  }
}

// ----------------------------------------------------------------- scenery
function drawSprite(ctx, seg, sprite) {
  const scale = seg.p1.screen.scale;
  const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_W * W / 2;
  const baseY = seg.p1.screen.y;
  const unit = scale * W / 2; // pixels per world unit
  if (sprite.kind === 'lantern') {
    const postH = 1500 * unit;
    if (postH < 6) return;
    ctx.fillStyle = '#241a3d';
    ctx.fillRect(destX - Math.max(1, 26 * unit), baseY - postH, Math.max(2, 52 * unit), postH);
    const r = 230 * unit;
    const ly = baseY - postH;
    const glow = ctx.createRadialGradient(destX, ly, 2, destX, ly, r * 2.6);
    glow.addColorStop(0, 'rgba(255,180,84,0.85)');
    glow.addColorStop(1, 'rgba(255,140,66,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(destX - r * 2.6, ly - r * 2.6, r * 5.2, r * 5.2);
    ctx.fillStyle = '#ffb454';
    ctx.beginPath(); ctx.ellipse(destX, ly, r * 0.78, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c73e4b';
    ctx.lineWidth = Math.max(1, 22 * unit);
    for (const t of [-0.55, 0, 0.55]) {
      ctx.beginPath(); ctx.ellipse(destX, ly, r * 0.78 * Math.sqrt(1 - t * t), r, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#c73e4b';
    ctx.fillRect(destX - r * 0.4, ly - r * 1.12, r * 0.8, r * 0.2);
    ctx.fillRect(destX - r * 0.4, ly + r * 0.94, r * 0.8, r * 0.2);
  } else if (sprite.kind === 'crate') {
    const s = 720 * unit;
    if (s < 5) return;
    ctx.fillStyle = '#a06a3f';
    ctx.fillRect(destX - s / 2, baseY - s, s, s);
    ctx.strokeStyle = '#6e4525';
    ctx.lineWidth = Math.max(1, s * 0.06);
    ctx.strokeRect(destX - s / 2, baseY - s, s, s);
    ctx.beginPath();
    ctx.moveTo(destX - s / 2, baseY - s); ctx.lineTo(destX + s / 2, baseY);
    ctx.moveTo(destX + s / 2, baseY - s); ctx.lineTo(destX - s / 2, baseY);
    ctx.stroke();
  } else if (sprite.kind === 'barrel') {
    const bw = 520 * unit, bh = 780 * unit;
    if (bh < 5) return;
    ctx.fillStyle = '#2ec4b6';
    roundRect(ctx, destX - bw / 2, baseY - bh, bw, bh, bw * 0.24); ctx.fill();
    ctx.fillStyle = 'rgba(28,16,51,0.35)';
    ctx.fillRect(destX - bw / 2, baseY - bh * 0.72, bw, bh * 0.1);
    ctx.fillRect(destX - bw / 2, baseY - bh * 0.3, bw, bh * 0.1);
  } else if (sprite.kind === 'palm') {
    const ph = 2400 * unit;
    if (ph < 10) return;
    ctx.strokeStyle = '#5e3d2a';
    ctx.lineWidth = Math.max(2, 90 * unit);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(destX, baseY);
    ctx.quadraticCurveTo(destX + ph * 0.1, baseY - ph * 0.6, destX + ph * 0.22, baseY - ph);
    ctx.stroke();
    ctx.strokeStyle = '#1d9488';
    ctx.lineWidth = Math.max(2, 60 * unit);
    for (let i = 0; i < 6; i++) {
      const a = -0.4 - i * 0.5;
      ctx.beginPath();
      ctx.moveTo(destX + ph * 0.22, baseY - ph);
      ctx.quadraticCurveTo(
        destX + ph * 0.22 + Math.cos(a) * ph * 0.34, baseY - ph + Math.sin(a) * ph * 0.3 - ph * 0.1,
        destX + ph * 0.22 + Math.cos(a) * ph * 0.52, baseY - ph + Math.sin(a) * ph * 0.3 + ph * 0.14);
      ctx.stroke();
    }
  } else if (sprite.kind === 'sign') {
    const bw = 1900 * unit, bh = 760 * unit;
    if (bw < 26) return;
    ctx.fillStyle = '#241a3d';
    ctx.fillRect(destX - 30 * unit, baseY - 900 * unit, 60 * unit, 900 * unit);
    ctx.fillStyle = PALETTE.ink;
    roundRect(ctx, destX - bw / 2, baseY - 900 * unit - bh, bw, bh, bh * 0.14); ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(2, bh * 0.05);
    roundRect(ctx, destX - bw / 2, baseY - 900 * unit - bh, bw, bh, bh * 0.14); ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 ${Math.round(bh * 0.42)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sprite.text, destX, baseY - 900 * unit - bh / 2 + 2);
  } else if (sprite.kind === 'bunting') {
    const topY = baseY - 2100 * unit;
    const half = seg.p1.screen.w * 1.5;
    if (half < 30) return;
    ctx.strokeStyle = 'rgba(255,246,233,0.85)';
    ctx.lineWidth = Math.max(1, 26 * unit);
    ctx.beginPath();
    ctx.moveTo(seg.p1.screen.x - half, topY);
    ctx.quadraticCurveTo(seg.p1.screen.x, topY + 340 * unit, seg.p1.screen.x + half, topY);
    ctx.stroke();
    const colors = ['#ff5964', '#ffc53d', '#2ec4b6', '#4cc9f0', '#ff8fab'];
    for (let i = 0; i < 11; i++) {
      const t = (i + 0.5) / 11;
      const bx = lerp(seg.p1.screen.x - half, seg.p1.screen.x + half, t);
      const by = topY + Math.sin(t * Math.PI) * 300 * unit;
      const fs = 300 * unit;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.moveTo(bx - fs * 0.4, by);
      ctx.lineTo(bx + fs * 0.4, by);
      ctx.lineTo(bx, by + fs);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawItemBox(ctx, seg, offset, taken) {
  if (taken) return;
  const scale = seg.p1.screen.scale;
  const unit = scale * W / 2;
  const size = 700 * unit;
  if (size < 7) return;
  const cx = seg.p1.screen.x + scale * offset * ROAD_W * W / 2;
  const bob = Math.sin(G.wall * 3.2 + seg.index) * 90 * unit;
  const cy = seg.p1.screen.y - 620 * unit + bob;
  const squash = 0.72 + Math.abs(Math.sin(G.wall * 2.4 + seg.index * 0.7)) * 0.28;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(squash, 1);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 1.05);
  glow.addColorStop(0, 'rgba(255,197,61,0.75)');
  glow.addColorStop(1, 'rgba(255,140,66,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-size * 1.05, -size * 1.05, size * 2.1, size * 2.1);
  const grad = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
  grad.addColorStop(0, '#ffd166');
  grad.addColorStop(0.55, '#ff8fab');
  grad.addColorStop(1, '#ff5964');
  ctx.fillStyle = grad;
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.fill();
  ctx.strokeStyle = PALETTE.paper;
  ctx.lineWidth = Math.max(2, size * 0.07);
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.stroke();
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `900 ${Math.round(size * 0.72)}px Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}

function drawSlick(ctx, seg, slick) {
  const scale = seg.p1.screen.scale;
  const unit = scale * W / 2;
  const w = 980 * unit;
  if (w < 8) return;
  const cx = seg.p1.screen.x + scale * slick.offset * ROAD_W * W / 2;
  const cy = seg.p1.screen.y - 30 * unit;
  ctx.fillStyle = 'rgba(16,12,28,0.92)';
  ctx.beginPath(); ctx.ellipse(cx, cy, w / 2, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(76,201,240,0.75)';
  ctx.lineWidth = Math.max(1.5, w * 0.03);
  ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.34, w * 0.1, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,143,171,0.7)';
  ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.22, w * 0.065, 0, Math.PI * 1.1, Math.PI * 1.8); ctx.stroke();
}

function drawGantry(ctx, seg) {
  const scale = seg.p1.screen.scale;
  const unit = scale * W / 2;
  const roadHalf = seg.p1.screen.w;
  const cx = seg.p1.screen.x;
  const baseY = seg.p1.screen.y;
  const postH = 2350 * unit;
  if (postH < 24) return;
  ctx.fillStyle = '#241a3d';
  ctx.fillRect(cx - roadHalf * 1.22 - 60 * unit, baseY - postH, 120 * unit, postH);
  ctx.fillRect(cx + roadHalf * 1.22 - 60 * unit, baseY - postH, 120 * unit, postH);
  const bannerY = baseY - postH;
  const bannerH = 620 * unit;
  const bannerW = roadHalf * 2.56;
  // Checkered banner with FINISH.
  const cell = bannerW / 16;
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#17141f' : PALETTE.paper;
      ctx.fillRect(cx - bannerW / 2 + i * cell, bannerY + j * bannerH / 2, cell + 1, bannerH / 2 + 1);
    }
  }
  ctx.fillStyle = 'rgba(28,16,51,0.88)';
  const plateW = bannerW * 0.44;
  roundRect(ctx, cx - plateW / 2, bannerY + bannerH * 0.12, plateW, bannerH * 0.76, bannerH * 0.16); ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `900 ${Math.round(bannerH * 0.52)}px Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ FINISH ★', cx, bannerY + bannerH * 0.52);
  // Start lights hanging under the banner.
  if (G.mode === 'countdown' || G.mode === 'title') {
    const lit = G.mode === 'title' ? 0 : G.countdown > 2.6 ? 1 : G.countdown > 1.6 ? 2 : G.countdown > 0.6 ? 3 : 0;
    for (let i = 0; i < 3; i++) {
      const lx = cx + (i - 1) * 420 * unit;
      const ly = bannerY + bannerH + 300 * unit;
      ctx.fillStyle = '#17141f';
      ctx.beginPath(); ctx.arc(lx, ly, 215 * unit, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < lit ? '#ff2e3e' : G.mode === 'countdown' && G.countdown <= 0.6 ? '#38b000' : '#4a4360';
      ctx.beginPath(); ctx.arc(lx, ly, 165 * unit, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// -------------------------------------------------------------------- road
function renderSegment(ctx, seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const r1 = p1.w / 7, r2 = p2.w / 7;
  const l1 = p1.w / 32, l2 = p2.w / 32;
  const ground = seg.alt ? PALETTE.groundA : PALETTE.groundB;
  const rumble = seg.alt ? PALETTE.rumbleA : PALETTE.rumbleB;
  const road = seg.index < 2 ? '#3d3654' : (seg.alt ? PALETTE.roadA : PALETTE.roadB);
  ctx.fillStyle = ground;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  // Pier planks at the road edge.
  polygon(ctx, p1.x - p1.w - r1 * 2.6, p1.y, p1.x - p1.w - r1, p1.y, p2.x - p2.w - r2, p2.y, p2.x - p2.w - r2 * 2.6, p2.y, seg.alt ? PALETTE.pierA : PALETTE.pierB);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w + r1 * 2.6, p1.y, p2.x + p2.w + r2 * 2.6, p2.y, p2.x + p2.w + r2, p2.y, seg.alt ? PALETTE.pierA : PALETTE.pierB);
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rumble);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);
  // Checkered start/finish strip.
  if (seg.index < 2) {
    const cells = 8;
    for (let i = 0; i < cells; i++) {
      const t1 = i / cells, t2 = (i + 1) / cells;
      const x1a = lerp(p1.x - p1.w, p1.x + p1.w, t1), x1b = lerp(p1.x - p1.w, p1.x + p1.w, t2);
      const x2a = lerp(p2.x - p2.w, p2.x + p2.w, t1), x2b = lerp(p2.x - p2.w, p2.x + p2.w, t2);
      polygon(ctx, x1a, p1.y, x1b, p1.y, x2b, p2.y, x2a, p2.y, (i + seg.index) % 2 ? '#17141f' : PALETTE.paper);
    }
  } else if (seg.alt) {
    for (const laneX of [-1 / 3, 1 / 3]) {
      polygon(ctx,
        p1.x + laneX * p1.w - l1 / 2, p1.y, p1.x + laneX * p1.w + l1 / 2, p1.y,
        p2.x + laneX * p2.w + l2 / 2, p2.y, p2.x + laneX * p2.w - l2 / 2, p2.y, PALETTE.lane);
    }
  }
  if (seg.fog > 0.02) {
    ctx.fillStyle = `rgba(255,150,110,${(seg.fog * 0.82).toFixed(3)})`;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  }
}

export function render(ctx) {
  drawBackdrop(ctx);
  const track = G.track;
  // World z is per-lap; total progress wraps into the circuit for rendering.
  // The camera sits PLAYER_Z behind the kart.
  const wrapped = ((G.playerZ % track.trackLength) + track.trackLength) % track.trackLength;
  const position = ((wrapped - PLAYER_Z) % track.trackLength + track.trackLength) % track.trackLength;
  const baseSegment = findSegment(track, position);
  const basePercent = ((position % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
  const playerSegment = findSegment(track, position + PLAYER_Z);
  const playerPercent = (((position + PLAYER_Z) % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
  const playerY = lerp(playerSegment.y1, playerSegment.y2, playerPercent);
  const maxYStart = H;
  let maxY = maxYStart;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);

  // Which racers / slicks / fireworks / particles sit in each segment.
  const bySegment = new Map();
  const bucket = (z, entry) => {
    const seg = findSegment(track, z);
    if (!bySegment.has(seg.index)) bySegment.set(seg.index, []);
    bySegment.get(seg.index).push(entry);
  };
  for (const r of G.racers.slice(1)) bucket(r.z, { kind: 'kart', racer: r });
  for (const s of G.slicks) bucket(s.z, { kind: 'slick', slick: s });
  for (const f of G.fireworks) bucket(f.z, { kind: 'firework', fw: f });
  for (const p of G.particles) if (p.world) bucket(p.z, { kind: 'particle', p });

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = 1 - Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DIST, 2));
    seg.clip = maxY;
    seg.p1 = seg.p1 ?? { world: {}, camera: {}, screen: {} };
    seg.p2 = seg.p2 ?? { world: {}, camera: {}, screen: {} };
    seg.p1.world = { x: 0, y: seg.y1, z: seg.index * SEG_LEN };
    seg.p2.world = { x: 0, y: seg.y2, z: (seg.index + 1) * SEG_LEN };
    const camZ = position - (seg.looped ? track.trackLength : 0);
    project(seg.p1, G.playerX * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, G.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ);
    x += dx;
    dx += seg.curve;
    seg.drawn = false;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    renderSegment(ctx, seg);
    seg.drawn = true;
    maxY = seg.p1.screen.y;
  }

  // Sprites, boxes and karts, far to near, clipped by the hill crest.
  for (let n = DRAW_DIST - 1; n > 0; n--) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    if (!seg.drawn) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, seg.clip ?? H);
    ctx.clip();
    for (const sprite of seg.sprites) drawSprite(ctx, seg, sprite);
    if (seg.index === 0) drawGantry(ctx, seg);
    if (seg.boxes) {
      seg.boxes.forEach((offset, b) => {
        const taken = (G.boxesTaken.get(seg.index + ':' + b) ?? 0) > G.wall;
        drawItemBox(ctx, seg, offset, taken);
      });
    }
    const entries = bySegment.get(seg.index) ?? [];
    for (const e of entries) {
      if (e.kind === 'slick') drawSlick(ctx, seg, e.slick);
    }
    for (const e of entries) {
      if (e.kind === 'particle') {
        const p = e.p;
        const scale = seg.p1.screen.scale;
        const px = seg.p1.screen.x + scale * p.offset * ROAD_W * W / 2;
        const py = seg.p1.screen.y - (p.rise ?? 0) * 900 * scale * W / 2 - 120 * scale * W / 2;
        const size = Math.max(1.5, p.size * scale * W / 2);
        const fade = clamp(1 - (G.wall - p.born) / p.life, 0, 1);
        ctx.globalAlpha = fade * 0.85;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(px, py, size / 2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (e.kind === 'firework') {
        const scale = seg.p1.screen.scale;
        const px = seg.p1.screen.x + scale * e.fw.offset * ROAD_W * W / 2;
        const py = seg.p1.screen.y - 520 * scale * W / 2;
        const r = Math.max(4, 300 * scale * W / 2);
        const glow = ctx.createRadialGradient(px, py, 1, px, py, r * 2);
        glow.addColorStop(0, 'rgba(255,246,233,0.95)');
        glow.addColorStop(0.4, 'rgba(255,89,100,0.8)');
        glow.addColorStop(1, 'rgba(255,89,100,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(px - r * 2, py - r * 2, r * 4, r * 4);
        ctx.fillStyle = PALETTE.paper;
        ctx.beginPath(); ctx.arc(px, py, r * 0.45, 0, Math.PI * 2); ctx.fill();
      } else if (e.kind === 'kart') {
        const r = e.racer;
        const scale = seg.p1.screen.scale;
        const destX = seg.p1.screen.x + scale * r.offset * ROAD_W * W / 2;
        const destW = 980 * scale * W / 2;
        if (destW < 12) continue;
        // Interpolate Y inside the segment for smooth motion.
        const segPct = (((r.z % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
        const destY = lerp(seg.p1.screen.y, seg.p2.screen.y, segPct);
        drawKart(ctx, destX, destY, destW, r, {
          nameTag: true,
          boost: G.wall < r.boostUntil,
          spinAngle: G.wall < r.spinUntil ? (G.wall * 11 + r.index) % (Math.PI * 2) : 0,
          tilt: clamp(-seg.curve * 0.012, -0.09, 0.09),
        });
      }
    }
    ctx.restore();
  }

  drawPlayerKart(ctx);
  drawScreenParticles(ctx);
  if (playerBoosting() && G.mode === 'racing') drawSpeedLines(ctx);
}

function drawPlayerKart(ctx) {
  const speedPercent = clamp(G.speed / MAX_SPEED, 0, 1.5);
  const bounce = Math.sin(G.wall * 26) * 2.2 * speedPercent + (Math.random() - 0.5) * G.shake * 14;
  const cx = W / 2 + G.steerVis * 26 + (Math.random() - 0.5) * G.shake * 18;
  const baseY = H - 14 + bounce;
  const w = 372;
  drawKart(ctx, cx, baseY, w, G.racers[0], {
    boost: playerBoosting(),
    brake: input.down && G.mode === 'racing',
    shield: G.shield,
    spinAngle: playerSpinning() ? (G.wall * 12) % (Math.PI * 2) : 0,
    tilt: G.drifting ? -G.driftDir * 0.17 : G.steerVis * 0.045,
  });
  // Drift charge meter under the kart.
  if (G.drifting && G.driftCharge > 0.08) {
    const pct = clamp(G.driftCharge / 1.15, 0, 1);
    ctx.fillStyle = 'rgba(28,16,51,0.72)';
    roundRect(ctx, cx - 110, baseY + 4, 220, 16, 8); ctx.fill();
    ctx.fillStyle = G.driftCharge > 1.15 ? '#4cc9f0' : G.driftCharge > 0.45 ? '#ffc53d' : '#e8e4f5';
    roundRect(ctx, cx - 106, baseY + 7, 212 * pct, 10, 5); ctx.fill();
  }
}

function drawScreenParticles(ctx) {
  for (const p of G.particles) {
    if (p.world) continue;
    const age = G.wall - p.born;
    const fade = clamp(1 - age / p.life, 0, 1);
    ctx.globalAlpha = fade;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x + p.vx * age * 60, p.y + p.vy * age * 60 + age * age * 130, p.size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSpeedLines(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,246,233,0.5)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const y = ((i * 97 + G.wall * 900) % H);
    const x = side < 0 ? 26 + (i * 31) % 90 : W - 26 - (i * 31) % 90;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + side * 46, y + 60);
    ctx.stroke();
  }
  ctx.restore();
}

export function updateParticles(dt) {
  for (const p of G.particles) {
    if (!p.world) continue;
    p.z += (p.vz ?? 0) * dt;
    p.offset += (p.voff ?? 0) * dt;
    if (p.rise) p.rise = Math.max(0, p.rise - dt * 0.7);
  }
  G.particles = G.particles.filter((p) => G.wall - p.born < p.life);
}

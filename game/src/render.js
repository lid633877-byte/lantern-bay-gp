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
// A full sunset-harbor panorama: star-flecked sky, low sun with a glitter
// path on the water, layered mountains, a lit skyline, sailboats and a
// cargo ship on the horizon, a ferris wheel and a lighthouse sweeping its
// beam across the bay.
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function drawBackdrop(ctx) {
  const horizon = H * 0.52;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.42, PALETTE.skyMid);
  sky.addColorStop(0.78, '#e85d75');
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon + 2);
  // Early stars in the upper sky, twinkling.
  for (let i = 0; i < 90; i++) {
    const sx = hash(i * 3 + 1) * W;
    const sy = hash(i * 7 + 2) * horizon * 0.52;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(G.wall * 1.6 + i * 1.7));
    ctx.fillStyle = `rgba(255,246,233,${(0.75 * tw * (1 - sy / horizon)).toFixed(3)})`;
    const r = hash(i * 11) > 0.85 ? 2.2 : 1.3;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }
  // Sun, low over the water, drifting with the curves.
  const sunX = W * 0.57 - G.skyOffset * W * 0.55;
  const sunY = horizon - 74;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,217,102,0.95)');
  glow.addColorStop(0.32, 'rgba(255,150,80,0.55)');
  glow.addColorStop(1, 'rgba(255,126,71,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 270, sunY - 270, 540, 540);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 54, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,228,0.85)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, Math.PI * 2); ctx.fill();
  // Clouds with lit tops and dusky undersides.
  for (let i = 0; i < 8; i++) {
    const cx = ((i * 197 + 80 - G.skyOffset * W * 1.3) % (W + 300) + W + 300) % (W + 300) - 150;
    const cy = 40 + (i * 47) % 168;
    const cw = 66 + hash(i * 5) * 60;
    ctx.fillStyle = 'rgba(90,40,110,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 9, cw, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.55, cy + 14, cw * 0.62, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 2 ? 'rgba(255,178,150,0.85)' : 'rgba(255,205,170,0.9)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.55, cy + 6, cw * 0.62, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.5, cy + 5, cw * 0.55, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Birds heading home.
  ctx.strokeStyle = 'rgba(28,16,51,0.75)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const bx = ((i * 173 + G.wall * 16) % (W + 120)) - 60;
    const by = 92 + (i * 37) % 110 + Math.sin(G.wall * 2 + i * 2.1) * 5;
    const flap = Math.sin(G.wall * 7 + i * 1.9) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
  // Far mountains, then a nearer ridge.
  for (const [color, amp, base, par] of [['#4a2470', 118, 26, 0.5], [PALETTE.mountain, 74, 8, 0.85]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-4, horizon);
    for (let x = 0; x <= W + 64; x += 32) {
      const px = x - ((G.hillOffset * W * par) % 32);
      ctx.lineTo(px, horizon - base - Math.abs(Math.sin((x + G.hillOffset * 900 * par) * 0.0075)) * amp);
    }
    ctx.lineTo(W + 4, horizon);
    ctx.closePath(); ctx.fill();
  }
  // Sea below the horizon (the pier road covers the middle of it).
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, '#2a6a8a');
  sea.addColorStop(0.35, '#1e5273');
  sea.addColorStop(1, PALETTE.sea);
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, W, H - horizon);
  // The sun's glitter path on the water.
  for (let i = 0; i < 70; i++) {
    const t = hash(i * 13 + 4);
    const sy = horizon + 6 + t * (H - horizon - 26);
    const spread = 26 + t * 150;
    const sx = sunX + (hash(i * 17 + 9) - 0.5) * 2 * spread + Math.sin(G.wall * 2 + i) * 6;
    ctx.fillStyle = `rgba(255,${190 + Math.floor(hash(i) * 40)},110,${(0.55 - t * 0.3).toFixed(3)})`;
    ctx.fillRect(sx, sy, 12 + t * 42, 2.6);
  }
  // General sparkle.
  ctx.fillStyle = 'rgba(180,230,240,0.4)';
  for (let i = 0; i < 44; i++) {
    const sx = ((i * 173.3 + G.wall * 14) % W);
    const sy = horizon + 8 + (i * 37.7) % (H - horizon - 30);
    ctx.fillRect(sx, sy, 12 + (i % 4) * 8, 2.2);
  }
  drawSkyline(ctx, horizon);
  drawShip(ctx, W * 0.40 - G.skyOffset * W * 0.22, horizon);
  drawSailboat(ctx, W * 0.16 - G.skyOffset * W * 0.3, horizon + 4, 1);
  drawSailboat(ctx, W * 0.86 - G.skyOffset * W * 0.26, horizon + 6, 0.72);
  drawFerrisWheel(ctx, W - 352 - G.skyOffset * W * 0.32, horizon - 116, 92);
  drawLighthouse(ctx, W - 178 - G.skyOffset * W * 0.28, horizon);
}

// Harbor-front buildings along the horizon, windows lit for the evening.
function drawSkyline(ctx, horizon) {
  let x = -30 - ((G.skyOffset * W * 0.45) % 90);
  let i = Math.floor(G.skyOffset * 14);
  while (x < W + 40) {
    const bw = 46 + hash(i * 3 + 21) * 58;
    const bh = 44 + hash(i * 7 + 33) * 96;
    ctx.fillStyle = i % 2 ? '#2a1850' : '#241244';
    ctx.fillRect(x, horizon - bh, bw, bh);
    if (hash(i * 11) > 0.6) ctx.fillRect(x + bw * 0.3, horizon - bh - 12, bw * 0.4, 12);
    for (let wy = horizon - bh + 10; wy < horizon - 8; wy += 15) {
      for (let wx = x + 7; wx < x + bw - 8; wx += 14) {
        if (hash(wx * 0.37 + wy * 1.13 + i) > 0.45) {
          ctx.fillStyle = hash(wx + wy) > 0.3 ? 'rgba(255,197,61,0.92)' : 'rgba(140,225,245,0.9)';
          ctx.fillRect(wx, wy, 6, 8);
        }
      }
    }
    x += bw + 6 + hash(i * 5) * 22;
    i++;
  }
}

function drawSailboat(ctx, x, waterY, s) {
  ctx.save();
  ctx.translate(x, waterY);
  ctx.scale(s, s);
  const bob = Math.sin(G.wall * 1.3 + x * 0.01) * 2;
  ctx.translate(0, bob);
  ctx.fillStyle = 'rgba(20,12,44,0.9)';
  ctx.beginPath();
  ctx.moveTo(-34, 0); ctx.lineTo(38, 0); ctx.lineTo(26, 12); ctx.lineTo(-22, 12);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,44,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -62); ctx.stroke();
  ctx.fillStyle = 'rgba(255,243,228,0.95)';
  ctx.beginPath();
  ctx.moveTo(3, -60); ctx.lineTo(3, -4); ctx.lineTo(30, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,143,171,0.92)';
  ctx.beginPath();
  ctx.moveTo(-3, -54); ctx.lineTo(-3, -4); ctx.lineTo(-24, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffc53d';
  ctx.beginPath(); ctx.arc(0, -64, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawShip(ctx, x, waterY) {
  ctx.save();
  ctx.translate(x, waterY);
  ctx.fillStyle = 'rgba(24,14,50,0.92)';
  ctx.beginPath();
  ctx.moveTo(-118, 0); ctx.lineTo(124, 0); ctx.lineTo(102, 20); ctx.lineTo(-92, 20);
  ctx.closePath(); ctx.fill();
  const cols = ['#c73e4b', '#1d9488', '#d99a16', '#2d9bc4', '#5a3ed1'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = cols[i];
    ctx.fillRect(-104 + i * 40, -26 - (i % 2) * 16, 36, 24);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-104 + i * 40, -26 - (i % 2) * 16, 36, 5);
  }
  ctx.fillStyle = 'rgba(255,243,228,0.95)';
  ctx.fillRect(88, -52, 30, 52);
  ctx.fillStyle = '#241a3d';
  for (let r = 0; r < 4; r++) ctx.fillRect(93, -46 + r * 12, 20, 6);
  ctx.fillStyle = 'rgba(255,197,61,0.95)';
  ctx.beginPath(); ctx.arc(103, -58, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFerrisWheel(ctx, cx, cy, r) {
  ctx.save();
  // Support legs first, behind the rim.
  ctx.strokeStyle = 'rgba(24,14,50,0.95)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.58, cy + r + 34); ctx.lineTo(cx, cy);
  ctx.lineTo(cx + r * 0.58, cy + r + 34);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(24,14,50,0.9)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2); ctx.stroke();
  const rot = G.wall * 0.07;
  const cabinCols = ['#ffc53d', '#ff8fab', '#4cc9f0', '#2ec4b6'];
  for (let i = 0; i < 10; i++) {
    const a = rot + i * Math.PI / 5;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    ctx.strokeStyle = 'rgba(24,14,50,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = cabinCols[i % 4];
    roundRect(ctx, x - 12, y - 3, 24, 19, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,233,0.95)';
    ctx.fillRect(x - 7, y + 2, 14, 7);
  }
  // Rim lights chasing around the wheel.
  for (let i = 0; i < 30; i++) {
    const a = i * Math.PI / 15;
    const lit = Math.floor(G.wall * 3 + i) % 3 !== 0;
    ctx.fillStyle = lit ? cabinCols[i % 4] : 'rgba(255,246,233,0.35)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const hub = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
  hub.addColorStop(0, 'rgba(255,217,102,0.95)');
  hub.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = hub;
  ctx.fillRect(cx - 32, cy - 32, 64, 64);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawLighthouse(ctx, x, horizon) {
  ctx.save();
  const topY = horizon - 196;
  // Rotating beam sweeping the bay.
  const beamA = Math.sin(G.wall * 0.45) * 0.5;
  ctx.save();
  ctx.translate(x, topY + 16);
  ctx.rotate(beamA);
  const beam = ctx.createLinearGradient(0, 0, -430, 0);
  beam.addColorStop(0, 'rgba(255,236,170,0.55)');
  beam.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(-430, -52); ctx.lineTo(-430, 66);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Rocky base.
  ctx.fillStyle = '#241244';
  ctx.beginPath();
  ctx.moveTo(x - 58, horizon + 4);
  ctx.lineTo(x - 30, horizon - 26);
  ctx.lineTo(x + 34, horizon - 30);
  ctx.lineTo(x + 62, horizon + 4);
  ctx.closePath(); ctx.fill();
  // Striped tower.
  const tw = 44;
  for (let i = 0; i < 5; i++) {
    const y1 = horizon - 24 - i * 30;
    const w1 = tw - i * 3.4;
    ctx.fillStyle = i % 2 ? '#ff5964' : '#fff3e4';
    ctx.beginPath();
    ctx.moveTo(x - w1 / 2, y1);
    ctx.lineTo(x + w1 / 2, y1);
    ctx.lineTo(x + (w1 - 3.4) / 2, y1 - 30);
    ctx.lineTo(x - (w1 - 3.4) / 2, y1 - 30);
    ctx.closePath(); ctx.fill();
  }
  // Lamp room and roof.
  ctx.fillStyle = '#241a3d';
  ctx.fillRect(x - 19, topY + 2, 38, 26);
  const lamp = ctx.createRadialGradient(x, topY + 15, 2, x, topY + 15, 44);
  lamp.addColorStop(0, 'rgba(255,240,190,1)');
  lamp.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(x - 46, topY - 30, 92, 92);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(x - 11, topY + 6, 22, 18);
  ctx.fillStyle = '#c73e4b';
  ctx.beginPath();
  ctx.moveTo(x - 24, topY + 3); ctx.lineTo(x, topY - 24); ctx.lineTo(x + 24, topY + 3);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------- karts
export function drawKart(ctx, cx, baseY, w, racer, opts = {}) {
  const h = w * 0.78;
  const top = baseY - h;
  ctx.save();
  ctx.translate(cx, baseY);
  if (opts.spinAngle) ctx.rotate(opts.spinAngle);
  else if (opts.tilt) ctx.rotate(opts.tilt);
  ctx.translate(-cx, -baseY);

  // Soft shadow plus a dark contact patch under the tires.
  ctx.fillStyle = 'rgba(10,6,26,0.32)';
  ctx.beginPath(); ctx.ellipse(cx, baseY - h * 0.01, w * 0.56, h * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(10,6,26,0.45)';
  ctx.beginPath(); ctx.ellipse(cx, baseY - h * 0.005, w * 0.44, h * 0.06, 0, 0, Math.PI * 2); ctx.fill();

  // Drift smoke curling off the rear tires.
  if (opts.drift) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const px = cx + side * w * (0.42 + i * 0.07) + (Math.random() - 0.5) * w * 0.05;
        const py = baseY - h * (0.05 + i * 0.09);
        const pr = w * (0.07 + i * 0.035);
        ctx.fillStyle = `rgba(226,220,240,${0.34 - i * 0.07})`;
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  const tireW = w * 0.23, tireH = h * 0.5;
  const drawTire = (tx, ty, tw, th) => {
    ctx.fillStyle = '#14111d';
    roundRect(ctx, tx - tw / 2, ty - th, tw, th, tw * 0.34); ctx.fill();
    // Tread blocks.
    ctx.fillStyle = 'rgba(255,246,233,0.14)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(tx - tw * 0.42, ty - th + th * (0.14 + i * 0.22), tw * 0.84, th * 0.07);
    }
    ctx.fillStyle = '#2c2838';
    roundRect(ctx, tx - tw * 0.34, ty - th * 0.9, tw * 0.68, th * 0.8, tw * 0.26); ctx.fill();
    // Whitewall ring and hub.
    ctx.strokeStyle = '#e8e4f5';
    ctx.lineWidth = Math.max(1.5, tw * 0.07);
    ctx.beginPath(); ctx.arc(tx, ty - th * 0.36, tw * 0.24, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = racer.body;
    ctx.beginPath(); ctx.arc(tx, ty - th * 0.36, tw * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6e9';
    ctx.beginPath(); ctx.arc(tx, ty - th * 0.36, tw * 0.05, 0, Math.PI * 2); ctx.fill();
  };
  drawTire(cx - w * 0.41, baseY, tireW, tireH);
  drawTire(cx + w * 0.41, baseY, tireW, tireH);
  drawTire(cx - w * 0.35, baseY - h * 0.32, tireW * 0.7, tireH * 0.64);
  drawTire(cx + w * 0.35, baseY - h * 0.32, tireW * 0.7, tireH * 0.64);

  // Boost flames from the exhausts — layered, blue-cored on a super boost.
  if (opts.boost) {
    for (const side of [-1, 1]) {
      const fx = cx + side * w * 0.14;
      const flick = 0.8 + Math.random() * 0.6;
      const layers = opts.super
        ? [[1, 'rgba(76,201,240,0.75)'], [0.66, '#7be0ff'], [0.36, '#ffffff']]
        : [[1, 'rgba(255,89,100,0.8)'], [0.68, '#ff8c42'], [0.4, '#ffd166'], [0.2, '#fff3e4']];
      for (const [scaleF, color] of layers) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(fx - w * 0.07 * scaleF, baseY - h * 0.15);
        ctx.quadraticCurveTo(fx - w * 0.075 * scaleF, baseY + h * 0.16 * flick * scaleF, fx, baseY + h * 0.42 * flick * scaleF);
        ctx.quadraticCurveTo(fx + w * 0.075 * scaleF, baseY + h * 0.16 * flick * scaleF, fx + w * 0.07 * scaleF, baseY - h * 0.15);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  // Side pods.
  for (const side of [-1, 1]) {
    const podGrad = ctx.createLinearGradient(0, baseY - h * 0.42, 0, baseY - h * 0.05);
    podGrad.addColorStop(0, racer.body);
    podGrad.addColorStop(1, racer.dark);
    ctx.fillStyle = podGrad;
    roundRect(ctx, cx + side * w * 0.30 - w * 0.11, baseY - h * 0.40, w * 0.22, h * 0.34, w * 0.07);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    roundRect(ctx, cx + side * w * 0.30 - w * 0.09, baseY - h * 0.385, w * 0.18, h * 0.07, w * 0.03);
    ctx.fill();
  }

  // Body shell with a sculpted rear deck.
  const bodyGrad = ctx.createLinearGradient(0, top + h * 0.3, 0, baseY);
  bodyGrad.addColorStop(0, racer.body);
  bodyGrad.addColorStop(1, racer.dark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.43, baseY - h * 0.05);
  ctx.lineTo(cx - w * 0.35, baseY - h * 0.44);
  ctx.quadraticCurveTo(cx - w * 0.18, baseY - h * 0.54, cx, baseY - h * 0.54);
  ctx.quadraticCurveTo(cx + w * 0.18, baseY - h * 0.54, cx + w * 0.35, baseY - h * 0.44);
  ctx.lineTo(cx + w * 0.43, baseY - h * 0.05);
  ctx.quadraticCurveTo(cx, baseY + h * 0.03, cx - w * 0.43, baseY - h * 0.05);
  ctx.fill();
  // Sunset highlight streak across the deck.
  ctx.fillStyle = 'rgba(255,214,170,0.4)';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.33, baseY - h * 0.42);
  ctx.quadraticCurveTo(cx, baseY - h * 0.53, cx + w * 0.33, baseY - h * 0.42);
  ctx.lineTo(cx + w * 0.30, baseY - h * 0.36);
  ctx.quadraticCurveTo(cx, baseY - h * 0.46, cx - w * 0.30, baseY - h * 0.36);
  ctx.closePath(); ctx.fill();
  // Racing stripe down the middle.
  ctx.fillStyle = 'rgba(255,246,233,0.92)';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.065, baseY - h * 0.50);
  ctx.lineTo(cx + w * 0.065, baseY - h * 0.50);
  ctx.lineTo(cx + w * 0.085, baseY - h * 0.16);
  ctx.lineTo(cx - w * 0.085, baseY - h * 0.16);
  ctx.closePath(); ctx.fill();
  // Brake lights with glow.
  for (const side of [-1, 1]) {
    if (opts.brake || opts.boost) {
      ctx.fillStyle = 'rgba(255,46,62,0.35)';
      ctx.beginPath(); ctx.arc(cx + side * w * 0.28, baseY - h * 0.30, w * 0.115, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = opts.brake ? '#ff2e3e' : '#b81c2a';
    roundRect(ctx, cx + side * w * 0.28 - w * 0.08, baseY - h * 0.335, w * 0.16, h * 0.075, h * 0.03);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(cx + side * w * 0.28 - w * 0.065, baseY - h * 0.325, w * 0.13, h * 0.02);
  }
  // Diffuser with fins.
  ctx.fillStyle = '#1d1730';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.24, baseY - h * 0.14);
  ctx.lineTo(cx + w * 0.24, baseY - h * 0.14);
  ctx.lineTo(cx + w * 0.27, baseY - h * 0.02);
  ctx.lineTo(cx - w * 0.27, baseY - h * 0.02);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,233,0.35)';
  ctx.lineWidth = Math.max(1, w * 0.008);
  for (const t of [-0.16, -0.08, 0, 0.08, 0.16]) {
    ctx.beginPath();
    ctx.moveTo(cx + t * w, baseY - h * 0.135);
    ctx.lineTo(cx + t * w * 1.12, baseY - h * 0.025);
    ctx.stroke();
  }
  // Chrome exhaust pipes.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#cfd4e6';
    ctx.beginPath(); ctx.arc(cx + side * w * 0.14, baseY - h * 0.135, w * 0.052, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3a4a';
    ctx.beginPath(); ctx.arc(cx + side * w * 0.14, baseY - h * 0.135, w * 0.032, 0, Math.PI * 2); ctx.fill();
  }
  // Number plate.
  ctx.fillStyle = PALETTE.paper;
  roundRect(ctx, cx - w * 0.105, baseY - h * 0.36, w * 0.21, h * 0.165, w * 0.03); ctx.fill();
  ctx.strokeStyle = racer.dark;
  ctx.lineWidth = Math.max(1.5, w * 0.01);
  roundRect(ctx, cx - w * 0.105, baseY - h * 0.36, w * 0.21, h * 0.165, w * 0.03); ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `900 ${Math.round(h * 0.125)}px Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String((racer.index ?? 0) + 1), cx, baseY - h * 0.272);

  // Spoiler wing on struts, raised clear of the helmet, with endplates.
  const wingY = top + h * 0.015;
  ctx.fillStyle = '#241a3d';
  ctx.fillRect(cx - w * 0.25, wingY + h * 0.10, w * 0.05, h * 0.30);
  ctx.fillRect(cx + w * 0.20, wingY + h * 0.10, w * 0.05, h * 0.30);
  const wingGrad = ctx.createLinearGradient(0, wingY, 0, wingY + h * 0.13);
  wingGrad.addColorStop(0, racer.body);
  wingGrad.addColorStop(1, racer.dark);
  ctx.fillStyle = wingGrad;
  roundRect(ctx, cx - w * 0.47, wingY, w * 0.94, h * 0.125, h * 0.045); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(cx - w * 0.45, wingY + h * 0.012, w * 0.9, h * 0.028);
  for (const side of [-1, 1]) {
    ctx.fillStyle = racer.dark;
    roundRect(ctx, cx + side * w * 0.47 - w * 0.022, wingY - h * 0.035, w * 0.044, h * 0.20, w * 0.015);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.paper;
  ctx.font = `900 ${Math.round(h * 0.082)}px Arial, sans-serif`;
  ctx.fillText('LANTERN BAY', cx, wingY + h * 0.068);

  // Seat and headrest behind the driver.
  ctx.fillStyle = '#241a3d';
  roundRect(ctx, cx - w * 0.16, top + h * 0.30, w * 0.32, h * 0.30, w * 0.06); ctx.fill();
  // Driver suit.
  ctx.fillStyle = racer.dark;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.165, baseY - h * 0.42);
  ctx.quadraticCurveTo(cx - w * 0.185, top + h * 0.36, cx - w * 0.10, top + h * 0.32);
  ctx.lineTo(cx + w * 0.10, top + h * 0.32);
  ctx.quadraticCurveTo(cx + w * 0.185, top + h * 0.36, cx + w * 0.165, baseY - h * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = racer.body;
  ctx.fillRect(cx - w * 0.045, top + h * 0.34, w * 0.09, h * 0.24);
  // Steering wheel the driver is holding.
  const wheelY = baseY - h * 0.475;
  ctx.strokeStyle = '#17141f';
  ctx.lineWidth = w * 0.035;
  ctx.beginPath(); ctx.ellipse(cx, wheelY, w * 0.155, h * 0.085, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = w * 0.02;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.15, wheelY); ctx.lineTo(cx + w * 0.15, wheelY);
  ctx.moveTo(cx, wheelY); ctx.lineTo(cx, wheelY + h * 0.08);
  ctx.stroke();
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.arc(cx, wheelY, w * 0.035, 0, Math.PI * 2); ctx.fill();
  // Arms reaching to the wheel, gloves gripping it.
  ctx.strokeStyle = racer.dark;
  ctx.lineWidth = w * 0.082;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.145, top + h * 0.40);
  ctx.quadraticCurveTo(cx - w * 0.24, top + h * 0.48, cx - w * 0.15, wheelY - h * 0.01);
  ctx.moveTo(cx + w * 0.145, top + h * 0.40);
  ctx.quadraticCurveTo(cx + w * 0.24, top + h * 0.48, cx + w * 0.15, wheelY - h * 0.01);
  ctx.stroke();
  ctx.fillStyle = racer.helmet;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(cx + side * w * 0.15, wheelY - h * 0.01, w * 0.045, 0, Math.PI * 2); ctx.fill();
  }
  // Helmet with stripe, rear vent and shine.
  const helmetR = w * 0.148;
  const helmetY = top + h * 0.285;
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(cx, helmetY, helmetR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.stripe;
  ctx.beginPath();
  ctx.moveTo(cx - helmetR * 0.34, helmetY - helmetR * 0.94);
  ctx.quadraticCurveTo(cx, helmetY - helmetR * 1.12, cx + helmetR * 0.34, helmetY - helmetR * 0.94);
  ctx.lineTo(cx + helmetR * 0.30, helmetY + helmetR * 0.92);
  ctx.quadraticCurveTo(cx, helmetY + helmetR * 1.05, cx - helmetR * 0.30, helmetY + helmetR * 0.92);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(23,20,31,0.75)';
  roundRect(ctx, cx - helmetR * 0.42, helmetY + helmetR * 0.52, helmetR * 0.84, helmetR * 0.2, helmetR * 0.09);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.ellipse(cx - helmetR * 0.44, helmetY - helmetR * 0.44, helmetR * 0.3, helmetR * 0.17, -0.6, 0, Math.PI * 2); ctx.fill();

  // Shield bubble.
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(76,201,240,0.95)';
    ctx.lineWidth = Math.max(2, w * 0.014);
    ctx.fillStyle = 'rgba(76,201,240,0.16)';
    ctx.beginPath(); ctx.ellipse(cx, baseY - h * 0.42, w * 0.58, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(230,247,255,0.85)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath(); ctx.ellipse(cx, baseY - h * 0.42, w * 0.50, h * 0.54, 0, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
    ctx.fillStyle = 'rgba(230,247,255,0.9)';
    for (let i = 0; i < 6; i++) {
      const a = G.wall * 1.8 + i * Math.PI / 3;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * w * 0.58, baseY - h * 0.42 + Math.sin(a) * h * 0.62, Math.max(2, w * 0.014), 0, Math.PI * 2);
      ctx.fill();
    }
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
  } else if (sprite.kind === 'stall') {
    // Harbor market stall: striped awning, counter, hanging lanterns.
    const sw = 2700 * unit, sh = 1900 * unit;
    if (sw < 30) return;
    ctx.fillStyle = '#241a3d';
    ctx.fillRect(destX - sw * 0.46, baseY - sh * 0.72, sw * 0.05, sh * 0.72);
    ctx.fillRect(destX + sw * 0.41, baseY - sh * 0.72, sw * 0.05, sh * 0.72);
    // Counter with goods.
    ctx.fillStyle = '#7d5134';
    ctx.fillRect(destX - sw * 0.5, baseY - sh * 0.42, sw, sh * 0.42);
    ctx.fillStyle = '#9a683f';
    ctx.fillRect(destX - sw * 0.5, baseY - sh * 0.42, sw, sh * 0.08);
    const goods = ['#ff5964', '#ffc53d', '#2ec4b6', '#ff8fab', '#4cc9f0'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = goods[(i + seg.index) % goods.length];
      ctx.beginPath();
      ctx.arc(destX - sw * 0.36 + i * sw * 0.18, baseY - sh * 0.47, sw * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
    // Striped awning.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? PALETTE.paper : '#ff5964';
      const ax = destX - sw * 0.58 + i * sw * 0.193;
      ctx.beginPath();
      ctx.moveTo(ax, baseY - sh * 0.72);
      ctx.lineTo(ax + sw * 0.1, baseY - sh);
      ctx.lineTo(ax + sw * 0.293, baseY - sh);
      ctx.lineTo(ax + sw * 0.193, baseY - sh * 0.72);
      ctx.closePath(); ctx.fill();
    }
    // Hanging lanterns under the awning.
    for (let i = 0; i < 3; i++) {
      const lx = destX - sw * 0.32 + i * sw * 0.32;
      const ly = baseY - sh * 0.62;
      const lr = sw * 0.075;
      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, lr * 2.4);
      glow.addColorStop(0, 'rgba(255,180,84,0.8)');
      glow.addColorStop(1, 'rgba(255,140,66,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - lr * 2.4, ly - lr * 2.4, lr * 4.8, lr * 4.8);
      ctx.fillStyle = '#ffb454';
      ctx.beginPath(); ctx.ellipse(lx, ly, lr * 0.78, lr, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (sprite.kind === 'crowd') {
    // Grandstand: tiered benches, a sea of bobbing heads, a banner.
    const cw = 3400 * unit, ch = 2100 * unit;
    if (cw < 36) return;
    ctx.fillStyle = '#2a1850';
    ctx.fillRect(destX - cw / 2, baseY - ch, cw, ch);
    ctx.fillStyle = '#3a2470';
    for (let t = 0; t < 4; t++) {
      ctx.fillRect(destX - cw / 2, baseY - ch + t * ch * 0.22, cw, ch * 0.1);
    }
    const cols = ['#ff5964', '#ffc53d', '#2ec4b6', '#4cc9f0', '#ff8fab', '#fff3e4', '#7b5cff'];
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 14; i++) {
        const hx = destX - cw * 0.46 + i * cw * 0.07 + (row % 2) * cw * 0.03;
        const bob = Math.abs(Math.sin(G.wall * 3.4 + i * 1.3 + row * 2.2)) * ch * 0.035;
        const hy = baseY - ch * 0.88 + row * ch * 0.22 - bob;
        ctx.fillStyle = cols[(i + row * 3 + seg.index) % cols.length];
        ctx.beginPath(); ctx.arc(hx, hy, cw * 0.026, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f2c49b';
        ctx.beginPath(); ctx.arc(hx, hy - cw * 0.032, cw * 0.019, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(destX - cw / 2, baseY - ch * 0.16, cw, ch * 0.16);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `900 ${Math.round(ch * 0.115)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★ GO LANTERN BAY ★', destX, baseY - ch * 0.075);
  } else if (sprite.kind === 'tirewall') {
    // Stacked tire wall guarding the fast corners.
    const tw2 = 1080 * unit;
    if (tw2 < 18) return;
    const tr = tw2 * 0.19;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 3; i++) {
        const tx = destX - tw2 / 2 + tr + i * tr * 2.05 + (row % 2) * tr * 0.5;
        const ty = baseY - tr - row * tr * 1.72;
        ctx.fillStyle = (i + row) % 2 ? '#fff3e4' : '#ff5964';
        ctx.beginPath(); ctx.arc(tx, ty, tr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#241a3d';
        ctx.beginPath(); ctx.arc(tx, ty, tr * 0.52, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (sprite.kind === 'arch') {
    // Lantern arch strung over the road.
    const topY = baseY - 2500 * unit;
    const half = seg.p1.screen.w * 1.42;
    if (half < 40) return;
    ctx.fillStyle = '#241a3d';
    ctx.fillRect(seg.p1.screen.x - half - 40 * unit, topY, 80 * unit, baseY - topY);
    ctx.fillRect(seg.p1.screen.x + half - 40 * unit, topY, 80 * unit, baseY - topY);
    ctx.strokeStyle = 'rgba(255,246,233,0.9)';
    ctx.lineWidth = Math.max(1.5, 30 * unit);
    ctx.beginPath();
    ctx.moveTo(seg.p1.screen.x - half, topY);
    ctx.quadraticCurveTo(seg.p1.screen.x, topY + 520 * unit, seg.p1.screen.x + half, topY);
    ctx.stroke();
    const cols = ['#ffb454', '#ff8fab', '#ffc53d', '#ff5964'];
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9;
      const lx = lerp(seg.p1.screen.x - half, seg.p1.screen.x + half, t);
      const ly = topY + Math.sin(t * Math.PI) * 470 * unit + 200 * unit;
      const lr = 210 * unit;
      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, lr * 2.5);
      glow.addColorStop(0, 'rgba(255,180,84,0.75)');
      glow.addColorStop(1, 'rgba(255,140,66,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - lr * 2.5, ly - lr * 2.5, lr * 5, lr * 5);
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.ellipse(lx, ly, lr * 0.76, lr, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(199,62,75,0.8)';
      ctx.lineWidth = Math.max(1, 20 * unit);
      ctx.beginPath(); ctx.ellipse(lx, ly, lr * 0.4, lr, 0, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (sprite.kind === 'boat') {
    // Sailboat moored beside the pier, lantern lit.
    const bw = 2100 * unit;
    if (bw < 24) return;
    const bob = Math.sin(G.wall * 1.4 + seg.index) * 60 * unit;
    const by = baseY + bob;
    ctx.fillStyle = 'rgba(255,180,84,0.35)';
    ctx.beginPath(); ctx.ellipse(destX, baseY + bw * 0.1, bw * 0.55, bw * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5e3d2a';
    ctx.beginPath();
    ctx.moveTo(destX - bw * 0.5, by - bw * 0.22);
    ctx.lineTo(destX + bw * 0.52, by - bw * 0.22);
    ctx.lineTo(destX + bw * 0.34, by);
    ctx.lineTo(destX - bw * 0.32, by);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5964';
    ctx.fillRect(destX - bw * 0.5, by - bw * 0.27, bw * 1.02, bw * 0.06);
    ctx.strokeStyle = '#241a3d';
    ctx.lineWidth = Math.max(2, bw * 0.025);
    ctx.beginPath(); ctx.moveTo(destX, by - bw * 0.22); ctx.lineTo(destX, by - bw * 1.25); ctx.stroke();
    ctx.fillStyle = 'rgba(255,243,228,0.96)';
    ctx.beginPath();
    ctx.moveTo(destX + bw * 0.04, by - bw * 1.2);
    ctx.lineTo(destX + bw * 0.04, by - bw * 0.3);
    ctx.lineTo(destX + bw * 0.44, by - bw * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,143,171,0.94)';
    ctx.beginPath();
    ctx.moveTo(destX - bw * 0.04, by - bw * 1.08);
    ctx.lineTo(destX - bw * 0.04, by - bw * 0.3);
    ctx.lineTo(destX - bw * 0.36, by - bw * 0.3);
    ctx.closePath(); ctx.fill();
    const lr = bw * 0.09;
    const glow = ctx.createRadialGradient(destX, by - bw * 1.3, 1, destX, by - bw * 1.3, lr * 3);
    glow.addColorStop(0, 'rgba(255,197,61,0.9)');
    glow.addColorStop(1, 'rgba(255,140,66,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(destX - lr * 3, by - bw * 1.3 - lr * 3, lr * 6, lr * 6);
    ctx.fillStyle = '#ffc53d';
    ctx.beginPath(); ctx.arc(destX, by - bw * 1.3, lr * 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (sprite.kind === 'flag') {
    // Tall pennant flag snapping in the sea breeze.
    const fh = 2300 * unit;
    if (fh < 16) return;
    ctx.strokeStyle = '#e8e4f5';
    ctx.lineWidth = Math.max(2, 44 * unit);
    ctx.beginPath(); ctx.moveTo(destX, baseY); ctx.lineTo(destX, baseY - fh); ctx.stroke();
    const cols = ['#ff5964', '#ffc53d', '#2ec4b6', '#4cc9f0', '#ff8fab'];
    const wave = Math.sin(G.wall * 5 + seg.index * 1.7) * 90 * unit;
    ctx.fillStyle = cols[seg.index % cols.length];
    ctx.beginPath();
    ctx.moveTo(destX, baseY - fh);
    ctx.quadraticCurveTo(destX + 520 * unit, baseY - fh + 130 * unit + wave, destX + 980 * unit, baseY - fh + 300 * unit + wave);
    ctx.quadraticCurveTo(destX + 520 * unit, baseY - fh + 380 * unit + wave, destX, baseY - fh + 520 * unit);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffc53d';
    ctx.beginPath(); ctx.arc(destX, baseY - fh - 40 * unit, 70 * unit, 0, Math.PI * 2); ctx.fill();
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
  const bandH = p1.y - p2.y;
  // Harbor water either side of the pier, glittering with sunset light.
  ctx.fillStyle = seg.alt ? PALETTE.groundA : PALETTE.groundB;
  ctx.fillRect(0, p2.y, W, bandH);
  if (bandH > 3) {
    for (let i = 0; i < 7; i++) {
      const hx = hash(seg.index * 7 + i * 13 + 3) * W;
      const hy = p2.y + hash(seg.index * 11 + i * 7) * bandH;
      const roadHalfAt = lerp(p2.w, p1.w, bandH > 0 ? (hy - p2.y) / bandH : 0);
      const roadCx = lerp(p2.x, p1.x, bandH > 0 ? (hy - p2.y) / bandH : 0);
      if (Math.abs(hx - roadCx) < roadHalfAt * 1.75) continue; // keep off the pier
      const warm = hash(seg.index + i * 31) > 0.45;
      ctx.fillStyle = warm ? 'rgba(255,190,110,0.5)' : 'rgba(150,220,235,0.42)';
      ctx.fillRect(hx, hy, 10 + hash(i + seg.index) * Math.min(64, bandH * 2.2), Math.max(1.4, bandH * 0.14));
    }
  }
  // Wooden boardwalk promenade with plank seams and glowing edge studs.
  polygon(ctx, p1.x - p1.w - r1 * 3.6, p1.y, p1.x - p1.w - r1, p1.y, p2.x - p2.w - r2, p2.y, p2.x - p2.w - r2 * 3.6, p2.y, seg.alt ? PALETTE.pierA : PALETTE.pierB);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w + r1 * 3.6, p1.y, p2.x + p2.w + r2 * 3.6, p2.y, p2.x + p2.w + r2, p2.y, seg.alt ? PALETTE.pierA : PALETTE.pierB);
  if (bandH > 5) {
    ctx.strokeStyle = 'rgba(60,36,18,0.55)';
    ctx.lineWidth = Math.max(1, bandH * 0.09);
    ctx.beginPath();
    ctx.moveTo(p1.x - p1.w - r1 * 3.6, p1.y); ctx.lineTo(p1.x - p1.w - r1, p1.y);
    ctx.moveTo(p1.x + p1.w + r1, p1.y); ctx.lineTo(p1.x + p1.w + r1 * 3.6, p1.y);
    ctx.stroke();
    // Longitudinal plank lines.
    ctx.strokeStyle = 'rgba(60,36,18,0.35)';
    for (const t of [1.8, 2.7]) {
      ctx.beginPath();
      ctx.moveTo(p1.x - p1.w - r1 * t, p1.y); ctx.lineTo(p2.x - p2.w - r2 * t, p2.y);
      ctx.moveTo(p1.x + p1.w + r1 * t, p1.y); ctx.lineTo(p2.x + p2.w + r2 * t, p2.y);
      ctx.stroke();
    }
  }
  if (seg.index % 3 === 0 && bandH > 4) {
    ctx.fillStyle = 'rgba(255,197,61,0.95)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(p1.x + side * (p1.w + r1 * 3.35), p1.y - bandH * 0.3, Math.max(1.6, bandH * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const rumble = seg.alt ? PALETTE.rumbleA : PALETTE.rumbleB;
  const road = seg.index < 2 ? '#3d3654' : (seg.alt ? PALETTE.roadA : PALETTE.roadB);
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rumble);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);
  // Sunset sheen down the middle of the asphalt.
  polygon(ctx, p1.x - p1.w * 0.34, p1.y, p1.x + p1.w * 0.34, p1.y, p2.x + p2.w * 0.34, p2.y, p2.x - p2.w * 0.34, p2.y, 'rgba(255,170,120,0.10)');
  // Asphalt speckle.
  if (bandH > 6) {
    ctx.fillStyle = 'rgba(255,246,233,0.16)';
    for (let i = 0; i < 5; i++) {
      const t = hash(seg.index * 17 + i * 23);
      const sx = lerp(p1.x - p1.w * 0.92, p1.x + p1.w * 0.92, t);
      ctx.fillRect(sx, p2.y + hash(i * 7 + seg.index) * bandH, Math.max(1.5, bandH * 0.16), Math.max(1, bandH * 0.08));
    }
  }
  // Tire marks scrubbed into the fast corners.
  if (Math.abs(seg.curve) > 1.6 && bandH > 3) {
    for (const laneX of [-0.42, 0.42]) {
      polygon(ctx,
        p1.x + laneX * p1.w - l1 * 1.1, p1.y, p1.x + laneX * p1.w + l1 * 1.1, p1.y,
        p2.x + laneX * p2.w + l2 * 1.1, p2.y, p2.x + laneX * p2.w - l2 * 1.1, p2.y,
        'rgba(18,14,30,0.34)');
    }
  }
  // Boost pad: glowing chevrons pointing down the road.
  if (seg.pad) {
    const pulse = 0.75 + Math.sin(G.wall * 6 + seg.index) * 0.25;
    polygon(ctx, p1.x - p1.w * 0.46, p1.y, p1.x + p1.w * 0.46, p1.y, p2.x + p2.w * 0.46, p2.y, p2.x - p2.w * 0.46, p2.y, `rgba(46,196,182,${(0.4 * pulse).toFixed(3)})`);
    const midX1 = p1.x, midY1 = p1.y;
    ctx.fillStyle = `rgba(140,240,255,${(0.95 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(midX1 - p1.w * 0.34, midY1);
    ctx.lineTo(midX1, midY1 - bandH * 0.95);
    ctx.lineTo(midX1 + p1.w * 0.34, midY1);
    ctx.lineTo(midX1 + p1.w * 0.2, midY1);
    ctx.lineTo(midX1, midY1 - bandH * 0.55);
    ctx.lineTo(midX1 - p1.w * 0.2, midY1);
    ctx.closePath(); ctx.fill();
  }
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
  // Bright edge lines inside the rumble strips.
  polygon(ctx, p1.x - p1.w, p1.y, p1.x - p1.w + l1 * 0.8, p1.y, p2.x - p2.w + l2 * 0.8, p2.y, p2.x - p2.w, p2.y, 'rgba(255,232,201,0.75)');
  polygon(ctx, p1.x + p1.w - l1 * 0.8, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w - l2 * 0.8, p2.y, 'rgba(255,232,201,0.75)');
  if (seg.fog > 0.02) {
    ctx.fillStyle = `rgba(255,150,110,${(seg.fog * 0.68).toFixed(3)})`;
    ctx.fillRect(0, p2.y, W, bandH);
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
        // Rocket body with a sparking trail.
        ctx.strokeStyle = 'rgba(255,197,61,0.85)';
        ctx.lineWidth = Math.max(2, r * 0.16);
        ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(px + (hash(i * 7 + Math.floor(G.wall * 20)) - 0.5) * r, py + r * (0.5 + i * 0.42));
          ctx.lineTo(px + (hash(i * 11) - 0.5) * r * 1.4, py + r * (1.1 + i * 0.42));
          ctx.stroke();
        }
        ctx.fillStyle = '#ff5964';
        roundRect(ctx, px - r * 0.34, py - r * 0.75, r * 0.68, r * 1.25, r * 0.3); ctx.fill();
        ctx.fillStyle = PALETTE.paper;
        ctx.fillRect(px - r * 0.34, py - r * 0.28, r * 0.68, r * 0.3);
        ctx.fillStyle = '#ffc53d';
        ctx.beginPath();
        ctx.moveTo(px - r * 0.34, py - r * 0.68);
        ctx.lineTo(px, py - r * 1.25);
        ctx.lineTo(px + r * 0.34, py - r * 0.68);
        ctx.closePath(); ctx.fill();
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
          super: G.wall < r.boostUntil && r.speed > MAX_SPEED * 1.12,
          drift: Math.abs(seg.curve) > 3 && r.speed > MAX_SPEED * 0.8 && G.wall >= r.spinUntil,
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
  const baseY = H - 26 + bounce;
  const w = 414;
  drawKart(ctx, cx, baseY, w, G.racers[0], {
    boost: playerBoosting(),
    super: playerBoosting() && G.speed > MAX_SPEED * 1.22,
    drift: G.drifting,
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
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const y = ((i * 83 + G.wall * 1150) % (H + 120)) - 60;
    const x = side < 0 ? 14 + (i * 37) % 150 : W - 14 - (i * 37) % 150;
    const len = 70 + (i % 4) * 34;
    ctx.strokeStyle = `rgba(255,246,233,${0.28 + (i % 3) * 0.14})`;
    ctx.lineWidth = 2.5 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + side * len * 0.55, y + len);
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

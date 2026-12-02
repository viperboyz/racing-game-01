// Balap Becak Turbo — canvas drawing: kampung circuit, becaks, HUD,
// title / countdown / finish screens. Everything is drawn on one canvas,
// so the HUD shows in screenshots too.
import { CAR, COLORS, RACE, ROAD, VIEW } from './config.js';
import { positions } from './world.js';

const WORLD = { width: 2400, height: 1560 };
const ORDINAL = ['1st', '2nd', '3rd', '4th'];

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  return { ctx, canvas };
}

function drawTrack(ctx, world, cam) {
  const { track } = world;
  const s = track.samples;
  // Grass.
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(cam.x - 40, cam.y - 40, VIEW.width + 80, VIEW.height + 80);
  ctx.fillStyle = COLORS.grassDark;
  for (let i = 0; i < track.houses.length; i += 1) {
    // Mown patches under houses (cheap texture).
    const h = track.houses[i];
    ctx.fillRect(h.x - 60, h.y - 50, 130, 110);
  }
  // Road: wide asphalt stroke along the centreline.
  ctx.beginPath();
  ctx.moveTo(s[0][0], s[0][1]);
  for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i][0], s[i][1]);
  ctx.closePath();
  ctx.strokeStyle = COLORS.road;
  ctx.lineWidth = ROAD.halfWidth * 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Edge lines.
  ctx.strokeStyle = COLORS.roadEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Dashed centre line.
  ctx.beginPath();
  ctx.moveTo(s[0][0], s[0][1]);
  for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i][0], s[i][1]);
  ctx.closePath();
  ctx.setLineDash([26, 30]);
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);
  // Start / finish: checkered band across the road at sample 0.
  const a = s[0], b = s[1];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
  const cell = 13;
  for (let row = -2; row < 2; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const off = -ROAD.halfWidth + col * cell;
      const along = row * cell;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#f5f2e8';
      ctx.fillRect(a[0] + Math.cos(ang) * along + nx * off, a[1] + Math.sin(ang) * along + ny * off, cell, cell);
    }
  }
  // Houses and trees.
  for (const h of track.houses) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.rot);
    ctx.fillStyle = h.roof;
    ctx.beginPath();
    ctx.moveTo(-h.w / 2 - 6, -h.h / 2 + 8);
    ctx.lineTo(0, -h.h / 2 - 16);
    ctx.lineTo(h.w / 2 + 6, -h.h / 2 + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = h.color;
    ctx.fillRect(-h.w / 2, -h.h / 2 + 8, h.w, h.h);
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(-7, 2, 14, h.h - 2);
    ctx.restore();
  }
  for (const t of track.trees) {
    ctx.fillStyle = COLORS.treeDark;
    ctx.beginPath(); ctx.arc(t.x + 3, t.y + 4, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.tree;
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2fae4e';
    ctx.beginPath(); ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.45, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPickups(ctx, world) {
  for (const p of world.pickups) {
    if (!p.active) continue;
    if (p.kind === 'jamu') {
      ctx.fillStyle = COLORS.jamu;
      ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLORS.jamuBottle;
      ctx.fillRect(p.x - 4, p.y - 9, 8, 18);
      ctx.fillStyle = '#1d5c2e';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('J', p.x, p.y + 1);
    } else {
      ctx.fillStyle = 'rgba(20, 16, 12, 0.85)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 9, 6, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

function drawChickens(ctx, world) {
  for (const c of world.chickens) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath(); ctx.arc(10, -2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d43d2a';
    ctx.beginPath(); ctx.arc(11, -6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9f1a';
    ctx.beginPath(); ctx.moveTo(15, -2); ctx.lineTo(20, 0); ctx.lineTo(15, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawBecak(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  if (r.shake > 0) ctx.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
  ctx.rotate(r.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(2, 4, 26, 16, 0, 0, Math.PI * 2); ctx.fill();
  // Rear wheels.
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(-20, -16, 8, 6);
  ctx.fillRect(-20, 10, 8, 6);
  // Passenger cabin (the becak's box seat + canopy).
  ctx.fillStyle = r.color;
  ctx.beginPath();
  ctx.roundRect(-22, -13, 30, 26, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.roundRect(-18, -9, 18, 18, 5); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(-9, 0, 4, 0, Math.PI * 2); ctx.fill();
  // Driver + front wheel.
  ctx.fillStyle = '#f2c48d';
  ctx.beginPath(); ctx.arc(14, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = r.color;
  ctx.fillRect(8, -8, 10, 16);
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(24, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#888';
  ctx.beginPath(); ctx.arc(24, 0, 2, 0, Math.PI * 2); ctx.fill();
  if (r.turbo > 0) {
    ctx.fillStyle = 'rgba(255, 225, 77, 0.9)';
    ctx.beginPath(); ctx.moveTo(-24, -8); ctx.lineTo(-38, 0); ctx.lineTo(-24, 8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (r.isPlayer) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KAMU', r.x, r.y - 34);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
}

function drawHud(ctx, world, screen) {
  const player = world.racers[0];
  const pos = positions(world).findIndex((r) => r.isPlayer) + 1;
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  // Top-left: lap, position, time.
  panel(ctx, 16, 14, 250, 108);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`PUTARAN ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 50);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = pos === 1 ? '#ffe14d' : '#fff';
  ctx.fillText(`${ORDINAL[pos - 1]}  •  ${formatTime(world.time)}`, 30, 84);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#cfe8d2';
  ctx.fillText('Balap Becak Turbo — Sirkuit Kampung', 30, 108);
  // Top-right: speed.
  panel(ctx, VIEW.width - 216, 14, 200, 108);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.turbo > 0 ? '#ffe14d' : '#fff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(`${kmh}`, VIEW.width - 46, 74);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#cfe8d2';
  ctx.fillText('km/jam', VIEW.width - 46, 100);
  if (player.turbo > 0) {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('TURBO JAMU!', VIEW.width - 46, 128);
  }
  // Bottom-left: minimap.
  const mw = 220, mh = 142, mx = 16, my = VIEW.height - mh - 16;
  panel(ctx, mx, my, mw, mh);
  const sx = mw / WORLD.width, sy = mh / WORLD.height;
  ctx.strokeStyle = '#e8e4d8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  const s = world.track.samples;
  for (let i = 0; i < s.length; i += 8) {
    const px = mx + 8 + s[i][0] * sx, py = my + 8 + s[i][1] * sy;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  for (const r of world.racers) {
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(mx + 8 + r.x * sx, my + 8 + r.y * sy, r.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (r.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  // Bottom-right: controls hint.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '15px sans-serif';
  ctx.fillText('↑ gas   ↓ rem   ← → belok   M suara', VIEW.width - 18, VIEW.height - 22);
  if (screen === 'countdown') return;
}

export function formatTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10, 30, 16, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('BALAP BECAK', VIEW.width / 2, 240);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('TURBO', VIEW.width / 2, 330);
  ctx.fillStyle = '#cfe8d2';
  ctx.font = '26px sans-serif';
  ctx.fillText('Balapan becak mengelilingi Sirkuit Kampung — 3 putaran, 4 becak, 1 juara.', VIEW.width / 2, 392);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Tekan ENTER atau klik untuk mulai', VIEW.width / 2, 470);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#d9f2dd';
  ctx.fillText('↑ / W gas    ↓ / S rem    ← → / A D belok    •    Ambil botol JAMU untuk turbo', VIEW.width / 2, 516);
  ctx.fillText('Hati-hati lubang dan ayam menyebrang!    M: suara hidup/mati', VIEW.width / 2, 548);
}

function drawCountdown(ctx, n) {
  ctx.textAlign = 'center';
  ctx.fillStyle = n === 'GO!' ? '#7ed321' : '#ffe14d';
  ctx.font = 'bold 150px sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 10;
  ctx.strokeText(n, VIEW.width / 2, VIEW.height / 2 + 40);
  ctx.fillText(n, VIEW.width / 2, VIEW.height / 2 + 40);
}

function drawFinish(ctx, world) {
  const order = positions(world);
  const player = world.racers[0];
  const rank = order.findIndex((r) => r.isPlayer) + 1;
  ctx.fillStyle = 'rgba(10, 30, 16, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = rank === 1 ? '#ffe14d' : '#fff';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText(rank === 1 ? 'JUARA! 🏆' : 'FINISH!', VIEW.width / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = '26px sans-serif';
  ctx.fillText(`Kamu finis ${ORDINAL[rank - 1]} dengan waktu ${formatTime(player.finishTime || world.time)}`, VIEW.width / 2, 248);
  panel(ctx, VIEW.width / 2 - 260, 290, 520, 40 + order.length * 44);
  ctx.textAlign = 'left';
  order.forEach((r, i) => {
    const y = 290 + 44 + i * 44;
    ctx.fillStyle = r.isPlayer ? '#ffe14d' : '#fff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`${ORDINAL[i]}`, VIEW.width / 2 - 236, y);
    ctx.fillText(r.name, VIEW.width / 2 - 170, y);
    ctx.textAlign = 'right';
    ctx.fillText(r.finished ? formatTime(r.finishTime) : '—', VIEW.width / 2 + 236, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d9f2dd';
  ctx.font = '22px sans-serif';
  ctx.fillText('Tekan ENTER untuk balapan lagi', VIEW.width / 2, 290 + 40 + order.length * 44 + 52);
}

export function drawGame(renderer, world, screen, countdownText) {
  const { ctx } = renderer;
  const player = world.racers[0];
  // Camera follows the player, clamped to the world.
  const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2));
  const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2));
  ctx.save();
  ctx.translate(-camX, -camY);
  drawTrack(ctx, world, { x: camX, y: camY });
  drawPickups(ctx, world);
  drawChickens(ctx, world);
  for (const r of world.racers) drawBecak(ctx, r);
  ctx.restore();
  drawHud(ctx, world, screen);
  if (screen === 'title') drawTitle(ctx, world);
  if (screen === 'countdown') drawCountdown(ctx, countdownText);
  if (screen === 'finish') drawFinish(ctx, world);
}

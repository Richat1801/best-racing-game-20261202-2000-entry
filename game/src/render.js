// Rendering: world (sunset circuit) + HUD + screens. All drawing is plain
// Canvas 2D, no images — every visual is painted by this file.

import { VIEW_W, VIEW_H, TRACK_HALF_WIDTH, LAPS, PALETTE, RACERS } from './config.js';
import { clamp, fmtSpeed, fmtTime, lerp } from './random.js';

// Pre-placed scenery, seeded once so every run paints the same circuit.
import { mulberry32 } from './random.js';
const rng = mulberry32(20261202);
const TREES = [];
const STANDS = [];
for (let i = 0; i < 90; i++) {
  TREES.push({ x: 60 + rng() * 2500, y: 700 + rng() * 1150, r: 10 + rng() * 14 });
}
for (let i = 0; i < 4; i++) {
  STANDS.push({ x: 500 + i * 480 + rng() * 120, y: 640 + rng() * 60, w: 150 + rng() * 60 });
}
const LAKE = { x: 2080, y: 1180, rx: 220, ry: 130 };

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 20, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -17, -9, 34, 18, 5);
  ctx.fill();
  ctx.fillStyle = car.dark;
  roundRect(ctx, -17, -9, 10, 18, 5);
  ctx.fill();
  // Cockpit + nose stripe.
  ctx.fillStyle = '#1c2433';
  roundRect(ctx, -4, -6, 12, 12, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(8, -2, 8, 4);
  // Wheels.
  ctx.fillStyle = '#111318';
  ctx.fillRect(-13, -11, 8, 4);
  ctx.fillRect(-13, 7, 8, 4);
  ctx.fillRect(7, -11, 8, 4);
  ctx.fillRect(7, 7, 8, 4);
  // Number.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.num), -10, 0);
  ctx.restore();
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

function strokePath(ctx, pts, closed) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (closed) ctx.closePath();
  ctx.stroke();
}

function drawWorld(ctx, game) {
  const { track } = game;
  // Grass base with mow stripes (oversized so the camera never sees past it).
  ctx.fillStyle = PALETTE.grassA;
  ctx.fillRect(-1200, -1200, 5200, 4400);
  ctx.fillStyle = PALETTE.grassB;
  for (let i = 0; i < 16; i++) {
    ctx.fillRect(-1200, -1200 + i * 220, 5200, 110);
  }
  // Lake beside the sweeper.
  ctx.fillStyle = PALETTE.lake;
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(LAKE.x - 40, LAKE.y - 30, 90, 22, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Sand run-off at the hairpin.
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.ellipse(2350, 1250, 150, 110, 0.4, 0, Math.PI * 2);
  ctx.fill();
  // Grandstands along the main straight.
  for (const s of STANDS) {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(s.x, s.y, s.w, 34);
    ctx.fillStyle = PALETTE.standRoof;
    ctx.fillRect(s.x - 6, s.y - 10, s.w + 12, 12);
    ctx.fillStyle = '#f5f0e6';
    for (let k = 0; k < Math.floor(s.w / 14); k++) {
      ctx.fillRect(s.x + 6 + k * 14, s.y + 8, 7, 10);
    }
  }
  // Trees (kept off the asphalt by construction of their positions).
  for (const t of TREES) {
    ctx.fillStyle = PALETTE.tree;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeTop;
    ctx.beginPath();
    ctx.arc(t.x - 3, t.y - 3, t.r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Track: asphalt ribbon, kerb dashes, centre line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 10;
  strokePath(ctx, track.samples, true);
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  strokePath(ctx, track.samples, true);
  // Kerb: red/white dashes on both edges.
  const n = track.count;
  for (let i = 0; i < n; i += 2) {
    const s = track.samples[i];
    const nor = track.normals[i];
    const edge = (i / 2) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s[0] + nor[0] * (TRACK_HALF_WIDTH - 2), s[1] + nor[1] * (TRACK_HALF_WIDTH - 2));
    const j = (i + 2) % n;
    const s2 = track.samples[j];
    const nor2 = track.normals[j];
    ctx.lineTo(s2[0] + nor2[0] * (TRACK_HALF_WIDTH - 2), s2[1] + nor2[1] * (TRACK_HALF_WIDTH - 2));
    ctx.stroke();
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(245,240,230,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  strokePath(ctx, track.samples, true);
  ctx.setLineDash([]);
  // Start / finish checker line.
  const s0 = track.samples[0];
  const nor0 = track.normals[0];
  const tan0 = track.tangents[0];
  ctx.save();
  ctx.translate(s0[0], s0[1]);
  ctx.rotate(Math.atan2(tan0[1], tan0[0]));
  for (let r = -2; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(c * 6 - 24, r * 12, 6, 12);
    }
  }
  ctx.restore();
  // Skid marks.
  ctx.strokeStyle = 'rgba(20,20,24,0.4)';
  ctx.lineWidth = 4;
  for (const m of game.skids) {
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  // Cars (back to front by progress so the leader draws last).
  const sorted = [...game.racers].sort((a, b) => a.progress - b.progress);
  for (const car of sorted) drawCar(ctx, car);
  // Particles.
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, game) {
  const { track } = game;
  const x0 = 24;
  const y0 = VIEW_H - 150;
  const w = 190;
  const h = 126;
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.72)';
  roundRect(ctx, x0 - 8, y0 - 8, w + 16, h + 16, 10);
  ctx.fill();
  // Fit the world bounds into the box.
  const sx = w / 2600;
  const sy = h / 1300;
  const ox = x0 - 60 * sx;
  const oy = y0 - 620 * sy;
  ctx.strokeStyle = 'rgba(245,240,230,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.samples.forEach(([x, y], i) => {
    const px = ox + x * sx;
    const py = oy + y * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of game.racers) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * sx, oy + car.y * sy, car === game.player ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function drawHUD(ctx, game) {
  const p = game.player;
  const { order, pos } = game.positions;
  const myPos = pos.get(p);
  // Top bar: lap, time, best, position.
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.78)';
  roundRect(ctx, 16, 14, 560, 54, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('LAP', 34, 30);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${Math.min(p.lap, LAPS)}/${LAPS}`, 34, 52);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('TIME', 150, 30);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(fmtTime(game.raceMs), 150, 52);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('BEST LAP', 300, 30);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(fmtTime(p.bestLapMs), 300, 52);
  // Position badge.
  ctx.fillStyle = myPos === 1 ? '#ffd23f' : '#fff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`P${myPos}`, 560, 44);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('/ 4', 560, 62);
  ctx.restore();
  // Live standings (right).
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.72)';
  roundRect(ctx, VIEW_W - 236, 14, 220, 118, 12);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  order.forEach((car, i) => {
    const y = 36 + i * 26;
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(VIEW_W - 214, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${car.name}`, VIEW_W - 200, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = car.finished ? '#8dff9e' : '#c8ccd4';
    ctx.fillText(car.finished ? fmtTime(car.finishMs - game.raceStartMs) : `LAP ${Math.min(car.lap, LAPS)}`, VIEW_W - 30, y);
    ctx.textAlign = 'left';
  });
  ctx.restore();
  // Speed readout (bottom right).
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.78)';
  roundRect(ctx, VIEW_W - 236, VIEW_H - 96, 220, 80, 12);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SPEED', VIEW_W - 218, VIEW_H - 76);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(String(fmtSpeed(p.speed)), VIEW_W - 218, VIEW_H - 44);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd4';
  ctx.fillText('km/h', VIEW_W - 130, VIEW_H - 44);
  // Speed bar.
  const frac = clamp(Math.abs(p.speed) / 640, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, VIEW_W - 218, VIEW_H - 28, 184, 8, 4);
  ctx.fill();
  ctx.fillStyle = frac > 0.85 ? '#ff5a3c' : '#ffb347';
  roundRect(ctx, VIEW_W - 218, VIEW_H - 28, 184 * frac, 8, 4);
  ctx.fill();
  ctx.restore();
  drawMinimap(ctx, game);
  // Warnings.
  if (p.wrongWay && game.phase === 'race') {
    ctx.save();
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WRONG WAY!', VIEW_W / 2, 120);
    ctx.restore();
  } else if (p.offTrack && game.phase === 'race') {
    ctx.save();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOW DOWN', VIEW_W / 2, 120);
    ctx.restore();
  }
}

function drawTitle(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('MAKE.FUN  ·  SUNSET GRAND PRIX', VIEW_W / 2, 168);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('KENCANA', VIEW_W / 2, 258);
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillStyle = '#ff7a1a';
  ctx.fillText('CIRCUIT', VIEW_W / 2, 340);
  ctx.fillStyle = '#e8e4da';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('3 laps · 4 cars · one sunset straight — beat Sari, Bayu and Ratna to the flag.', VIEW_W / 2, 392);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    SPACE handbrake', VIEW_W / 2, 448);
  ctx.fillText('P pause    R restart    M mute', VIEW_W / 2, 480);
  const pulse = 0.75 + 0.25 * Math.sin(game.nowMs / 300);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO RACE', VIEW_W / 2, 552);
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawCountdown(ctx, game) {
  const left = Math.ceil((game.countdownEndMs - game.nowMs) / 1000);
  const label = left > 0 ? String(left) : 'GO!';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = left > 0 ? '#ffd23f' : '#8dff9e';
  ctx.font = 'bold 120px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText(label, VIEW_W / 2, VIEW_H / 2 + 40);
  ctx.restore();
}

function drawPause(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,20,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e8e4da';
  ctx.fillText('P to resume · R to restart', VIEW_W / 2, VIEW_H / 2 + 34);
  ctx.restore();
}

function drawFinish(ctx, game) {
  const { order } = game.positions;
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,20,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  const myPos = game.positions.pos.get(game.player);
  ctx.fillStyle = myPos === 1 ? '#ffd23f' : '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(myPos === 1 ? 'YOU WIN!' : `P${myPos} — FINISH`, VIEW_W / 2, 130);
  ctx.fillStyle = '#e8e4da';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Kencana Circuit · 3 laps · Sunset Grand Prix', VIEW_W / 2, 168);
  // Results table.
  const x0 = VIEW_W / 2 - 260;
  ctx.textAlign = 'left';
  order.forEach((car, i) => {
    const y = 230 + i * 62;
    ctx.fillStyle = i === 0 ? 'rgba(255,210,63,0.16)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x0, y - 26, 520, 52, 10);
    ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(x0 + 30, y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${car.name}  #${car.num}`, x0 + 54, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = car.finished ? '#8dff9e' : '#c8ccd4';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(car.finished ? fmtTime(car.finishMs - game.raceStartMs) : 'DNF', x0 + 496, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`Your best lap ${fmtTime(game.player.bestLapMs)}`, VIEW_W / 2, 510);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  const pulse = 0.75 + 0.25 * Math.sin(game.nowMs / 300);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS R TO RACE AGAIN', VIEW_W / 2, 556);
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function render(ctx, game) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Sunset sky beyond the world bounds.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#2b1e4e');
  sky.addColorStop(0.45, '#b3562e');
  sky.addColorStop(0.75, '#e88a3c');
  sky.addColorStop(1, '#f7c873');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Camera: follow the player, zoom out slightly with speed.
  const p = game.player;
  const zoom = lerp(0.95, 0.82, clamp(Math.abs(p.speed) / 640, 0, 1));
  const lookX = p.x + p.vx * 0.22;
  const lookY = p.y + p.vy * 0.22;
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(zoom, zoom);
  // Screen shake when off-track at speed or spinning.
  if ((p.offTrack && Math.abs(p.speed) > 200) || p.spin > 0) {
    ctx.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
  }
  ctx.translate(-lookX, -lookY);
  drawWorld(ctx, game);
  ctx.restore();
  if (game.phase === 'title') {
    drawTitle(ctx, game);
  } else {
    drawHUD(ctx, game);
    if (game.phase === 'countdown') drawCountdown(ctx, game);
    if (game.phase === 'finish') drawFinish(ctx, game);
    if (game.phase === 'pause') drawPause(ctx);
  }
}

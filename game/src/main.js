// Sunset Grand Prix — game state machine and main loop.
// Phases: title -> countdown -> race -> finish, plus pause.

import { VIEW_W, VIEW_H, COUNTDOWN_MS, LAPS, RACERS } from './config.js';
import { buildTrack } from './track.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeCar, stepPlayer, stepAI, resolveCollisions, positions } from './car.js';
import { render } from './render.js';
import { clamp } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const track = buildTrack();
const input = createInput();
const audio = createAudio();
input.attach();

const game = {
  track,
  phase: 'title',
  racers: [],
  player: null,
  positions: { order: [], pos: new Map() },
  particles: [],
  skids: [],
  raceMs: 0,
  raceStartMs: 0,
  countdownEndMs: 0,
  nowMs: 0,
  lastCount: 4,
  pausedFrom: null,
};

function resetRace() {
  game.racers = RACERS.map((def, i) => makeCar(def, track, i));
  game.player = game.racers[0];
  game.positions = positions(game.racers);
  game.particles = [];
  game.skids = [];
  game.raceMs = 0;
  game.lastCount = 4;
  for (const car of game.racers) {
    car.lapStartMs = 0;
  }
}

function startCountdown() {
  resetRace();
  game.phase = 'countdown';
  game.countdownEndMs = game.nowMs + COUNTDOWN_MS;
  audio.resume();
}

function startRace() {
  game.phase = 'race';
  game.raceStartMs = game.nowMs;
  for (const car of game.racers) car.lapStartMs = game.nowMs;
  audio.countdown(true);
}

function finishRace() {
  game.phase = 'finish';
  audio.jingle();
  audio.setEngine(0, false);
  audio.setSkid(0);
}

function spawnParticles(car, dt) {
  if (car.skidding || (car.offTrack && Math.abs(car.speed) > 200)) {
    const back = car.angle + Math.PI;
    game.particles.push({
      x: car.x + Math.cos(back) * 16 + (Math.random() - 0.5) * 10,
      y: car.y + Math.sin(back) * 16 + (Math.random() - 0.5) * 10,
      r: 2 + Math.random() * 3,
      life: 0.5,
      max: 0.5,
      color: car.offTrack ? '#c9a86a' : 'rgba(220,220,228,0.8)',
    });
    if (car.skidding) {
      const nx = Math.cos(car.angle + Math.PI / 2);
      const ny = Math.sin(car.angle + Math.PI / 2);
      game.skids.push({
        x1: car.x + nx * 8, y1: car.y + ny * 8,
        x2: car.x + nx * 8 - car.vx * dt, y2: car.y + ny * 8 - car.vy * dt,
      });
      if (game.skids.length > 220) game.skids.splice(0, game.skids.length - 220);
    }
  }
}

function step(dt) {
  const now = game.nowMs;
  if (game.phase === 'title') {
    if (input.state.confirm || input.state.pressed.has('Enter') || input.state.pressed.has('Space')) {
      startCountdown();
    }
    return;
  }
  if (game.phase === 'countdown') {
    const left = Math.ceil((game.countdownEndMs - now) / 1000);
    if (left !== game.lastCount) {
      game.lastCount = left;
      if (left > 0) audio.countdown(false);
    }
    if (now >= game.countdownEndMs) startRace();
    return;
  }
  if (game.phase === 'pause') {
    if (input.state.pause || input.state.confirm) {
      game.phase = game.pausedFrom || 'race';
      game.pausedFrom = null;
    }
    if (input.state.restart) startCountdown();
    return;
  }
  if (game.phase === 'finish') {
    if (input.state.restart || input.state.pressed.has('KeyR')) startCountdown();
    if (input.state.confirm) startCountdown();
    // Let the cars roll to a stop behind the results.
    for (const car of game.racers) {
      if (!car.finished) stepAI(car, track, game.racers, dt, now, game.player.progress);
    }
    return;
  }
  // Race.
  if (input.state.pause) {
    game.pausedFrom = 'race';
    game.phase = 'pause';
    audio.setEngine(0, false);
    return;
  }
  if (input.state.restart) {
    startCountdown();
    return;
  }
  if (input.state.mute) audio.toggleMute();
  game.raceMs = now - game.raceStartMs;
  const p = game.player;
  const ev = stepPlayer(p, track, input.state, dt, now);
  if (ev === 'checkpoint') audio.checkpoint();
  if (ev === 'lap') audio.checkpoint();
  for (const car of game.racers) {
    if (car.ai && !car.finished) stepAI(car, track, game.racers, dt, now, p.progress);
  }
  resolveCollisions(game.racers);
  game.positions = positions(game.racers);
  for (const car of game.racers) spawnParticles(car, dt);
  game.particles = game.particles.filter((pt) => (pt.life -= dt) > 0);
  audio.setEngine(clamp(Math.abs(p.speed) / 640, 0, 1), true);
  audio.setSkid(p.skidding ? 0.8 : p.offTrack && Math.abs(p.speed) > 200 ? 0.4 : 0);
  if (p.finished && game.racers.every((c) => c.finished || c.lap > LAPS)) {
    finishRace();
  } else if (p.finished && now - p.finishMs > 9000) {
    // Player finished but a straggler is still out: end on a timer.
    finishRace();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.nowMs = now;
  step(dt);
  render(ctx, game);
  input.endFrame();
  requestAnimationFrame(frame);
}

// Staging (?shot=...) runs before the loop so screenshots are deterministic.
resetRace();
// Test hooks (harmless in play): the live state and any page errors.
window.__game = game;
window.__errs = [];
window.addEventListener('error', (e) => window.__errs.push(String(e.message)));
const params = new URLSearchParams(window.location.search);
if (params.has('shot')) {
  stageShot(game, params.get('shot'), params.get('seed') || '1');
  game.nowMs = performance.now();
  render(ctx, game);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
  window.__shotReady = true;
}

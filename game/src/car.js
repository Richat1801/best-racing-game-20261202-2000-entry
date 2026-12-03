// Cars: arcade physics for the player, a follow-the-line driver for the AI,
// and race progress (sample index, lap, checkpoints) shared by both.

import { CAR, LAPS, TRACK_HALF_WIDTH } from './config.js';
import { clamp, wrapAngle } from './random.js';
import { lateralOffset, nearestSample } from './track.js';

export function makeCar(def, track, gridSlot) {
  const start = track.samples[0];
  const tan = track.tangents[0];
  const angle = Math.atan2(tan[1], tan[0]);
  // Stagger the grid: two columns, rows behind the start line.
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  const back = 26 + row * 44;
  const side = col === 0 ? -22 : 22;
  const nx = track.normals[0][0];
  const ny = track.normals[0][1];
  return {
    ...def,
    x: start[0] - tan[0] * back + nx * side,
    y: start[1] - tan[1] * back + ny * side,
    angle,
    speed: 0,
    vx: 0,
    vy: 0,
    sample: 0,
    lap: 1,
    progress: 0, // samples completed, laps included
    checkpoints: 0, // 0..3 gates passed this lap
    finished: false,
    finishMs: null,
    lapStartMs: 0,
    lapTimes: [],
    bestLapMs: null,
    offTrack: false,
    skidding: false,
    wrongWay: false,
    lastProgress: 0,
    spin: 0, // seconds of spin-out remaining after a hard hit
    aiTarget: 0,
    aiLat: side * 0.5,
  };
}

function updateProgress(car, track, nowMs) {
  car.sample = nearestSample(track, car.x, car.y, car.sample);
  const n = track.count;
  // Unwrapped progress: handle the wrap from the last sample to sample 0.
  const prev = car._raw ?? car.sample;
  let d = car.sample - prev;
  if (d > n / 2) d -= n;
  if (d < -n / 2) d += n;
  car._raw = car.sample;
  car.progress += d;
  car.lastProgress = car.progress;
  // Checkpoints at 1/4, 2/4, 3/4 of the lap, then the start line.
  const lapBase = (car.lap - 1) * n;
  const inLap = car.progress - lapBase;
  const gates = [n * 0.25, n * 0.5, n * 0.75, n];
  const next = car.checkpoints;
  if (next < 4 && inLap >= gates[next] - 2) {
    car.checkpoints++;
    if (car.checkpoints === 4) {
      const lapMs = nowMs - car.lapStartMs;
      if (car.lap > 0 && lapMs > 5000) {
        car.lapTimes.push(lapMs);
        if (car.bestLapMs == null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
      }
      car.lap++;
      car.checkpoints = 0;
      car.lapStartMs = nowMs;
      if (car.lap > LAPS && !car.finished) {
        car.finished = true;
        car.finishMs = nowMs;
      }
      return 'lap';
    }
    return 'checkpoint';
  }
  return null;
}

function stepPhysics(car, track, steer, throttle, brake, dt) {
  const off = Math.abs(lateralOffset(track, car.sample, car.x, car.y)) > TRACK_HALF_WIDTH;
  car.offTrack = off;
  const max = off ? CAR.offTrackMax : CAR.maxSpeed;
  const acc = off ? CAR.offTrackAccel : CAR.accel;
  if (car.spin > 0) {
    car.spin -= dt;
    car.angle += 9 * dt;
    car.speed *= 1 - 2.2 * dt;
  } else {
    if (throttle) car.speed += acc * dt;
    if (brake) {
      car.speed -= (car.speed > 5 ? CAR.brake : CAR.reverseAccel) * dt;
      if (car.speed < -CAR.maxReverse) car.speed = -CAR.maxReverse;
    }
    if (!throttle && !brake) car.speed -= car.speed * 0.25 * dt;
    car.speed -= car.speed * CAR.drag * dt * 0.25;
    if (car.speed > max) car.speed = Math.max(max, car.speed - 500 * dt);
    const steerAuthority = clamp(Math.abs(car.speed) / 220, 0, 1);
    const dir = car.speed >= 0 ? 1 : -1;
    car.angle += steer * CAR.steerRate * steerAuthority * dir * dt;
  }
  // Velocity follows the heading with a drift lag (arcade feel).
  const grip = off ? CAR.offGrip : CAR.grip;
  const hx = Math.cos(car.angle);
  const hy = Math.sin(car.angle);
  const targetVx = hx * car.speed;
  const targetVy = hy * car.speed;
  const k = 1 - Math.exp(-grip * dt);
  car.vx += (targetVx - car.vx) * k;
  car.vy += (targetVy - car.vy) * k;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  // Skid when the velocity points away from the heading at speed.
  const forward = (car.vx * hx + car.vy * hy) / (Math.hypot(car.vx, car.vy) || 1);
  car.skidding = Math.abs(car.speed) > 260 && forward < 0.94;
  return off;
}

export function stepPlayer(car, track, input, dt, nowMs) {
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  stepPhysics(car, track, steer, input.up, input.down || input.brake, dt);
  const ev = updateProgress(car, track, nowMs);
  car.wrongWay = car.progress < car._bestProgress - 30;
  if (car.progress > (car._bestProgress ?? -Infinity)) car._bestProgress = car.progress;
  return ev;
}

// AI: steer toward a point ahead on the centreline, brake for corners,
// keep a personal racing line offset, and rubber-band gently.
export function stepAI(car, track, racers, dt, nowMs, playerProgress) {
  const n = track.count;
  const ahead = (car.sample + 26) % n;
  const tx = track.samples[ahead][0] + track.normals[ahead][0] * car.aiLat;
  const ty = track.samples[ahead][1] + track.normals[ahead][1] * car.aiLat;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const diff = wrapAngle(want - car.angle);
  const steer = clamp(diff * 2.2, -1, 1);
  // Corner speed: the sharper the bend ahead, the slower the target.
  const look = (car.sample + 40) % n;
  const curve = track.curve[look];
  let target = CAR.maxSpeed * car.skill * (1 - clamp(curve * 1.15, 0, 0.52));
  // Rubber-band: reel a distant leader back, help a straggler.
  const gap = playerProgress - car.progress;
  if (gap > 160) target *= 1.06;
  if (gap < -220) target *= 0.94;
  // Ease off when close behind another car.
  for (const other of racers) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d < 46) {
      const aheadDot = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
      if (aheadDot > 0) target *= 0.82;
    }
  }
  const throttle = car.speed < target;
  const brake = car.speed > target * 1.08;
  stepPhysics(car, track, steer, throttle, brake, dt);
  return updateProgress(car, track, nowMs);
}

// Soft car-car push so cars cannot pass through each other.
export function resolveCollisions(racers) {
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 36;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          const imp = -rel * 0.4;
          a.vx -= ux * imp;
          a.vy -= uy * imp;
          b.vx += ux * imp;
          b.vy += uy * imp;
        }
        // A hard side hit spins the slower car briefly.
        if (Math.abs(rel) > 260) {
          const slower = Math.abs(a.speed) < Math.abs(b.speed) ? a : b;
          if (slower.spin <= 0) slower.spin = 0.55;
        }
      }
    }
  }
}

// Race position (1..4) by total progress; finished cars keep their order.
export function positions(racers) {
  const order = [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  const pos = new Map();
  order.forEach((c, i) => pos.set(c, i + 1));
  return { order, pos };
}

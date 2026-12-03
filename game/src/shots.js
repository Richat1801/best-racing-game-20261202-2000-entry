// Screenshot staging: deterministic scenes for ?shot=title|race|battle|finish.
// Each scene places the cars, sets the clock and HUD state, then lets the
// main loop's render draw exactly one frame. No gameplay input is needed.

import { LAPS } from './config.js';
import { mulberry32 } from './random.js';
import { positions } from './car.js';

function placeAtProgress(game, car, lap, frac, lat) {
  const n = game.track.count;
  const idx = Math.floor(((lap - 1) * n + frac * n) % n);
  const s = game.track.samples[idx];
  const nor = game.track.normals[idx];
  const tan = game.track.tangents[idx];
  car.x = s[0] + nor[0] * lat;
  car.y = s[1] + nor[1] * lat;
  car.angle = Math.atan2(tan[1], tan[0]);
  car.speed = 420;
  car.vx = Math.cos(car.angle) * 420;
  car.vy = Math.sin(car.angle) * 420;
  car.sample = idx;
  car.progress = (lap - 1) * n + idx;
  car._raw = idx;
  car._bestProgress = car.progress;
  car.lap = lap;
  car.checkpoints = frac > 0.75 ? 3 : frac > 0.5 ? 2 : frac > 0.25 ? 1 : 0;
}

export function stageShot(game, shot, seedStr) {
  const seed = Number(seedStr) || 1;
  const rng = mulberry32(seed * 7919 + 13);
  const [p, sari, bayu, ratna] = game.racers;
  if (shot === 'title') {
    game.phase = 'title';
    // Park the cars on the start straight behind the title card.
    game.racers.forEach((car, i) => placeAtProgress(game, car, 1, 0.02 + i * 0.004, -20 + i * 14));
    game.racers.forEach((car) => { car.speed = 0; car.vx = 0; car.vy = 0; });
    game.positions = positions(game.racers);
    return;
  }
  if (shot === 'race') {
    game.phase = 'race';
    game.raceStartMs = 0;
    game.raceMs = 87432;
    game.nowMs = 87432;
    // Lap 2, player chasing the leader through the S-curves.
    placeAtProgress(game, sari, 2, 0.62, -14);
    placeAtProgress(game, p, 2, 0.60, 18);
    placeAtProgress(game, bayu, 2, 0.585, -26);
    placeAtProgress(game, ratna, 2, 0.55, 10);
    p.speed = 560;
    p.vx = Math.cos(p.angle) * 560;
    p.vy = Math.sin(p.angle) * 560;
    p.bestLapMs = 61234;
    p.lapStartMs = 60000;
    p.lapTimes = [62410];
    game.positions = positions(game.racers);
    return;
  }
  if (shot === 'battle') {
    game.phase = 'race';
    game.raceStartMs = 0;
    game.raceMs = 142800;
    game.nowMs = 142800;
    // Final lap, side by side into the hairpin, dust flying.
    placeAtProgress(game, p, 3, 0.31, -16);
    placeAtProgress(game, bayu, 3, 0.315, 20);
    placeAtProgress(game, sari, 3, 0.29, -6);
    placeAtProgress(game, ratna, 3, 0.26, 24);
    for (const car of game.racers) {
      car.speed = 480 + rng() * 80;
      car.vx = Math.cos(car.angle) * car.speed;
      car.vy = Math.sin(car.angle) * car.speed;
      car.skidding = car === p;
    }
    p.bestLapMs = 59871;
    p.lapTimes = [62410, 59871];
    p.lapStartMs = 120000;
    // A few skid marks + dust behind the pair.
    for (let i = 0; i < 14; i++) {
      const bx = p.x - Math.cos(p.angle) * (20 + i * 9) + (rng() - 0.5) * 26;
      const by = p.y - Math.sin(p.angle) * (20 + i * 9) + (rng() - 0.5) * 26;
      game.particles.push({ x: bx, y: by, r: 3 + rng() * 4, life: 0.5, max: 0.5, color: '#c9a86a' });
    }
    game.positions = positions(game.racers);
    return;
  }
  if (shot === 'finish') {
    game.phase = 'finish';
    game.raceStartMs = 0;
    game.raceMs = 194562;
    game.nowMs = 194562;
    // Player wins by 1.8s; everyone finished.
    const order = [p, sari, bayu, ratna];
    const times = [194562, 196402, 201188, 208930];
    order.forEach((car, i) => {
      placeAtProgress(game, car, 4, 0.01 + i * 0.006, -18 + i * 12);
      car.finished = true;
      car.finishMs = times[i];
      car.lap = 4;
      car.speed = 120;
      car.vx = Math.cos(car.angle) * 120;
      car.vy = Math.sin(car.angle) * 120;
    });
    p.bestLapMs = 59871;
    p.lapTimes = [62410, 59871, 61200];
    game.positions = positions(game.racers);
    return;
  }
  // Unknown shot: fall back to the title.
  game.phase = 'title';
  game.positions = positions(game.racers);
}

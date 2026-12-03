// Track geometry: a closed Catmull-Rom spline through TRACK_POINTS, sampled
// evenly, with helpers to find the nearest sample and the lateral offset of
// any point. Lap progress is measured in samples so the race logic never
// needs world-space reasoning.

import { TRACK_POINTS, TRACK_SAMPLES, TRACK_HALF_WIDTH } from './config.js';
import { clamp } from './random.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const per = TRACK_SAMPLES / n;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const count = Math.round(per);
    for (let k = 0; k < count; k++) {
      samples.push(catmullRom(p0, p1, p2, p3, k / count));
    }
  }
  // Trim / pad to exactly TRACK_SAMPLES.
  while (samples.length > TRACK_SAMPLES) samples.pop();
  // Cumulative length + tangent + normal per sample.
  let length = 0;
  const cum = new Float64Array(samples.length + 1);
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum[i + 1] = length;
  }
  const tangents = samples.map((_, i) => {
    const a = samples[(i - 1 + samples.length) % samples.length];
    const b = samples[(i + 1) % samples.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    return [dx / m, dy / m];
  });
  const normals = tangents.map(([tx, ty]) => [-ty, tx]);
  // Curvature estimate per sample (angle change), used by the AI to brake.
  const curve = samples.map((_, i) => {
    const a = tangents[(i - 6 + samples.length) % samples.length];
    const b = tangents[(i + 6) % samples.length];
    const dot = clamp(a[0] * b[0] + a[1] * b[1], -1, 1);
    return Math.acos(dot);
  });
  return { samples, cum, length, tangents, normals, curve, count: samples.length };
}

// Nearest sample index to (x, y). The caller keeps the previous index and
// searches a small window around it, so this stays cheap per frame.
export function nearestSample(track, x, y, hint, window = 24) {
  const n = track.count;
  let best = hint;
  let bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((hint + k) % n) + n) % n;
    const s = track.samples[i];
    const dx = s[0] - x;
    const dy = s[1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // If the car is far from the hint (teleport / staging), fall back to a
  // full scan so the answer is still right.
  if (bestD > 120 * 120) {
    for (let i = 0; i < n; i++) {
      const s = track.samples[i];
      const dx = s[0] - x;
      const dy = s[1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return best;
}

// Signed lateral offset from the centreline at sample i (positive = left
// of the driving direction), and the distance to the centreline.
export function lateralOffset(track, i, x, y) {
  const s = track.samples[i];
  const n = track.normals[i];
  return (x - s[0]) * n[0] + (y - s[1]) * n[1];
}

export function isOffTrack(track, i, x, y) {
  return Math.abs(lateralOffset(track, i, x, y)) > TRACK_HALF_WIDTH;
}

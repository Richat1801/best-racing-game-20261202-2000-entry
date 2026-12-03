// Kencana Circuit — tuning and world constants for "Sunset Grand Prix".
// All original: a sunset hill-country circuit, 3 laps, 4 cars.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Track: closed loop of control points in world pixels. The loop runs
// clockwise: long sunset straight, hairpin, S-curves, lakeside sweeper.
export const TRACK_POINTS = [
  [300, 900], [700, 820], [1150, 860], [1600, 780], [2050, 820],
  [2350, 950], [2450, 1250], [2250, 1480], [1850, 1420], [1650, 1600],
  [1300, 1750], [950, 1620], [700, 1750], [350, 1680], [150, 1400],
  [180, 1100],
];

export const TRACK_SAMPLES = 720;
export const TRACK_HALF_WIDTH = 48;
export const LAPS = 3;

// Car physics (world px, seconds).
export const CAR = {
  accel: 430,
  brake: 760,
  reverseAccel: 220,
  maxSpeed: 640,
  maxReverse: 160,
  offTrackMax: 250,
  offTrackAccel: 190,
  steerRate: 2.7,
  grip: 8.5, // how fast velocity aligns with heading (drift feel)
  offGrip: 4.2,
  drag: 0.35, // 1/s speed loss at full speed
  length: 34,
  width: 18,
};

// Racers: player first, then three AI rivals.
export const RACERS = [
  { name: 'KENCANA', num: 7, color: '#ff7a1a', dark: '#b34d00', ai: false, skill: 1.0 },
  { name: 'SARI', num: 2, color: '#19c2b8', dark: '#0d7a74', ai: true, skill: 0.94 },
  { name: 'BAYU', num: 3, color: '#8b5cf6', dark: '#5b34b8', ai: true, skill: 0.9 },
  { name: 'RATNA', num: 4, color: '#a3e635', dark: '#65a30d', ai: true, skill: 0.86 },
];

export const COUNTDOWN_MS = 3000;

// Sunset palette.
export const PALETTE = {
  grassA: '#3f6b34',
  grassB: '#355c2c',
  sand: '#c9a86a',
  asphalt: '#3a3f4a',
  asphaltEdge: '#2c303a',
  kerbRed: '#e5484d',
  kerbWhite: '#f5f0e6',
  line: '#f5f0e6',
  lake: '#2f6f8f',
  tree: '#2c5230',
  treeTop: '#4a7d3a',
  stand: '#7c4a2d',
  standRoof: '#b3562e',
};

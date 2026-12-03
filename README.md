# best-racing-game-20261202-2000-entry

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Richat1801/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Richat1801/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Sunset Grand Prix — Kencana Circuit**: an original top-down 2D racing game that plays offline in a desktop browser. Three laps around a sunset hill-country circuit against three AI rivals (Sari, Bayu, Ratna), with a countdown start, lap/checkpoint timing, live standings, a speed readout, minimap, drift and skid marks, off-track slowdown, wrong-way warnings, spin-outs from hard hits, and a results table at the flag.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Arrows / WASD to drive, Space to brake, P to pause, R to restart, M to mute. Or play a staged scene directly: `http://localhost:8080/?shot=race`.

## How it works

- `game/src/track.js` — the circuit is a closed Catmull-Rom spline (720 samples) with curvature data the AI reads to brake for corners.
- `game/src/car.js` — arcade car physics (drift-lag velocity, off-track grip loss) plus a follow-the-line AI driver with rubber-banding, and lap/checkpoint progress measured in track samples.
- `game/src/render.js` — everything is painted in Canvas 2D: sunset sky, lake, grandstands, trees, kerbs, checker start line, cars, particles, HUD (lap, time, best lap, position, speed, minimap, standings).
- `game/src/audio.js` — synthesised WebAudio: engine hum pitched by speed, skid noise, countdown beeps, checkpoint chimes, finish jingle. No audio files.
- `game/src/shots.js` — deterministic staged scenes (`?shot=title|race|battle|finish`) used for the screenshots.

## Enter it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=dss38k9p&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

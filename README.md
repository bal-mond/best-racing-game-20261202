# Ember Coast Grand Prix — an original racing game

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/bal-mond/best-racing-game-20261202/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/bal-mond/best-racing-game-20261202/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

An original top-down racing game for the make.fun bounty **"Make the best
racing game"** (`best-racing-game-20261202-2000`). Vanilla JavaScript on one
canvas, no libraries, no network requests, synthesized WebAudio sound.

## How to play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

- **Drive**: Arrow keys or WASD — up accelerates, down brakes/reverses,
  left/right steer. **Space** is the handbrake: hold it through a corner to
  drift, with tyre smoke and skid marks.
- **Pick a car** on the title screen (click, or `1` / `2` / `3`): Comet GT
  (balanced), Dune Fox (high grip, lower top speed), Storm Falcon (fastest,
  loose rear, drifts). **Enter** starts the race, **R** restarts, **T** back
  to car select, **M** mutes.

## The race

- **Ember Coast circuit**: a sunset coastal cliff loop — a long
  start-finish straight, an east hairpin, an S-curve section and a sweeping
  western coastal sweeper, with the sea in the corners of the map.
- **3 laps, 6 cars**: you plus 5 AI rivals who rubber-band, so the field
  stays close and positions change through the race.
- **Corners reward early braking**: yellow chevrons and painted BRAKE signs
  mark the zones before the hairpin and the S-curves; a dashed racing line
  shows the fast way through. Run wide and the gravel slows you down; brush
  the wall and you scrape sparks and lose speed.
- **Feel**: countdown start lights (3-2-1-GO), speed lines at high speed,
  drift smoke and tyre marks, a camera that zooms out as you go faster,
  screen shake on a wall scrape, and a synthesized engine hum, skid and
  countdown beeps.
- **HUD**: big position (P1–P6) and LAP counter, a large km/h speed readout
  with a needle bar, current/last/best lap times, and a live minimap of the
  whole circuit with every car as a dot. Crossing the chequered start-finish
  line flashes your lap time; the finish shows a full results table.

## Screenshots

Deterministic states via URL parameters, e.g. `?shot=race&seed=7`:

| file | state |
| --- | --- |
| `screenshots/1-race.jpg` | lap 2 on the start-finish straight: chasing the leaders, chequered line ahead, LAP 2/3 and speed on the HUD |
| `screenshots/2-start.jpg` | countdown lights over the grid |
| `screenshots/3-drift.jpg` | handbrake drift through the hairpin, smoke and tyre marks |
| `screenshots/4-finish.jpg` | results table, P2 finish |

## Source layout

| file | job |
| --- | --- |
| `game/index.html` | the page |
| `game/race.css` | page chrome around the canvas |
| `game/src/main.js` | bootstrap, game loop, `?shot=` states |
| `game/src/config.js` | canvas, race and car-model constants |
| `game/src/rng.js` | seeded random numbers |
| `game/src/track.js` | circuit: centreline, curvature, braking zones, racing line |
| `game/src/cars.js` | car models, grid slots, positions |
| `game/src/physics.js` | arcade car physics: grip, drift, gravel, wall scrape |
| `game/src/rivals.js` | AI steering, corner speeds, rubber-banding |
| `game/src/state.js` | race phases, lap timing, results, particles |
| `game/src/render.js` | all canvas drawing: world, track, cars, HUD, menus |
| `game/src/input.js` | keyboard and mouse |
| `game/src/audio.js` | synthesized engine, skid and beeps |
| `game/src/shots.js` | deterministic screenshot states |
| `main.ts` | the hand-in program (Node 22, stdlib only) |
| `vendor/makefun-game.ts` | the kit's dossier library, unchanged |
| `serve.ts` | serves `game/` locally |

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## License

MIT. See `LICENSE`.

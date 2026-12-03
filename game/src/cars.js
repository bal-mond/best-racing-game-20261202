// The three cars and the field: model stats, grid slots and per-car state.
// Handling lives here as numbers; how those numbers move a car is physics.js.
import { CAR_MODELS, FIELD_SIZE, RIVAL_NAMES, TOTAL_LAPS } from './config.js';
import { mulberry32 } from './rng.js';
import { pointAtS } from './track.js';

// One car on the grid. `isPlayer` marks the car the keyboard drives.
export function createCar(modelId, index, isPlayer, track, seed) {
  const model = CAR_MODELS[modelId];
  const rng = mulberry32(seed + index * 7919);
  // Grid slots: two columns behind the start line, staggered.
  const row = Math.floor(index / 2);
  const col = index % 2;
  const gridS = track.startS - 60 - row * 90;
  const base = pointAtS(track, gridS);
  const lateral = col === 0 ? -26 : 26;
  const nx = -Math.sin(base.angle);
  const ny = Math.cos(base.angle);
  return {
    index,
    isPlayer,
    modelId,
    model,
    name: isPlayer ? 'You' : RIVAL_NAMES[index - 1] ?? `Rival ${index}`,
    // Skill jitter per driver, seeded so a seed replays identically.
    skill: 0.94 + rng() * 0.08,
    x: base.x + nx * lateral,
    y: base.y + ny * lateral,
    angle: base.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    s: gridS,
    sPrev: gridS,
    trackIndex: 0,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    position: index + 1,
    progress: 0,
    offTrack: false,
    drifting: false,
    scraping: false,
    // Visual state: tyre smoke, sparks and skid marks accumulate here.
    smoke: 0,
    sparkTimer: 0,
    steerVisual: 0,
    // Rubber-band memory: how far ahead/behind the player this car is.
    gapToPlayer: 0,
  };
}

// Build the whole field: the player takes the car the menu chose,
// rivals take the other two models in rotation.
export function createField(selectedModelId, track, seed) {
  const cars = [];
  const models = ['comet', 'fox', 'falcon'];
  const others = models.filter((m) => m !== selectedModelId);
  for (let i = 0; i < FIELD_SIZE; i++) {
    const modelId = i === 0 ? selectedModelId : others[(i - 1) % others.length];
    cars.push(createCar(modelId, i, i === 0, track, seed));
  }
  return cars;
}

// Race progress for ranking: laps completed, then distance along the lap
// measured from the start-finish line.
export function raceProgress(car, totalLength, startS) {
  const lapsDone = car.finished ? TOTAL_LAPS : car.lap - 1;
  const s = ((car.s - startS) % totalLength + totalLength) % totalLength;
  return lapsDone * totalLength + s;
}

// Rank the field by progress, best first; returns positions by car index.
export function rankField(cars, totalLength, startS) {
  const order = [...cars].sort((a, b) => raceProgress(b, totalLength, startS) - raceProgress(a, totalLength, startS));
  order.forEach((car, i) => { car.position = i + 1; });
  return order;
}

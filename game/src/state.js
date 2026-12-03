// Race state: the state machine (title -> countdown -> racing -> finished),
// lap timing, positions and the particle lists. One race object is built
// per race; shots.js builds one directly for deterministic screenshots.
import { COUNTDOWN_STEP_SECONDS, TOTAL_LAPS } from './config.js';
import { createField, rankField } from './cars.js';
import { buildTrack } from './track.js';
import { aiControl } from './rivals.js';
import { separateCars, stepCarPhysics } from './physics.js';
import { mulberry32 } from './rng.js';

export const PHASES = ['title', 'countdown', 'racing', 'finished'];

// A fresh race: track, field, clock and empty particle lists.
export function createRace(selectedModelId, seed) {
  const track = buildTrack();
  const cars = createField(selectedModelId, track, seed);
  return {
    seed,
    track,
    cars,
    player: cars[0],
    phase: 'title',
    selectedModelId,
    raceTime: 0,
    countdown: 0,
    countdownStep: 0,
    lapFlash: 0,
    lapFlashText: '',
    shake: 0,
    finishedCount: 0,
    results: null,
    // Particles: dust, smoke, sparks and skid marks, all seeded.
    particles: [],
    marks: [],
    rng: mulberry32(seed * 31 + 7),
    // Camera follows the player; zoom eases with speed.
    camera: { x: cars[0].x, y: cars[0].y, zoom: 0.92 },
    message: '',
  };
}

// Start the countdown from the title screen.
export function startCountdown(race) {
  race.phase = 'countdown';
  race.countdown = 0;
  race.countdownStep = 0;
  race.raceTime = 0;
  for (const car of race.cars) {
    car.lapStart = 0;
    car.lap = 1;
    car.lapTimes = [];
    car.bestLap = null;
    car.finished = false;
    car.finishTime = null;
  }
}

// Current countdown light: 0, 1, 2 then 'GO'.
export function countdownLight(race) {
  if (race.phase !== 'countdown') return null;
  const step = Math.floor(race.countdown / COUNTDOWN_STEP_SECONDS);
  return step >= 3 ? 'GO' : String(step + 1);
}

// Advance the race by dt seconds. `input` is the player's control.
export function stepRace(race, input, dt) {
  if (race.phase === 'countdown') {
    race.countdown += dt;
    if (race.countdown >= COUNTDOWN_STEP_SECONDS * 4) {
      race.phase = 'racing';
      race.raceTime = 0;
    }
    return;
  }
  if (race.phase !== 'racing') return;

  race.raceTime += dt;
  race.lapFlash = Math.max(0, race.lapFlash - dt);
  race.shake = Math.max(0, race.shake - dt * 2.4);

  // Player first, then the rivals with AI controls.
  const playerControl = input;
  stepCarPhysics(race.player, playerControl, race.track, dt);
  for (let i = 1; i < race.cars.length; i++) {
    const car = race.cars[i];
    if (car.finished) continue;
    stepCarPhysics(car, aiControl(car, race, dt), race.track, dt);
  }
  separateCars(race.cars);

  // Lap crossings: the player's s wraps past the start line.
  for (const car of race.cars) {
    if (car.finished) continue;
    const crossed = crossedStartLine(car, race.track);
    if (crossed) {
      const lapTime = race.raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lapStart = race.raceTime;
      car.lap += 1;
      if (car === race.player) {
        race.lapFlash = 1.6;
        race.lapFlashText = car.lap > TOTAL_LAPS ? 'FINISH!' : `LAP ${car.lap}`;
      }
      if (car.lap > TOTAL_LAPS) {
        car.finished = true;
        car.finishTime = race.raceTime;
        race.finishedCount += 1;
      }
    }
  }

  // Positions, live.
  rankField(race.cars, race.track.totalLength, race.track.startS);

  // Particles and skid marks from the cars.
  spawnCarParticles(race, dt);

  // Camera follows the player and eases out with speed.
  const targetZoom = 0.92 - Math.min(0.3, race.player.speed * 0.00075);
  race.camera.zoom += (targetZoom - race.camera.zoom) * Math.min(1, dt * 2);
  race.camera.x += (race.player.x - race.camera.x) * Math.min(1, dt * 5);
  race.camera.y += (race.player.y - race.camera.y) * Math.min(1, dt * 5);

  // The race ends when the player finishes; results lock in.
  if (race.player.finished && race.phase === 'racing') {
    race.phase = 'finished';
    race.results = buildResults(race);
  }
}

// Did this car cross the start line this step? s wraps from near the
// total length back to near zero, measured relative to the start line.
export function crossedStartLine(car, track) {
  const total = track.totalLength;
  const startS = track.startS;
  const prev = ((car.sPrev - startS) % total + total) % total;
  const now = ((car.s - startS) % total + total) % total;
  // Crossing means prev was in the last stretch, now in the first.
  return prev > total - 220 && now < 220;
}

// Final standings: every car by finish time, or by progress if unfinished.
export function buildResults(race) {
  const total = race.track.totalLength;
  const startS = race.track.startS;
  const order = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    const pa = (a.lap - 1) * total + (((a.s - startS) % total) + total) % total;
    const pb = (b.lap - 1) * total + (((b.s - startS) % total) + total) % total;
    return pb - pa;
  });
  return order.map((car, i) => ({
    position: i + 1,
    name: car.name,
    model: car.model.name,
    color: car.model.color,
    isPlayer: car.isPlayer,
    totalTime: car.finishTime,
    bestLap: car.bestLap,
    laps: car.lapTimes.length,
  }));
}

// Dust, smoke, sparks and tyre marks, spawned from what the cars do.
function spawnCarParticles(race, dt) {
  const rng = race.rng;
  for (const car of race.cars) {
    // Gravel dust when off the asphalt.
    if (car.offTrack && car.speed > 60 && rng() < 0.6) {
      race.particles.push({
        kind: 'dust', x: car.x, y: car.y, vx: (rng() - 0.5) * 40, vy: (rng() - 0.5) * 40,
        life: 0.7, maxLife: 0.7, size: 5 + rng() * 6,
      });
    }
    // Tyre smoke while drifting, plus a skid mark on the road.
    if (car.drifting) {
      const bx = car.x - Math.cos(car.angle) * 16;
      const by = car.y - Math.sin(car.angle) * 16;
      race.particles.push({
        kind: 'smoke', x: bx, y: by, vx: (rng() - 0.5) * 30, vy: (rng() - 0.5) * 30,
        life: 0.9, maxLife: 0.9, size: 7 + rng() * 8,
      });
      race.marks.push({ x: bx, y: by, angle: car.angle, life: 6 });
    }
    // Sparks when scraping the wall.
    if (car.scraping && rng() < 0.7) {
      race.particles.push({
        kind: 'spark', x: car.x, y: car.y, vx: (rng() - 0.5) * 260, vy: (rng() - 0.5) * 260,
        life: 0.35, maxLife: 0.35, size: 2 + rng() * 2,
      });
      race.shake = Math.max(race.shake, 0.25);
    }
  }
  // Age particles and marks; drop the dead ones.
  for (let i = race.particles.length - 1; i >= 0; i--) {
    const p = race.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) race.particles.splice(i, 1);
  }
  for (let i = race.marks.length - 1; i >= 0; i--) {
    race.marks[i].life -= dt;
    if (race.marks[i].life <= 0) race.marks.splice(i, 1);
  }
  if (race.particles.length > 400) race.particles.splice(0, race.particles.length - 400);
  if (race.marks.length > 300) race.marks.splice(0, race.marks.length - 300);
}

// Restart with the same car and seed: a fresh race object.
export function restartRace(race) {
  return createRace(race.selectedModelId, race.seed);
}

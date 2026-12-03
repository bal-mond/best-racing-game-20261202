// Deterministic screenshot states for Ember Coast Grand Prix.
// ?shot=start|play|race|drift|finish&seed=N builds the same frame every
// time: fixed car placement, a fixed number of physics steps from a seeded
// race, then one render. No wall clock, no Math.random in this path.
import { brakingZones, pointAtS } from './track.js';
import { createRace, startCountdown, stepRace } from './state.js';

const STEP = 1 / 60;

// Put a car on the centreline at arc length s, with a lateral offset and
// a speed along the road.
function placeCarAtS(car, track, s, lateral, speed) {
  const p = pointAtS(track, s);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.vx = Math.cos(p.angle) * speed;
  car.vy = Math.sin(p.angle) * speed;
  car.speed = speed;
  car.s = s;
  car.sPrev = s - 1;
  car.trackIndex = p.index;
}

// Run the race forward a fixed number of steps with a scripted player.
function driveSteps(race, steps, control) {
  for (let i = 0; i < steps; i++) stepRace(race, control, STEP);
}

function fullThrottle() {
  return { throttle: 1, brake: 0, steer: 0, handbrake: false };
}

// The grid, mid-countdown: third light lit, six cars on the start straight.
function shotStart(race) {
  startCountdown(race);
  race.countdown = 1.7;
  race.camera.x = race.player.x;
  race.camera.y = race.player.y;
  race.camera.zoom = 0.85;
  return race;
}

// Mid-race in the S-curves, lap 1: the player mid-pack, rivals close.
function shotPlay(race) {
  const zones = brakingZones(race.track);
  const sBase = zones[1].sEnd - 120;
  startCountdown(race);
  race.phase = 'racing';
  race.raceTime = 38;
  const cars = race.cars;
  placeCarAtS(cars[0], race.track, sBase - 40, -14, 260);
  placeCarAtS(cars[1], race.track, sBase + 30, 18, 270);
  placeCarAtS(cars[2], race.track, sBase + 110, -20, 265);
  placeCarAtS(cars[3], race.track, sBase - 150, 22, 250);
  placeCarAtS(cars[4], race.track, sBase - 260, -10, 245);
  placeCarAtS(cars[5], race.track, sBase + 220, 10, 275);
  for (const car of cars) {
    car.lap = 1;
    car.lapStart = 0;
    car.lapTimes = [];
  }
  driveSteps(race, 50, fullThrottle());
  return race;
}

// Lap 2 on the start-finish straight: the player chasing the leaders,
// the chequered line ahead, the lap counter and speed both reading high.
function shotRace(race) {
  const startS = race.track.startS;
  startCountdown(race);
  race.phase = 'racing';
  race.raceTime = 74;
  const cars = race.cars;
  placeCarAtS(cars[0], race.track, startS - 700, -16, 330);
  placeCarAtS(cars[1], race.track, startS - 450, 20, 335);
  placeCarAtS(cars[2], race.track, startS - 550, -24, 330);
  placeCarAtS(cars[3], race.track, startS - 850, 16, 320);
  placeCarAtS(cars[4], race.track, startS - 950, -18, 315);
  placeCarAtS(cars[5], race.track, startS - 250, 24, 340);
  for (const car of cars) {
    car.lap = 2;
    car.lapStart = 74 - 24;
    car.lapTimes = [51.204];
    car.bestLap = 51.204;
  }
  race.player.lapTimes = [51.204];
  driveSteps(race, 40, fullThrottle());
  return race;
}

// The hairpin with the handbrake on: drift smoke, tyre marks, a rival
// alongside, braking chevrons on the road behind.
function shotDrift(race) {
  const zones = brakingZones(race.track);
  const sBase = zones[0].sEnd - 40;
  startCountdown(race);
  race.phase = 'racing';
  race.raceTime = 96;
  const cars = race.cars;
  placeCarAtS(cars[0], race.track, sBase, -10, 185);
  placeCarAtS(cars[1], race.track, sBase + 90, 22, 175);
  placeCarAtS(cars[2], race.track, sBase - 130, -22, 290);
  placeCarAtS(cars[3], race.track, sBase - 260, 18, 280);
  placeCarAtS(cars[4], race.track, sBase + 210, -16, 275);
  placeCarAtS(cars[5], race.track, sBase - 380, 10, 270);
  for (const car of cars) {
    car.lap = 2;
    car.lapStart = 96 - 31;
    car.lapTimes = [51.204];
    car.bestLap = 51.204;
  }
  // A controlled drift at corner speed: short handbrake burst to kick the
  // rear out, then power through. Smoke and marks build up while the car
  // stays on the road and keeps its speed.
  for (let i = 0; i < 12; i++) {
    stepRace(race, { throttle: 0.5, brake: 0, steer: 0.4, handbrake: true }, STEP);
  }
  for (let i = 0; i < 24; i++) {
    stepRace(race, { throttle: 0.9, brake: 0, steer: 0.25, handbrake: false }, STEP);
  }
  return race;
}

// The finish: results table with the player P2, times filled in.
function shotFinish(race) {
  startCountdown(race);
  race.phase = 'finished';
  race.raceTime = 158.412;
  const cars = race.cars;
  const finishTimes = [158.412, 154.872, 159.031, 162.445, 165.902, 171.238];
  const bestLaps = [51.204, 50.411, 51.318, 52.004, 52.977, 54.102];
  for (let i = 0; i < cars.length; i++) {
    cars[i].finished = true;
    cars[i].finishTime = finishTimes[i];
    cars[i].bestLap = bestLaps[i];
    cars[i].lap = 4;
    cars[i].lapTimes = [51.9, 51.2, 51.3];
  }
  // Player is P2; the winner is the rival directly ahead on the road.
  const order = [1, 0, 2, 3, 4, 5];
  race.results = order.map((carIndex, i) => {
    const car = cars[carIndex];
    return {
      position: i + 1,
      name: car.name,
      model: car.model.name,
      color: car.model.color,
      isPlayer: car.isPlayer,
      totalTime: car.finishTime,
      bestLap: car.bestLap,
      laps: 3,
    };
  });
  race.player.position = 2;
  // Park the cars just past the line for the backdrop.
  const startS = race.track.startS;
  for (let i = 0; i < cars.length; i++) {
    placeCarAtS(cars[i], race.track, startS + 60 + i * 55, i % 2 === 0 ? -20 : 20, 0);
  }
  race.camera.x = race.player.x;
  race.camera.y = race.player.y;
  race.camera.zoom = 0.85;
  return race;
}

const SHOTS = { start: shotStart, play: shotPlay, race: shotRace, drift: shotDrift, finish: shotFinish };

// Build the race for a shot name, or null when the name is unknown.
export function buildShotRace(shot, seed) {
  const make = SHOTS[shot];
  if (!make) return null;
  const race = createRace('falcon', seed);
  return make(race);
}

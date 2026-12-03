// Arcade car physics: one step per car per frame.
// A velocity-vector model: the heading steers, the velocity follows it
// with a grip that depends on the car and the surface, and the handbrake
// breaks that grip so the car drifts. No library, plain arithmetic.
import { nearestOnTrack } from './track.js';

// Step one car. `control` is { throttle 0..1, brake 0..1, steer -1..1,
// handbrake bool }. `track` supplies the surface under the car.
// Returns nothing; the car object is updated in place.
export function stepCarPhysics(car, control, track, dt) {
  const model = car.model;
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const forwardSpeed = car.vx * fx + car.vy * fy;

  // --- engine and brakes along the heading ---
  let accel = 0;
  if (control.throttle > 0) accel += model.accel * control.throttle;
  if (control.brake > 0) {
    // Brake hard when moving forward; reverse gently when stopped.
    accel -= forwardSpeed > 8 ? 520 * control.brake : 120 * control.brake;
  }
  // Top speed cap, softer as the car nears it.
  const speedCap = model.topSpeed * (car.offTrack ? 0.45 : 1);
  if (forwardSpeed > speedCap) accel -= (forwardSpeed - speedCap) * 2.2;
  car.vx += fx * accel * dt;
  car.vy += fy * accel * dt;

  // --- steering: the heading turns, faster at low speed, less at high ---
  const speedAbs = Math.hypot(car.vx, car.vy);
  const steerAuthority = 2.6 / (1 + speedAbs * 0.0045);
  const handbrakeTurn = control.handbrake ? 1.9 : 1;
  const turnRate = control.steer * steerAuthority * handbrakeTurn * Math.min(1, speedAbs / 60);
  car.angle += turnRate * dt;
  car.steerVisual = control.steer;

  // --- grip: pull the velocity toward the heading ---
  // Off-track gravel grips worse; the handbrake breaks grip to drift.
  let grip = model.grip * 6.5;
  if (car.offTrack) grip *= 0.45;
  if (control.handbrake) grip *= 1 - model.drift * 0.62;
  const gripFactor = Math.min(1, grip * dt);
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const newForward = car.vx * nfx + car.vy * nfy;
  const rx = -nfy;
  const ry = nfx;
  const lateralSpeed = car.vx * rx + car.vy * ry;
  car.vx = nfx * newForward + rx * lateralSpeed * (1 - gripFactor);
  car.vy = nfy * newForward + ry * lateralSpeed * (1 - gripFactor);

  // --- drag and rolling resistance ---
  const drag = 0.35 + speedAbs * 0.0009 + (car.offTrack ? 1.6 : 0);
  car.vx -= car.vx * drag * dt;
  car.vy -= car.vy * drag * dt;

  // --- integrate ---
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // --- drifting state, for smoke, marks and sound ---
  const slipAngle = Math.abs(lateralSpeed) / Math.max(speedAbs, 1);
  car.drifting = control.handbrake && speedAbs > 120 && slipAngle > 0.12;
  car.smoke = car.drifting ? 1 : Math.max(0, car.smoke - dt * 3);

  // --- track surface: gravel slowdown, wall scrape ---
  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.sPrev = car.s;
  car.s = near.s;
  const lateral = Math.abs(near.lateral);
  car.offTrack = lateral > track.halfWidth;
  car.scraping = false;
  if (lateral > track.runoffWidth) {
    // Wall: pull the car back inside the runoff (toward the centreline,
    // against the normal that points from the line out to the car) and kill
    // outward speed.
    const push = lateral - track.runoffWidth;
    const nx = -Math.sin(near.angle) * Math.sign(near.lateral);
    const ny = Math.cos(near.angle) * Math.sign(near.lateral);
    car.x -= nx * push;
    car.y -= ny * push;
    const outward = car.vx * nx + car.vy * ny;
    if (outward > 0) {
      car.vx -= nx * outward * 1.4;
      car.vy -= ny * outward * 1.4;
    }
    car.speed *= 0.82;
    car.scraping = true;
    car.sparkTimer = 0.35;
  }
  car.sparkTimer = Math.max(0, car.sparkTimer - dt);
}

// Gentle circle push-apart so cars do not overlap on the grid or in a pack.
export function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 44;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

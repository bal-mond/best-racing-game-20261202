// Rival AI: each rival steers toward a lookahead point on the centreline,
// brakes for corners from the curvature ahead, and rubber-bands to the
// player so the field stays close for the whole race.
import { cornerSpeed, pointAtS } from './track.js';

// One AI decision for one rival. Returns a control like the player's:
// { throttle, brake, steer, handbrake }.
export function aiControl(car, race, dt) {
  const track = race.track;
  const total = track.totalLength;
  const speed = car.speed;

  // --- lookahead point on the centreline, further ahead the faster we go ---
  const lookahead = 60 + speed * 0.55;
  const target = pointAtS(track, car.s + lookahead);

  // --- steering: turn toward the target point ---
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let angleDiff = wantAngle - car.angle;
  while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
  while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, angleDiff * 2.4));

  // --- target speed from the sharpest corner in the next stretch ---
  let worstCurvature = 0;
  for (let d = 40; d < 420; d += 60) {
    const ahead = pointAtS(track, car.s + d);
    if (ahead.curvature > worstCurvature) worstCurvature = ahead.curvature;
  }
  let targetSpeed = cornerSpeed(worstCurvature);
  targetSpeed = Math.min(targetSpeed, car.model.topSpeed);

  // --- rubber-banding: ease off when far ahead, push when behind ---
  // Gap in metres of race progress, positive when this car leads the player.
  const player = race.cars[0];
  const gap = raceProgressGap(car, player, total, track.startS);
  car.gapToPlayer = gap;
  if (gap > 250) targetSpeed *= 0.9;
  else if (gap > 120) targetSpeed *= 0.96;
  else if (gap < -250) targetSpeed *= 1.07;
  else if (gap < -120) targetSpeed *= 1.03;
  targetSpeed *= car.skill;

  // --- throttle / brake ---
  const control = { throttle: 0, brake: 0, steer, handbrake: false };
  if (speed < targetSpeed) control.throttle = 1;
  else if (speed > targetSpeed + 25) control.brake = 1;
  else control.throttle = 0.4;

  // A little wobble in the steering so rivals do not look like trains.
  car.wobble = (car.wobble ?? 0) + dt;
  control.steer += Math.sin(car.wobble * 1.7 + car.index * 2.1) * 0.03;
  return control;
}

// Signed progress gap between two cars, in track units, wrapped so a
// car just past the line is not "a lap behind" one just before it.
export function raceProgressGap(a, b, totalLength, startS) {
  const pa = ((a.s - startS) % totalLength + totalLength) % totalLength + (a.finished ? totalLength * 3 : (a.lap - 1) * totalLength);
  const pb = ((b.s - startS) % totalLength + totalLength) % totalLength + (b.finished ? totalLength * 3 : (b.lap - 1) * totalLength);
  return pa - pb;
}

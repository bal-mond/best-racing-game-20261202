// The Ember Coast circuit: a closed loop defined by control points,
// sampled into a dense centreline with arc length, curvature, braking
// zones and a racing line. Everything positional in the game (lap
// progress, off-track checks, AI steering, the minimap) reads this file.
import { RUNOFF_WIDTH, TRACK_HALF_WIDTH } from './config.js';

// Control points of the coastal cliff circuit, clockwise.
// Long start-finish straight at the bottom, a hairpin at the east end,
// an S-curve section in the middle, a sweeping coastal sweeper at the west.
const CONTROL_POINTS = [
  [400, 1300], [900, 1300], [1400, 1300], [1800, 1280],
  [2050, 1200], [2120, 1000], [2000, 850], [1750, 800],
  [1500, 700], [1350, 520], [1150, 640], [950, 480],
  [700, 520], [480, 650], [380, 900], [340, 1100],
];

const SAMPLES_PER_SEGMENT = 24;

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

// Sample the closed Catmull-Rom loop into a dense centreline.
function sampleCentreline() {
  const n = CONTROL_POINTS.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k++) {
      pts.push(catmullRomPoint(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  return pts;
}

// Build the track object once; the game keeps this single instance.
export function buildTrack() {
  const pts = sampleCentreline();
  const count = pts.length;
  const cum = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % count];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const totalLength = cum[count];
  // Tangent angle and curvature at every sample, from neighbours.
  const angles = new Float64Array(count);
  const curvature = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const a = pts[(i - 1 + count) % count];
    const b = pts[(i + 1) % count];
    angles[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
    let d = angles[(i + 1) % count] - angles[(i - 1 + count) % count];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const ds = cum[Math.min(i + 2, count)] - cum[Math.max(i - 1, 0)];
    curvature[i] = Math.abs(d) / Math.max(ds, 1);
  }
  return {
    points: pts,
    cum,
    totalLength,
    angles,
    curvature,
    count,
    halfWidth: TRACK_HALF_WIDTH,
    runoffWidth: RUNOFF_WIDTH,
    // The start-finish line sits on the straight, east of its middle, so a
    // full straight runs up to it and the grid fits behind it.
    startS: arcLengthAtPoint(pts, cum, 1400, 1300),
    // World bounds, for the background and the minimap.
    bounds: { minX: 240, minY: 380, maxX: 2220, maxY: 1400 },
  };
}

// Arc length of the centreline sample nearest a given world point.
function arcLengthAtPoint(pts, cum, x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const d = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return cum[best];
}

// Centreline position, heading and curvature at arc length s (wraps).
export function pointAtS(track, s) {
  const total = track.totalLength;
  let wrapped = ((s % total) + total) % total;
  // Binary search the cumulative table.
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid + 1] < wrapped) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, track.count - 1);
  const segLen = track.cum[i + 1] - track.cum[i] || 1;
  const t = (wrapped - track.cum[i]) / segLen;
  const a = track.points[i];
  const b = track.points[(i + 1) % track.count];
  return {
    x: a[0] + (b[0] - a[0]) * t,
    y: a[1] + (b[1] - a[1]) * t,
    angle: track.angles[i],
    curvature: track.curvature[i],
    index: i,
  };
}

// Nearest centreline sample to a world point. `hint` is the last known
// index, so a car moving along the track only scans a small window.
export function nearestOnTrack(track, x, y, hint) {
  const count = track.count;
  let best = hint ?? 0;
  let bestD = Infinity;
  const window = hint === undefined ? count : 60;
  for (let k = 0; k < window; k++) {
    const i = hint === undefined ? k : (hint - 30 + k + count) % count;
    const p = track.points[i];
    const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the hint window missed (a teleport or a bad hint), fall back to a full scan.
  if (hint !== undefined && bestD > 400 * 400) {
    bestD = Infinity;
    for (let i = 0; i < count; i++) {
      const p = track.points[i];
      const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const p = track.points[best];
  const angle = track.angles[best];
  // Signed lateral offset: positive is left of the direction of travel.
  const dx = x - p[0];
  const dy = y - p[1];
  const lateral = -dx * Math.sin(angle) + dy * Math.cos(angle);
  return { index: best, s: track.cum[best], dist: Math.sqrt(bestD), lateral, angle };
}

// Sharpest corner speed from curvature: tighter bend, slower safe speed.
export function cornerSpeed(curvature) {
  if (curvature < 0.0004) return 420;
  return Math.max(120, Math.sqrt(9500 / (curvature * 1000 + 4)));
}

// Braking zones: stretches of track where the racing line asks for early
// braking. Chevrons are drawn here and the AI lifts off through them.
export function brakingZones(track) {
  const zones = [];
  const add = (label, sCentre, halfLen) => {
    zones.push({ label, sStart: sCentre - halfLen, sEnd: sCentre + halfLen });
  };
  // Find the hairpin: the sharpest sustained curvature on the east side.
  let hairpinS = 0;
  let hairpinK = 0;
  for (let i = 0; i < track.count; i++) {
    const p = track.points[i];
    if (p[0] > 1900 && track.curvature[i] > hairpinK) {
      hairpinK = track.curvature[i];
      hairpinS = track.cum[i];
    }
  }
  add('HAIRPIN', hairpinS - 260, 150);
  // S-curves: the wiggly middle section.
  let sS = 0;
  let sK = 0;
  for (let i = 0; i < track.count; i++) {
    const p = track.points[i];
    if (p[0] > 900 && p[0] < 1500 && p[1] < 750 && track.curvature[i] > sK) {
      sK = track.curvature[i];
      sS = track.cum[i];
    }
  }
  add('S-CURVES', sS - 200, 160);
  // Coastal sweeper entry.
  let wS = 0;
  let wK = 0;
  for (let i = 0; i < track.count; i++) {
    const p = track.points[i];
    if (p[0] < 600 && p[1] < 700 && track.curvature[i] > wK) {
      wK = track.curvature[i];
      wS = track.cum[i];
    }
  }
  add('SWEEPER', wS - 180, 140);
  return zones;
}

// A racing line: the centreline pulled toward the inside of each corner,
// so the hint line visibly cuts corners the way a fast lap does.
export function racingLinePoints(track) {
  const pts = [];
  for (let i = 0; i < track.count; i += 2) {
    const p = track.points[i];
    const a = track.angles[i];
    // Inside offset from the change of heading over the next samples.
    let dAngle = track.angles[(i + 8) % track.count] - a;
    while (dAngle > Math.PI) dAngle -= 2 * Math.PI;
    while (dAngle < -Math.PI) dAngle += 2 * Math.PI;
    const off = Math.max(-26, Math.min(26, dAngle * 900));
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    pts.push([p[0] + nx * off, p[1] + ny * off]);
  }
  return pts;
}

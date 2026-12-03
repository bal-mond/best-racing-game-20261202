// All canvas drawing for Ember Coast Grand Prix: the coastal world, the
// track and its markings, the cars, the particles, and the HUD, menus and
// results. One entry point, renderRace, draws a whole frame from a race.
import { CANVAS_HEIGHT, CANVAS_WIDTH, CAR_MODELS, CAR_ORDER, COUNTDOWN_STEP_SECONDS, KMH_PER_PX_PER_S, PALETTE, TOTAL_LAPS } from './config.js';
import { brakingZones, pointAtS, racingLinePoints } from './track.js';
import { countdownLight } from './state.js';
import { mulberry32 } from './rng.js';

// Seeded scenery: palms and rocks placed once, kept clear of the track.
let sceneryCache = null;
function sceneryFor(track) {
  if (sceneryCache) return sceneryCache;
  const rng = mulberry32(20261202);
  const palms = [];
  const rocks = [];
  for (let i = 0; i < 90 && palms.length < 34; i++) {
    const x = 260 + rng() * 1960;
    const y = 400 + rng() * 960;
    let clear = true;
    for (let k = 0; k < track.count; k += 8) {
      const p = track.points[k];
      if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < 170 * 170) { clear = false; break; }
    }
    if (clear) palms.push({ x, y, s: 0.7 + rng() * 0.6, lean: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 40 && rocks.length < 16; i++) {
    const x = 260 + rng() * 1960;
    const y = 400 + rng() * 960;
    let clear = true;
    for (let k = 0; k < track.count; k += 8) {
      const p = track.points[k];
      if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < 150 * 150) { clear = false; break; }
    }
    if (clear) rocks.push({ x, y, r: 8 + rng() * 14 });
  }
  sceneryCache = { palms, rocks };
  return sceneryCache;
}

// Format a lap time as M:SS.mmm.
export function formatLapTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

// Draw the whole frame for a race in its current phase.
export function renderRace(ctx, race) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  if (race.phase === 'title') {
    renderTitleScreen(ctx, race);
    return;
  }
  const cam = race.camera;
  const shakeX = race.shake > 0 ? (race.rng() - 0.5) * race.shake * 22 : 0;
  const shakeY = race.shake > 0 ? (race.rng() - 0.5) * race.shake * 22 : 0;
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x + shakeX, -cam.y + shakeY);
  renderWorld(ctx, race);
  renderTrack(ctx, race);
  renderMarks(ctx, race);
  renderCars(ctx, race);
  renderParticles(ctx, race);
  ctx.restore();
  if (race.player.speed > 300) renderSpeedLines(ctx, race);
  renderHud(ctx, race);
  if (race.phase === 'countdown') renderCountdown(ctx, race);
  if (race.lapFlash > 0) renderLapFlash(ctx, race);
  if (race.phase === 'finished') renderResults(ctx, race);
}

// --- world -----------------------------------------------------------------

function renderWorld(ctx, race) {
  const b = race.track.bounds;
  // Grass base, far beyond the track so the camera never sees the void.
  const g = ctx.createLinearGradient(b.minX, b.minY, b.maxX, b.maxY);
  g.addColorStop(0, PALETTE.grass);
  g.addColorStop(1, PALETTE.grassDark);
  ctx.fillStyle = g;
  ctx.fillRect(b.minX - 2200, b.minY - 2200, (b.maxX - b.minX) + 4400, (b.maxY - b.minY) + 4400);
  // Sea in the corners the track never reaches, ringed with sand.
  const seas = [
    { x: 2260, y: 300, rx: 260, ry: 190 },
    { x: 180, y: 330, rx: 220, ry: 170 },
    { x: 2240, y: 1480, rx: 280, ry: 180 },
  ];
  for (const sea of seas) {
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(sea.x, sea.y, sea.rx + 26, sea.ry + 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sea;
    ctx.beginPath();
    ctx.ellipse(sea.x, sea.y, sea.rx, sea.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.seaDeep;
    ctx.beginPath();
    ctx.ellipse(sea.x - 30, sea.y - 20, sea.rx * 0.6, sea.ry * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Palms and rocks.
  const { palms, rocks } = sceneryFor(race.track);
  for (const rock of rocks) {
    ctx.fillStyle = PALETTE.cliff;
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, rock.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(rock.x - rock.r * 0.3, rock.y - rock.r * 0.3, rock.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const palm of palms) {
    ctx.save();
    ctx.translate(palm.x, palm.y);
    ctx.scale(palm.s, palm.s);
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(6, -16);
    ctx.stroke();
    ctx.strokeStyle = '#2f7a33';
    ctx.lineWidth = 3;
    for (let f = 0; f < 5; f++) {
      const a = palm.lean + (f / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(6, -16);
      ctx.quadraticCurveTo(6 + Math.cos(a) * 12, -16 + Math.sin(a) * 12, 6 + Math.cos(a) * 20, -16 + Math.sin(a) * 20 + 6);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// --- track -----------------------------------------------------------------

function traceCentreline(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track.points[0][0], track.points[0][1]);
  for (let i = 1; i < track.count; i++) ctx.lineTo(track.points[i][0], track.points[i][1]);
  ctx.closePath();
}

function renderTrack(ctx, race) {
  const track = race.track;
  // Gravel runoff under the asphalt.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = PALETTE.gravel;
  ctx.lineWidth = track.halfWidth * 2 + 76;
  traceCentreline(ctx, track);
  ctx.stroke();
  // Asphalt.
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = track.halfWidth * 2;
  traceCentreline(ctx, track);
  ctx.stroke();
  // Edge lines.
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = 3;
  ctx.setLineDash([]);
  traceCentreline(ctx, track);
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(242,242,232,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  traceCentreline(ctx, track);
  ctx.stroke();
  ctx.setLineDash([]);
  // Kerbs on the corners: red/white blocks along both edges.
  const zones = brakingZones(track);
  for (const zone of zones) {
    for (let s = zone.sEnd; s < zone.sEnd + 240; s += 34) {
      const p = pointAtS(track, s);
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      const k = Math.floor(s / 34) % 2 === 0;
      ctx.fillStyle = k ? PALETTE.kerbRed : PALETTE.kerbWhite;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(p.x + nx * side * (track.halfWidth + 2), p.y + ny * side * (track.halfWidth + 2));
        ctx.rotate(p.angle);
        ctx.fillRect(-14, -8, 28, 16);
        ctx.restore();
      }
    }
  }
  // Racing-line hint: a subtle dashed line through the corners.
  const line = racingLinePoints(track);
  ctx.strokeStyle = 'rgba(255,255,255,0.30)';
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 22]);
  ctx.beginPath();
  ctx.moveTo(line[0][0], line[0][1]);
  for (let i = 1; i < line.length; i++) ctx.lineTo(line[i][0], line[i][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Braking-zone chevrons on the road before each corner.
  for (const zone of zones) {
    for (let k = 0; k < 3; k++) {
      const s = zone.sStart + k * 55;
      const p = pointAtS(track, s);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = k === 2 ? '#ffcf3f' : 'rgba(255,207,63,0.65)';
      ctx.beginPath();
      ctx.moveTo(14, -26);
      ctx.lineTo(-8, 0);
      ctx.lineTo(14, 26);
      ctx.lineTo(26, 26);
      ctx.lineTo(4, 0);
      ctx.lineTo(26, -26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Zone label painted on the asphalt, kept upright whichever way the
    // road runs here.
    const lp = pointAtS(track, zone.sStart - 30);
    ctx.save();
    ctx.translate(lp.x, lp.y);
    ctx.rotate(lp.angle + (Math.cos(lp.angle) < 0 ? Math.PI : 0));
    ctx.fillStyle = 'rgba(255,207,63,0.85)';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BRAKE  ' + zone.label, 0, -66);
    ctx.restore();
  }
  // Chequered start-finish line.
  const sp = pointAtS(track, track.startS);
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(sp.angle);
  const cols = 8;
  const rows = 2;
  const cell = (track.halfWidth * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5ee';
      ctx.fillRect(-track.halfWidth + c * cell, -11 + r * 11, cell, 11);
    }
  }
  ctx.restore();
}

// --- cars, marks, particles --------------------------------------------------

function drawCarBody(ctx, car) {
  const model = car.model;
  const len = model.body === 'wing' ? 50 : model.body === 'hatch' ? 40 : 46;
  const wid = model.body === 'hatch' ? 26 : 23;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 3, len / 2 + 2, wid / 2 + 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#151515';
  const wheelY = wid / 2 - 1;
  for (const [wx, wy] of [[-len * 0.32, -wheelY], [len * 0.32, -wheelY], [-len * 0.32, wheelY], [len * 0.32, wheelY]]) {
    ctx.fillRect(wx - 6, wy - 3, 12, 6);
  }
  // Body silhouette, different per model.
  ctx.fillStyle = model.color;
  ctx.beginPath();
  if (model.body === 'wing') {
    // Long nose, wide rear wing.
    ctx.moveTo(len / 2, 0);
    ctx.lineTo(len * 0.28, -wid / 2);
    ctx.lineTo(-len * 0.32, -wid / 2);
    ctx.lineTo(-len / 2, -wid / 2 + 2);
    ctx.lineTo(-len / 2, wid / 2 - 2);
    ctx.lineTo(-len * 0.32, wid / 2);
    ctx.lineTo(len * 0.28, wid / 2);
  } else if (model.body === 'hatch') {
    // Short, boxy, upright tail.
    ctx.moveTo(len / 2 - 4, -wid / 2 + 4);
    ctx.quadraticCurveTo(len / 2, 0, len / 2 - 4, wid / 2 - 4);
    ctx.lineTo(-len / 2 + 6, wid / 2);
    ctx.lineTo(-len / 2, wid / 2 - 6);
    ctx.lineTo(-len / 2, -wid / 2 + 6);
    ctx.lineTo(-len / 2 + 6, -wid / 2);
  } else {
    // Coupe: sleek nose, tapered tail.
    ctx.moveTo(len / 2, 0);
    ctx.quadraticCurveTo(len * 0.3, -wid / 2, -len * 0.1, -wid / 2);
    ctx.lineTo(-len / 2 + 6, -wid / 2 + 4);
    ctx.lineTo(-len / 2 + 6, wid / 2 - 4);
    ctx.lineTo(-len * 0.1, wid / 2);
    ctx.quadraticCurveTo(len * 0.3, wid / 2, len / 2, 0);
  }
  ctx.closePath();
  ctx.fill();
  // Rear wing for the Falcon, roof spoiler for the others.
  ctx.fillStyle = model.dark;
  if (model.body === 'wing') ctx.fillRect(-len / 2 - 3, -wid / 2 - 4, 6, wid + 8);
  else ctx.fillRect(-len / 2 + 2, -wid / 2 + 2, 7, wid - 4);
  // Cabin and nose stripe.
  ctx.fillStyle = 'rgba(20,24,40,0.85)';
  ctx.beginPath();
  ctx.ellipse(-2, 0, len * 0.2, wid * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(len * 0.12, -2, len * 0.2, 4);
  // Number on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.index + 1), -2, 0.5);
  ctx.restore();
}

function renderCars(ctx, race) {
  // Draw the field back to front so the leader sits on top.
  const order = [...race.cars].sort((a, b) => b.position - a.position);
  for (const car of order) {
    drawCarBody(ctx, car);
    if (car.isPlayer) {
      // Player marker: a small amber chevron above the car.
      ctx.save();
      ctx.translate(car.x, car.y - 34);
      ctx.fillStyle = '#ffcf3f';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(-9, -4);
      ctx.lineTo(9, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function renderMarks(ctx, race) {
  ctx.save();
  ctx.strokeStyle = 'rgba(20,20,24,0.5)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const mark of race.marks) {
    ctx.globalAlpha = Math.min(0.5, mark.life / 6);
    ctx.beginPath();
    ctx.moveTo(mark.x - Math.cos(mark.angle) * 8, mark.y - Math.sin(mark.angle) * 8);
    ctx.lineTo(mark.x + Math.cos(mark.angle) * 8, mark.y + Math.sin(mark.angle) * 8);
    ctx.stroke();
  }
  ctx.restore();
}

function renderParticles(ctx, race) {
  for (const p of race.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255,200,60,${a})`;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(230,230,230,${a * 0.55})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(201,168,106,${a * 0.7})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function renderSpeedLines(ctx, race) {
  const speed = race.player.speed;
  const strength = Math.min(1, (speed - 300) / 120);
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${0.35 * strength})`;
  ctx.lineWidth = 2;
  const cx = CANVAS_WIDTH / 2;
  const cy = CANVAS_HEIGHT / 2;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + race.raceTime * 0.4;
    const r1 = 300 + (i % 3) * 40;
    const r2 = r1 + 40 + strength * 70;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.restore();
}

// --- HUD ---------------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,14,28,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function renderHud(ctx, race) {
  const player = race.player;
  const kmh = Math.round(player.speed * KMH_PER_PX_PER_S);
  // Top-left: position and lap.
  panel(ctx, 18, 16, 250, 96);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffcf3f';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`P${player.position}`, 34, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 118, 60);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('EMBER COAST GP  ·  3 LAPS', 34, 94);
  // Top-right: speed, big, with a needle bar.
  panel(ctx, CANVAS_WIDTH - 268, 16, 250, 96);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(String(kmh), CANVAS_WIDTH - 76, 64);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('km/h', CANVAS_WIDTH - 34, 62);
  const barW = 218;
  const frac = Math.min(1, kmh / 220);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(CANVAS_WIDTH - 250, 82, barW, 10);
  ctx.fillStyle = frac > 0.85 ? '#ff5a4e' : '#ffcf3f';
  ctx.fillRect(CANVAS_WIDTH - 250, 82, barW * frac, 10);
  ctx.textAlign = 'left';
  // Lap times under the speed panel.
  panel(ctx, CANVAS_WIDTH - 268, 122, 250, 92);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('CURRENT', CANVAS_WIDTH - 252, 146);
  ctx.fillText('LAST', CANVAS_WIDTH - 252, 170);
  ctx.fillText('BEST', CANVAS_WIDTH - 252, 194);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const current = race.phase === 'racing' ? race.raceTime - player.lapStart : 0;
  ctx.fillText(formatLapTime(current), CANVAS_WIDTH - 34, 146);
  ctx.fillText(formatLapTime(player.lapTimes[player.lapTimes.length - 1]), CANVAS_WIDTH - 34, 170);
  ctx.fillText(formatLapTime(player.bestLap), CANVAS_WIDTH - 34, 194);
  ctx.textAlign = 'left';
  // Bottom-left: car name and controls.
  panel(ctx, 18, CANVAS_HEIGHT - 64, 360, 48);
  ctx.fillStyle = player.model.color;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(player.model.name, 34, CANVAS_HEIGHT - 42);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD drive  ·  Space drift  ·  M mute', 34, CANVAS_HEIGHT - 24);
  // Bottom-right: minimap with the whole circuit and the field.
  renderMinimap(ctx, race);
}

function renderMinimap(ctx, race) {
  const track = race.track;
  const w = 230;
  const h = 150;
  const x0 = CANVAS_WIDTH - w - 18;
  const y0 = CANVAS_HEIGHT - h - 16;
  panel(ctx, x0, y0, w, h);
  const b = track.bounds;
  const sx = (w - 24) / (b.maxX - b.minX);
  const sy = (h - 24) / (b.maxY - b.minY);
  const s = Math.min(sx, sy);
  const ox = x0 + 12 + ((w - 24) - (b.maxX - b.minX) * s) / 2;
  const oy = y0 + 12 + ((h - 24) - (b.maxY - b.minY) * s) / 2;
  const mapX = (x) => ox + (x - b.minX) * s;
  const mapY = (y) => oy + (y - b.minY) * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mapX(track.points[0][0]), mapY(track.points[0][1]));
  for (let i = 1; i < track.count; i++) ctx.lineTo(mapX(track.points[i][0]), mapY(track.points[i][1]));
  ctx.closePath();
  ctx.stroke();
  // Start line tick on the minimap.
  const sp = pointAtS(track, track.startS);
  ctx.strokeStyle = '#ffcf3f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(mapX(sp.x) - 5, mapY(sp.y));
  ctx.lineTo(mapX(sp.x) + 5, mapY(sp.y));
  ctx.stroke();
  // Dots for the cars; the player gets a white ring.
  for (const car of race.cars) {
    ctx.fillStyle = car.model.color;
    ctx.beginPath();
    ctx.arc(mapX(car.x), mapY(car.y), car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TRACK MAP', x0 + 12, y0 + 14);
}

// --- countdown, flashes, results ----------------------------------------------

function renderCountdown(ctx, race) {
  const light = countdownLight(race);
  const cx = CANVAS_WIDTH / 2;
  const cy = 150;
  ctx.save();
  ctx.fillStyle = 'rgba(12,14,28,0.72)';
  ctx.beginPath();
  ctx.roundRect(cx - 150, cy - 44, 300, 88, 12);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const lx = cx - 90 + i * 90;
    const step = Math.floor(race.countdown / COUNTDOWN_STEP_SECONDS);
    const lit = step === i;
    const isGo = light === 'GO';
    ctx.fillStyle = isGo ? '#37d67a' : lit ? '#ff3b30' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(lx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(light === 'GO' ? 'GO!' : `START IN ${light}`, cx, cy + 78);
  ctx.restore();
}

function renderLapFlash(ctx, race) {
  const a = Math.min(1, race.lapFlash);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = '#ffcf3f';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(race.lapFlashText, CANVAS_WIDTH / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const last = race.player.lapTimes[race.player.lapTimes.length - 1];
  if (last !== undefined) ctx.fillText(`LAP TIME ${formatLapTime(last)}`, CANVAS_WIDTH / 2, 340);
  ctx.restore();
}

function renderResults(ctx, race) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,24,0.55)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const w = 620;
  const h = 452;
  const x0 = (CANVAS_WIDTH - w) / 2;
  const y0 = (CANVAS_HEIGHT - h) / 2;
  panel(ctx, x0, y0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf3f';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('RACE COMPLETE', CANVAS_WIDTH / 2, y0 + 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`You finished P${race.player.position} — ${race.player.model.name}`, CANVAS_WIDTH / 2, y0 + 94);
  const rows = race.results ?? [];
  let y = y0 + 136;
  ctx.font = '19px system-ui, sans-serif';
  for (const row of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = row.isPlayer ? '#ffcf3f' : '#ffffff';
    ctx.fillText(`P${row.position}`, x0 + 36, y);
    ctx.fillStyle = row.color;
    ctx.fillRect(x0 + 88, y - 13, 14, 14);
    ctx.fillStyle = row.isPlayer ? '#ffcf3f' : '#ffffff';
    ctx.fillText(`${row.name}  ·  ${row.model}`, x0 + 114, y);
    ctx.textAlign = 'right';
    ctx.fillText(row.totalTime ? formatLapTime(row.totalTime) : `LAP ${row.laps}/${TOTAL_LAPS}`, x0 + w - 36, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`best lap ${formatLapTime(row.bestLap)}`, x0 + 114, y + 20);
    ctx.font = '19px system-ui, sans-serif';
    y += 44;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to race again  ·  T for car select', CANVAS_WIDTH / 2, y0 + h - 22);
  ctx.restore();
}

// --- title screen --------------------------------------------------------------

export function titleLayout() {
  const cardW = 300;
  const cardH = 250;
  const gap = 40;
  const totalW = cardW * 3 + gap * 2;
  const x0 = (CANVAS_WIDTH - totalW) / 2;
  const y0 = 330;
  const cards = CAR_ORDER.map((id, i) => ({
    id,
    x: x0 + i * (cardW + gap),
    y: y0,
    w: cardW,
    h: cardH,
  }));
  return {
    cards,
    startButton: { x: CANVAS_WIDTH / 2 - 150, y: y0 + cardH + 30, w: 300, h: 56 },
  };
}

function renderTitleScreen(ctx, race) {
  // Sunset backdrop: the whole circuit from above, dimmed.
  const track = race.track;
  const b = track.bounds;
  const s = Math.min((CANVAS_WIDTH - 120) / (b.maxX - b.minX), (560) / (b.maxY - b.minY));
  const ox = (CANVAS_WIDTH - (b.maxX - b.minX) * s) / 2;
  const oy = 210;
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.5, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.translate(ox, oy);
  ctx.scale(s, s);
  ctx.translate(-b.minX, -b.minY);
  const miniRace = { ...race, camera: { x: 0, y: 0, zoom: 1 } };
  renderWorld(ctx, miniRace);
  renderTrack(ctx, miniRace);
  ctx.restore();
  ctx.fillStyle = 'rgba(20,12,40,0.45)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Title.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('EMBER COAST', CANVAS_WIDTH / 2, 108);
  ctx.fillStyle = '#ffcf3f';
  ctx.fillText('GRAND PRIX', CANVAS_WIDTH / 2, 182);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText('A sunset cliff circuit  ·  3 laps  ·  6 cars  ·  brake early, drift the hairpin', CANVAS_WIDTH / 2, 222);

  // Car select cards.
  const layout = titleLayout();
  for (const card of layout.cards) {
    const model = CAR_MODELS[card.id];
    const selected = race.selectedModelId === card.id;
    ctx.fillStyle = selected ? 'rgba(255,207,63,0.16)' : 'rgba(12,14,28,0.72)';
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffcf3f' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    // Car silhouette, large.
    const demoCar = {
      x: card.x + card.w / 2, y: card.y + 74, angle: 0, model, index: 0,
    };
    drawCarBodyScaled(ctx, demoCar, 2.1);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(model.name, card.x + card.w / 2, card.y + 150);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(model.tagline, card.x + card.w / 2, card.y + 178);
    // Stat bars: top speed / grip / drift.
    const stats = [
      ['TOP SPEED', model.topSpeed / 400],
      ['GRIP', model.grip],
      ['DRIFT', model.drift],
    ];
    let sy = card.y + 192;
    ctx.textAlign = 'left';
    for (const [label, frac] of stats) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(label, card.x + 22, sy);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(card.x + 108, sy - 9, 150, 8);
      ctx.fillStyle = model.color;
      ctx.fillRect(card.x + 108, sy - 9, 150 * frac, 8);
      sy += 16;
    }
    ctx.textAlign = 'center';
    if (selected) {
      ctx.fillStyle = '#ffcf3f';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('✓ SELECTED — press ENTER to race', card.x + card.w / 2, card.y + card.h - 12);
    }
  }

  // Start button and controls.
  const btn = layout.startButton;
  ctx.fillStyle = '#ffcf3f';
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 10);
  ctx.fill();
  ctx.fillStyle = '#1a1206';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('START RACE', CANVAS_WIDTH / 2, btn.y + 37);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Click a car to pick it  ·  1 / 2 / 3 to select  ·  Arrows or WASD to drive  ·  Space to drift', CANVAS_WIDTH / 2, btn.y + 88);
}

function drawCarBodyScaled(ctx, car, scale) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.scale(scale, scale);
  const fake = { ...car, x: 0, y: 0 };
  drawCarBody(ctx, fake);
  ctx.restore();
}

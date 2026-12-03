// Bootstrap for Ember Coast Grand Prix: canvas setup, the game loop, shot
// mode for deterministic screenshots, and the wiring between input, audio
// and the race. The game itself lives in the other src/ files.
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { attachInput, consumeTitleClicks, createInput, drivingControl } from './input.js';
import { renderRace } from './render.js';
import { buildShotRace } from './shots.js';
import { createRace, restartRace, startCountdown, stepRace } from './state.js';
import { beep, createAudio, ensureAudio, toggleMute, updateRaceAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const input = createInput();
const audio = createAudio();
let race;

function rebuildRace(selectedModelId) {
  race = createRace(selectedModelId, seed);
  window.__race = race;
}

if (shotName) {
  // Deterministic screenshot mode: build the staged race and render one
  // frame. No animation loop, no audio, no wall clock.
  const shotRace = buildShotRace(shotName, seed);
  if (shotRace) {
    race = shotRace;
    window.__race = race;
    renderRace(ctx, race);
    document.title = `Ember Coast Grand Prix — shot ${shotName}`;
  } else {
    rebuildRace('comet');
    renderRace(ctx, race);
  }
} else {
  rebuildRace('comet');
  attachInput(canvas, input, {
    onSelectCar: (id) => {
      ensureAudio(audio);
      rebuildRace(id);
    },
    onStartRace: () => {
      ensureAudio(audio);
      if (race.phase === 'title') startCountdown(race);
    },
    onRestart: () => {
      ensureAudio(audio);
      const next = restartRace(race);
      race = next;
      window.__race = race;
      startCountdown(race);
    },
    onTitle: () => {
      rebuildRace(race.selectedModelId);
    },
    onMute: () => {
      toggleMute(audio);
    },
  });

  // The game loop: fixed steps, so the race plays the same at any frame rate.
  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;
  let lastCountdownLight = null;
  let lastLap = 1;

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (race.phase === 'title') {
        consumeTitleClicks(input, race, {
          onSelectCar: (id) => rebuildRace(id),
          onStartRace: () => startCountdown(race),
        });
      } else if (race.phase === 'countdown' || race.phase === 'racing') {
        stepRace(race, drivingControl(input), STEP);
      }
    }
    input.clicks.length = 0;
    // Countdown beeps and the lap chime.
    const light = race.phase === 'countdown' ? Math.floor(race.countdown / 0.8) : null;
    if (light !== null && light !== lastCountdownLight) {
      lastCountdownLight = light;
      beep(audio, light >= 3 ? 880 : 440, 0.18, 0.2);
    }
    if (race.player.lap !== lastLap) {
      lastLap = race.player.lap;
      beep(audio, 660, 0.3, 0.2);
    }
    updateRaceAudio(audio, race);
    renderRace(ctx, race);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

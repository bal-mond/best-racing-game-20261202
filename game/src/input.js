// Keyboard and mouse input for Ember Coast Grand Prix.
// Keys feed the physics every frame; clicks pick cars and start the race.
import { CAR_ORDER } from './config.js';
import { titleLayout } from './render.js';

// Keys held down right now, by code.
export function createInput() {
  return {
    keys: new Set(),
    // Clicks queued since the last frame, in canvas coordinates.
    clicks: [],
  };
}

// Read the current driving control from the held keys.
export function drivingControl(input) {
  const k = input.keys;
  const up = k.has('ArrowUp') || k.has('KeyW');
  const down = k.has('ArrowDown') || k.has('KeyS');
  const left = k.has('ArrowLeft') || k.has('KeyA');
  const right = k.has('ArrowRight') || k.has('KeyD');
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    handbrake: k.has('Space'),
  };
}

// Attach listeners to the window and the canvas. `hooks` is called by main.js:
// onSelectCar(id), onStartRace(), onRestart(), onTitle(), onMute().
export function attachInput(canvas, input, hooks) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'Enter' && hooks.onStartRace) hooks.onStartRace();
    if (event.code === 'KeyR' && hooks.onRestart) hooks.onRestart();
    if (event.code === 'KeyT' && hooks.onTitle) hooks.onTitle();
    if (event.code === 'KeyM' && hooks.onMute) hooks.onMute();
    if (event.code === 'Digit1' && hooks.onSelectCar) hooks.onSelectCar(CAR_ORDER[0]);
    if (event.code === 'Digit2' && hooks.onSelectCar) hooks.onSelectCar(CAR_ORDER[1]);
    if (event.code === 'Digit3' && hooks.onSelectCar) hooks.onSelectCar(CAR_ORDER[2]);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    input.clicks.push({ x, y });
  });
}

// Handle queued clicks for the title screen: car cards and the start button.
export function consumeTitleClicks(input, race, hooks) {
  if (input.clicks.length === 0) return;
  const layout = titleLayout();
  for (const click of input.clicks) {
    for (const card of layout.cards) {
      if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) {
        hooks.onSelectCar(card.id);
      }
    }
    const b = layout.startButton;
    if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
      hooks.onStartRace();
    }
  }
  input.clicks.length = 0;
}

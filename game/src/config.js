// Static settings for Ember Coast Grand Prix: canvas, race and camera.
// Nothing here changes during a race; the moving parts live in state.js.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

// Race format: 3 laps, 6 cars on the grid (the player plus 5 rivals).
export const TOTAL_LAPS = 3;
export const FIELD_SIZE = 6;

// World units are pixels on the track map; the camera scales them to screen.
export const TRACK_HALF_WIDTH = 56;
export const RUNOFF_WIDTH = 96;

// Camera: base zoom at rest, zoomed out at top speed so speed reads in frame.
export const CAMERA_BASE_ZOOM = 0.92;
export const CAMERA_SPEED_ZOOM = 0.62;

// How many px/s of car speed one km/h on the speedometer stands for.
export const KMH_PER_PX_PER_S = 0.55;

// Countdown lights: one light per step, then GO.
export const COUNTDOWN_STEPS = ['3', '2', '1', 'GO'];
export const COUNTDOWN_STEP_SECONDS = 0.8;

// Sunset palette for the coast: sky, sea, sand and asphalt.
export const PALETTE = {
  skyTop: '#2b1a4e',
  skyMid: '#c94b6d',
  skyLow: '#ff9a5c',
  sea: '#1d5f7a',
  seaDeep: '#144a61',
  sand: '#e8c98a',
  cliff: '#8a5a44',
  grass: '#4d7a3a',
  grassDark: '#3c6330',
  asphalt: '#3a3a44',
  asphaltEdge: '#f2f2e8',
  kerbRed: '#d93a3a',
  kerbWhite: '#f5f5ee',
  gravel: '#c9a86a',
};

// The three selectable cars, keyed by id. Handling differs for real:
// top speed, acceleration, grip and how loose the rear end is.
export const CAR_MODELS = {
  comet: {
    id: 'comet',
    name: 'Comet GT',
    tagline: 'Balanced all-rounder',
    color: '#ff7a1a',
    dark: '#b34d00',
    topSpeed: 360,
    accel: 240,
    grip: 0.86,
    drift: 0.55,
    body: 'coupe',
  },
  fox: {
    id: 'fox',
    name: 'Dune Fox',
    tagline: 'High grip, lower top speed',
    color: '#18b5a6',
    dark: '#0d6e66',
    topSpeed: 330,
    accel: 265,
    grip: 0.97,
    drift: 0.3,
    body: 'hatch',
  },
  falcon: {
    id: 'falcon',
    name: 'Storm Falcon',
    tagline: 'Fastest top speed, loose rear',
    color: '#8a5cf6',
    dark: '#5a34b8',
    topSpeed: 400,
    accel: 225,
    grip: 0.74,
    drift: 0.9,
    body: 'wing',
  },
};

export const CAR_ORDER = ['comet', 'fox', 'falcon'];

// Rival driver names, original, one per grid slot.
export const RIVAL_NAMES = ['Marina Vale', 'Kip Dune', 'Sable Rook', 'Tessa Wren', 'Odo Marsh'];

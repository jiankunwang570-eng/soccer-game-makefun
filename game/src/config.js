// Neon Strikers — tuning constants. One place for every number the world
// and the renderer agree on, so a balance change never needs a hunt.
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;

export const FIELD = {
  width: 960,
  height: 600,
  margin: 46,
  goalWidth: 150,
  goalDepth: 26,
  lineWidth: 3,
};

export const BALL = {
  radius: 9,
  friction: 0.995,
  maxSpeed: 780,
  kickSpeed: 520,
  passSpeed: 430,
  shootSpeed: 820,
  captureRadius: 26,
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 330,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 20,
  kickCooldown: 0.28,
};

export const TEAMS = [
  {
    id: 0,
    name: 'Crimson Comets',
    short: 'CRI',
    shirt: '#e5484d',
    trim: '#ffffff',
    socks: '#7f1d1d',
    attackX: 1,
  },
  {
    id: 1,
    name: 'Azure Arrows',
    short: 'AZU',
    shirt: '#2f6fed',
    trim: '#dbeafe',
    socks: '#1e3a8a',
    attackX: -1,
  },
];

// Home spots for a 5-a-side side, as fractions of the field. The keeper
// stays on the goal line; the rest spread in a 1-2-1 shape.
export const FORMATION = [
  { x: 0.06, y: 0.5, keeper: true },
  { x: 0.3, y: 0.24 },
  { x: 0.3, y: 0.76 },
  { x: 0.52, y: 0.38 },
  { x: 0.52, y: 0.62 },
];

export const BEST_KEY = 'neon-strikers-best';
export const SHOT_NAMES = ['start', 'play', 'goal', 'end'];

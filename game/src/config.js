// Shared constants for Sunset League Soccer: pitch geometry, ball and player
// physics, match timing, and the two original clubs. One place for every
// number the world, the AI and the renderer agree on.

export const VIEW = { width: 1280, height: 720 };

export const HUD = { height: 56 };

export const PITCH = { x: 30, y: 96, width: 1220, height: 592 };

export const GOAL = { mouth: 150, depth: 26 };

export const BALL = {
  radius: 8,
  // Exponential damping per second: a rolling ball loses ~45% of its speed a second.
  damping: 0.55,
  wallBounce: 0.62,
  maxSpeed: 920,
};

export const PLAYER = {
  radius: 13,
  speed: 245,
  sprintSpeed: 335,
  // How close the ball must be before a player can strike it.
  kickReach: 24,
  kickCooldown: 0.28,
  // A slow ball near a moving player's feet is dribbled along with them.
  dribbleRadius: 22,
  dribbleSpeed: 170,
  staminaDrain: 22,
  staminaRegen: 11,
};

export const MATCH = {
  // Real seconds for a full 90-minute match clock (two 45-minute halves).
  seconds: 150,
  goalCelebration: 2.6,
};

// The two original clubs. Azure Coast (blue) attacks the right-hand goal;
// Ember Ridge (red) attacks the left-hand goal.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'Azure Coast',
    short: 'AZU',
    colour: '#2563eb',
    trim: '#bfdbfe',
    numberColour: '#ffffff',
    attack: 1,
  },
  away: {
    key: 'away',
    name: 'Ember Ridge',
    short: 'EMB',
    colour: '#dc2626',
    trim: '#fecaca',
    numberColour: '#ffffff',
    attack: -1,
  },
};

// Formation anchors as fractions of the pitch, measured from the team's own
// goal line (x) and the top touchline (y): goalkeeper, two defenders, two
// midfielders, one striker. Six players a side, 6v6.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.22, y: 0.27 },
  { role: 'DF', x: 0.22, y: 0.73 },
  { role: 'MF', x: 0.46, y: 0.3 },
  { role: 'MF', x: 0.46, y: 0.7 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export const STEP = 1 / 60;

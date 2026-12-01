// NEON BREACH — tuning constants. One place for every number the game
// balances on, so a wave or a power-up can be retuned without touching logic.
export const FIELD = { width: 960, height: 640 };
export const HUD_HEIGHT = 64;
export const STEP = 1 / 120; // fixed simulation step, seconds

export const PADDLE = {
  width: 112,
  height: 14,
  y: 596,
  speed: 620, // px per second, keyboard
  wideWidth: 168,
  wideSeconds: 12,
};

export const BALL = {
  radius: 7,
  baseSpeed: 340,
  speedPerWave: 26,
  maxSpeed: 640,
  launchAngle: -Math.PI / 3,
};

export const BRICK = {
  cols: 10,
  rows: 6,
  width: 84,
  height: 24,
  gap: 6,
  top: 118,
  left: 30,
  // Points by row band: top rows are safe, bottom rows pay for the risk.
  rowPoints: [50, 50, 80, 80, 120, 120],
  dangerRows: 2, // bottom rows pay double and glow red
};

export const POWERUP = {
  dropChance: 0.16,
  fallSpeed: 150,
  kinds: ['WIDE', 'MULTI', 'LASER', 'SLOW', 'LIFE'],
  laserSeconds: 10,
  slowSeconds: 8,
};

export const GAME = {
  startLives: 3,
  maxLives: 5,
  waveClearBonus: 500,
  lifeBonusEvery: 10000, // score points per bonus life
  comboCap: 5,
  serveSeconds: 1.2, // ball sits on the paddle after a serve
};

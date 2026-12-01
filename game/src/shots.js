// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by an autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { FIELD, PADDLE, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/**
 * Where the ball will cross the paddle line, bouncing off the side walls
 * (ignoring bricks), or null when no served ball is heading down.
 */
function predictLandingX(world) {
  const ball = world.balls.find((b) => b.served && b.vy > 0);
  if (!ball) return null;
  let x = ball.x;
  let y = ball.y;
  let vx = ball.vx;
  const vy = ball.vy;
  const targetY = PADDLE.y - 7;
  for (let steps = 0; steps < 600; steps += 1) {
    const dt = SAMPLE;
    x += vx * dt;
    y += vy * dt;
    if (x < 7) { x = 14 - x; vx = Math.abs(vx); }
    if (x > FIELD.width - 7) { x = 2 * (FIELD.width - 7) - x; vx = -Math.abs(vx); }
    if (y >= targetY) return x;
  }
  return x;
}

/**
 * Autopilot: steer the paddle under the predicted landing spot. `skill` 1
 * tracks it exactly; lower skill lags and misjudges, so the end scene's
 * pilot is caught out once the balls speed up, as a hurried player is.
 */
function autopilot(world, skill) {
  const target = predictLandingX(world);
  if (target === null) {
    const centre = world.paddle.x + world.paddle.width / 2;
    return Math.abs(FIELD.width / 2 - centre) < 12 ? 0 : (FIELD.width / 2 > centre ? 1 : -1);
  }
  const aim = target + (1 - skill) * 90 * Math.sin(world.time * 2.3);
  const centre = world.paddle.x + world.paddle.width / 2;
  const dead = skill >= 1 ? 4 : 16;
  if (aim > centre + dead) return 1;
  if (aim < centre - dead) return -1;
  return 0;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  world.screen = SCREEN_PLAY;
  world.banner = '';
  if (name !== 'play' && name !== 'end') {
    // Title screen over a fresh, untouched wall: score 000000, 3 lives.
    world.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const skill = name === 'end' ? 0.12 : 1;
  // Play scene: start on wave 2 with a head start, so the frame shows a
  // mid-game wall, a combo and falling capsules instead of a fresh wall.
  if (name === 'play') {
    world.wave = 2;
    world.buildWave(2);
    world.score = 1840;
    world.combo = 6;
    world.multiplier = 2;
  }
  for (let i = 0; i < limit / STEP; i += 1) {
    const dir = autopilot(world, skill);
    const fire = world.laserUntil > world.time && i % 36 === 0;
    world.step(STEP, dir, null, fire);
    if (world.screen === SCREEN_OVER) break;
    // Keep the play scene inside one wave: stop once the wall is nearly gone.
    if (name === 'play' && world.bricks.filter((b) => b.alive).length <= 8) break;
  }
  // The end scene must end at the game-over screen: a hopeless pilot that
  // only drifts to the centre will always be caught out eventually.
  if (name === 'end' && world.screen !== SCREEN_OVER) {
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world, 0), null, false);
      if (world.screen === SCREEN_OVER) break;
    }
  }
  if (world.screen === SCREEN_OVER) return { screen: SCREEN_OVER };
  return { screen: SCREEN_PLAY };
}

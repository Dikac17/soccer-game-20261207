// The deterministic screenshot scenes behind ?shot=start|play|goal|end.
// Each one plays the real rules forward from a fresh world with both teams
// on autopilot (demo mode), so the frame is what a short game really looks
// like and the same seed always gives the same frame.

import { GOAL, MATCH, PITCH, PLAYER, STEP } from './config.js';
import { kickBall } from './physics.js';

/** Step the demo world until `done(world)` is true or `maxSteps` pass. */
function runDemo(world, maxSteps, done) {
  world.demo = true;
  for (let i = 0; i < maxSteps; i += 1) {
    world.step(STEP, null);
    if (done && done(world)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the display time the renderer
 * should freeze on (a fixed number, so the captured frame never moves).
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.startMatch();
    // Play until the first shot on goal flies, so the frame catches a live
    // attack; fall back to a plain mid-match frame if none comes.
    runDemo(world, Math.floor(45 / STEP), (w) => w.shotCount > 0);
    return 1.2;
  }
  if (name === 'goal') {
    world.startMatch();
    // A real set piece: the home striker, ball at his feet on the edge of
    // the box, the keeper drawn to the near post — then a driven finish to
    // the far corner, played forward through the physics until it crosses
    // the line. The scoreboard reads 1-0 and the GOAL banner is up.
    const striker = world.home[5];
    striker.x = PITCH.x + PITCH.width - 210;
    striker.y = PITCH.y + PITCH.height / 2 - 40;
    const keeper = world.away[0];
    keeper.y = PITCH.y + (PITCH.height - GOAL.mouth) / 2 + 24;
    world.ball.x = striker.x + PLAYER.radius + 10;
    world.ball.y = striker.y;
    world.ball.vx = 0;
    world.ball.vy = 0;
    const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
    kickBall(world.ball, striker.x, striker.y, PITCH.x + PITCH.width, mouthTop + GOAL.mouth - 16, 860);
    world.demo = true;
    for (let i = 0; i < Math.floor(3 / STEP); i += 1) {
      world.step(STEP, null);
      if (world.phase === 'goal') break;
    }
    // Hold the celebration part-way through so the banner is fully up.
    world.celebration = MATCH.goalCelebration - 0.9;
    return 1.2;
  }
  if (name === 'end') {
    world.startMatch();
    // A full match: goal celebrations eat steps without advancing the
    // clock, so run until full time itself, with a generous step cap.
    runDemo(world, 40000, (w) => w.phase === 'fulltime');
    return 1.2;
  }
  // start: the title screen over the kick-off formation.
  return 0;
}

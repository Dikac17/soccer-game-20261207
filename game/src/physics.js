// Ball and player movement: friction, wall bounces, kicks, dribbling and
// soft body separation. Pure functions over positions and velocities, so the
// world can step them at a fixed rate and stay deterministic.

import { BALL, GOAL, PITCH, PLAYER } from './config.js';

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Move the ball one step: roll with friction, bounce off the touchlines, and off the goal line outside the mouth. */
export function stepBall(ball, dt) {
  const damp = Math.exp(-BALL.damping * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const top = PITCH.y + BALL.radius;
  const bottom = PITCH.y + PITCH.height - BALL.radius;
  const left = PITCH.x + BALL.radius;
  const right = PITCH.x + PITCH.width - BALL.radius;
  let bounced = false;
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
    bounced = true;
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
    bounced = true;
  }
  const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const mouthBottom = mouthTop + GOAL.mouth;
  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;
  if (!inMouth) {
    if (ball.x < left) {
      ball.x = left;
      ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
      bounced = true;
    } else if (ball.x > right) {
      ball.x = right;
      ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
      bounced = true;
    }
  } else {
    // Inside the mouth the ball may cross the line into the net: the net's
    // back and sides stop it there so it never leaves the goal.
    const netBackLeft = PITCH.x - GOAL.depth + BALL.radius;
    const netBackRight = PITCH.x + PITCH.width + GOAL.depth - BALL.radius;
    if (ball.x < netBackLeft) {
      ball.x = netBackLeft;
      ball.vx = Math.abs(ball.vx) * 0.3;
    } else if (ball.x > netBackRight) {
      ball.x = netBackRight;
      ball.vx = -Math.abs(ball.vx) * 0.3;
    }
    if (ball.x < PITCH.x || ball.x > PITCH.x + PITCH.width) {
      if (ball.y < mouthTop + BALL.radius) {
        ball.y = mouthTop + BALL.radius;
        ball.vy = Math.abs(ball.vy) * 0.4;
      } else if (ball.y > mouthBottom - BALL.radius) {
        ball.y = mouthBottom - BALL.radius;
        ball.vy = -Math.abs(ball.vy) * 0.4;
      }
    }
  }
  return bounced;
}

/**
 * Which goal, if any, the ball has crossed: 'home' when it crosses the
 * right-hand line (Azure Coast attack that way), 'away' when it crosses
 * the left-hand line. A goal counts the moment the ball wholly crosses
 * the line inside the mouth, as in real football.
 */
export function goalScored(ball) {
  const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const mouthBottom = mouthTop + GOAL.mouth;
  if (ball.y <= mouthTop || ball.y >= mouthBottom) return null;
  if (ball.x < PITCH.x - BALL.radius) return 'away';
  if (ball.x > PITCH.x + PITCH.width + BALL.radius) return 'home';
  return null;
}

/** Strike the ball from (fromX, fromY) toward (toX, toY) at the given speed. */
export function kickBall(ball, fromX, fromY, toX, toY, speed) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.x = fromX + Math.cos(angle) * (PLAYER.radius + BALL.radius + 1);
  ball.y = fromY + Math.sin(angle) * (PLAYER.radius + BALL.radius + 1);
}

/** Move a player toward a unit direction, spending stamina while sprinting. */
export function stepPlayer(player, mx, my, sprint, dt) {
  const length = Math.hypot(mx, my);
  const nx = length > 0 ? mx / length : 0;
  const ny = length > 0 ? my / length : 0;
  const canSprint = sprint && player.stamina > 12;
  const speed = canSprint ? PLAYER.sprintSpeed : PLAYER.speed;
  player.vx = nx * speed;
  player.vy = ny * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
  player.y = clamp(player.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  if (canSprint && length > 0) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * dt);
  return canSprint && length > 0;
}

/** A slow ball at its carrier's feet is dribbled along with them. */
export function dribble(ball, player) {
  const speed = Math.hypot(ball.vx, ball.vy);
  const d = distance(ball.x, ball.y, player.x, player.y);
  if (d > PLAYER.dribbleRadius || speed > PLAYER.dribbleSpeed) return false;
  const moving = Math.hypot(player.vx, player.vy);
  if (moving < 10) return false;
  const blend = 0.22;
  ball.vx = ball.vx * (1 - blend) + player.vx * blend;
  ball.vy = ball.vy * (1 - blend) + player.vy * blend;
  return true;
}

/** Push overlapping players apart so the pack never stacks on one spot. */
export function separate(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

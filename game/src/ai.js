// Team AI: positioning, pressing, passing, shooting and goalkeeping. Every
// decision comes from the seeded generator, so the same seed replays the
// same match. The human's team uses this too for every player except the
// one under the keyboard, and in demo mode for all of them.

import { GOAL, PITCH, PLAYER } from './config.js';
import { clamp, distance } from './physics.js';

function goalCentre(attack) {
  return {
    x: attack === 1 ? PITCH.x + PITCH.width : PITCH.x,
    y: PITCH.y + PITCH.height / 2,
  };
}

function nearestTo(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = distance(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, distance: bestD };
}

/** The most open team-mate ahead of the ball: room from the nearest foe plus progress up the pitch. */
function bestPassTarget(player, mates, foes, attack, random) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    if (mate === player) continue;
    const foe = nearestTo(foes, mate.x, mate.y);
    const openness = foe.distance;
    const forward = (mate.x - player.x) * attack;
    const score = openness * 1.4 + forward * 0.9 + random() * 60;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** The goal corner farthest from the keeper, with a little seeded error — and sometimes a wild miss. */
function shootTarget(player, goal, keeper, random) {
  const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const mouthBottom = mouthTop + GOAL.mouth;
  const farCorner = keeper.y > goal.y ? mouthTop + 16 : mouthBottom - 16;
  // One shot in six is dragged wide of the post altogether.
  if (random() < 0.16) {
    const wide = keeper.y > goal.y ? mouthBottom + 26 + random() * 20 : mouthTop - 26 - random() * 20;
    return { x: goal.x, y: wide };
  }
  return {
    x: goal.x,
    y: clamp(farCorner + (random() - 0.5) * 26, mouthTop + 10, mouthBottom - 10),
  };
}

/**
 * Decide one AI player's move for this step. Returns { mx, my, sprint, action }:
 * a unit-ish move direction, whether to sprint, and a kick action or null.
 * `ctx` carries the ball, both teams, the team's attack direction and the rng.
 */
export function decide(player, ctx) {
  const { ball, mates, foes, attack, random } = ctx;
  const goal = goalCentre(attack);
  const ownGoal = goalCentre(-attack);
  const keeper = foes.find((p) => p.role === 'GK');
  const ballD = distance(player.x, player.y, ball.x, ball.y);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const holder = nearestTo([...mates, ...foes], ball.x, ball.y);
  const weHaveIt = holder.player && holder.player.team === player.team && holder.distance < PLAYER.kickReach + 6;
  const iHaveIt = player.hasBall;
  const mateHasIt = weHaveIt && !iHaveIt;
  const loose = ballSpeed < 60 && holder.distance > PLAYER.kickReach + 6;

  // --- Goalkeeper: hold the line on the ball's side, rush a loose ball in the box, parry a fast shot. ---
  if (player.role === 'GK') {
    const boxDepth = 130;
    const inMyBox = Math.abs(ball.x - ownGoal.x) < boxDepth && Math.abs(ball.y - ownGoal.y) < 190;
    // A parry: a fast ball within reach is pushed away upfield.
    if (ballSpeed > 300 && ballD < 46 && player.kickTimer <= 0) {
      return { mx: 0, my: 0, sprint: false, action: { kind: 'clear', tx: goal.x, ty: goal.y + (random() - 0.5) * 260, power: 720 } };
    }
    if (loose && inMyBox && ballD < 170) {
      return { mx: ball.x - player.x, my: ball.y - player.y, sprint: true, action: ballD < PLAYER.kickReach ? { kind: 'clear', tx: goal.x, ty: goal.y + (random() - 0.5) * 200, power: 760 } : null };
    }
    const gx = ownGoal.x + attack * 34;
    // Stay between the ball and the middle of the goal, not glued to the
    // ball's line: the far corner stays within a dive.
    const gy = clamp(ownGoal.y + (ball.y - ownGoal.y) * 0.5, ownGoal.y - 70, ownGoal.y + 70);
    const danger = Math.abs(ball.x - ownGoal.x) < 420;
    return { mx: gx - player.x, my: gy - player.y, sprint: danger, action: null };
  }

  // --- With the ball: dribble up the pitch, pass under pressure, shoot in range. ---
  if (iHaveIt) {
    const goalD = distance(player.x, player.y, goal.x, goal.y);
    const presser = nearestTo(foes, player.x, player.y);
    if (goalD < 280 && player.kickTimer <= 0) {
      const target = shootTarget(player, goal, keeper, random);
      return { mx: 0, my: 0, sprint: false, action: { kind: 'shoot', tx: target.x, ty: target.y, power: 700 + random() * 50 } };
    }
    if (presser.distance < 42 && player.kickTimer <= 0) {
      const target = bestPassTarget(player, mates, foes, attack, random);
      if (target) return { mx: 0, my: 0, sprint: false, action: { kind: 'pass', tx: target.x, ty: target.y, power: 520 } };
    }
    // Dribble toward goal, veering away from the nearest defender.
    let mx = (goal.x - player.x) * 0.9;
    let my = (goal.y - player.y) * 0.55 + (player.y < PITCH.y + PITCH.height / 2 ? -40 : 40) * 0.2;
    if (presser.distance < 70) {
      mx += (player.x - presser.player.x) * 1.2;
      my += (player.y - presser.player.y) * 1.2;
    }
    return { mx, my, sprint: goalD > 200, action: null };
  }

  // --- A team-mate has it: offer a lane, strikers run in behind. ---
  if (mateHasIt) {
    const shift = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.22;
    let tx = player.homeX + shift * (player.role === 'FW' ? 1.6 : 1);
    let ty = player.homeY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.18;
    if (player.role === 'FW') tx = clamp(tx + attack * 120, PITCH.x + 60, PITCH.x + PITCH.width - 60);
    return { mx: tx - player.x, my: ty - player.y, sprint: false, action: null };
  }

  // --- Defending or chasing a loose ball: the nearest outfielder hunts it, the rest hold shape. ---
  const chaser = nearestTo(mates.filter((m) => m.role !== 'GK'), ball.x, ball.y);
  if (chaser.player === player || loose) {
    // Cut off the ball's path, not where it is now.
    const ix = ball.x + ball.vx * 0.25;
    const iy = ball.y + ball.vy * 0.25;
    const action = ballD < PLAYER.kickReach + 6 && player.kickTimer <= 0
      ? { kind: 'clear', tx: goal.x, ty: goal.y + (random() - 0.5) * 260, power: 700 }
      : null;
    return { mx: ix - player.x, my: iy - player.y, sprint: true, action };
  }
  const shift = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.3;
  const tx = player.homeX + shift;
  const ty = player.homeY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.22;
  return { mx: tx - player.x, my: ty - player.y, sprint: false, action: null };
}

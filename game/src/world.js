// The match itself: state machine (title, play, goal celebration, full
// time), the clock, kick-offs, scoring and the human's active player. It
// steps at a fixed 60 Hz so a seeded match replays exactly.

import { GOAL, MATCH, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { createRandom } from './random.js';
import { buildSquads } from './teams.js';
import { decide } from './ai.js';
import { clamp, distance, dribble, goalScored, kickBall, separate, stepBall, stepPlayer } from './physics.js';

export function createWorld(seed = 1) {
  const rng = createRandom(seed);
  const squads = buildSquads();
  const world = {
    seed,
    rng,
    home: squads.home,
    away: squads.away,
    ball: { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2, vx: 0, vy: 0 },
    score: { home: 0, away: 0 },
    clock: 0,
    phase: 'title',
    paused: false,
    demo: false,
    celebration: 0,
    scorer: null,
    goalMessage: '',
    crowd: 0,
    active: squads.home[5],
    kickoffTeam: 'home',
    events: [],
    shotCount: 0,
    shotsByTeam: { home: 0, away: 0 },
    lastKick: null,
    halfAnnounced: false,
  };

  function allPlayers() {
    return [...world.home, ...world.away];
  }

  function nearestPlayer(players, x, y) {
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

  /** Put both teams on their kick-off spots; `team` kicks off. */
  function kickoff(team) {
    const squads = buildSquads();
    world.home = squads.home;
    world.away = squads.away;
    world.ball = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2, vx: 0, vy: 0 };
    world.kickoffTeam = team;
    world.active = world.home[5];
    world.scorer = null;
    const kicker = team === 'home' ? world.home[5] : world.away[5];
    // The kicker stands on their own side of the ball, behind it relative to the goal they attack.
    kicker.x = PITCH.x + PITCH.width / 2 - 30 * TEAMS[team].attack;
    kicker.y = PITCH.y + PITCH.height / 2;
    world.phase = 'play';
  }

  /** Start a fresh match from the title screen. */
  function startMatch() {
    world.score = { home: 0, away: 0 };
    world.clock = 0;
    world.halfAnnounced = false;
    world.shotCount = 0;
    world.crowd = 0.3;
    kickoff('home');
    world.events.push('whistle');
  }

  /** The match minute (0-90) the scoreboard shows. */
  function matchMinute() {
    return (world.clock / MATCH.seconds) * 90;
  }

  function half() {
    return matchMinute() < 45 ? 1 : 2;
  }

  function clockText() {
    const total = matchMinute();
    const minutes = Math.floor(total);
    const seconds = Math.floor((total - minutes) * 60);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  /** Re-pick the human's active player: nearest home outfielder to the ball, with hysteresis. */
  function updateActive() {
    const outfield = world.home.filter((p) => p.role !== 'GK');
    const near = nearestPlayer(outfield, world.ball.x, world.ball.y);
    const currentD = distance(world.active.x, world.active.y, world.ball.x, world.ball.y);
    if (near.player !== world.active && near.distance < currentD - 40) world.active = near.player;
  }

  function tryKick(player, tx, ty, power, kind = 'kick') {
    if (player.kickTimer > 0) return false;
    // A tackle counts too: a defender closing on the ball can win it from
    // just outside the carrier's reach.
    if (distance(player.x, player.y, world.ball.x, world.ball.y) > PLAYER.kickReach + 8) return false;
    kickBall(world.ball, player.x, player.y, tx, ty, power);
    player.kickTimer = PLAYER.kickCooldown;
    player.hasBall = false;
    world.lastKick = { team: player.team, kind, x: player.x, y: player.y };
    world.events.push('kick');
    return true;
  }

  /** The human's kick: 'shoot' rifles at the far corner, 'pass' feeds a mate near the target. */
  function humanKick(kind) {
    const player = world.active;
    const team = TEAMS[player.team];
    const goal = { x: team.attack === 1 ? PITCH.x + PITCH.width : PITCH.x, y: PITCH.y + PITCH.height / 2 };
    if (kind === 'shoot') {
      const keeper = world.away.find((p) => p.role === 'GK');
      const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
      const corner = keeper.y > goal.y ? mouthTop + 18 : PITCH.y + PITCH.height - (PITCH.height - GOAL.mouth) / 2 - 18;
      if (tryKick(player, goal.x, corner, 830, 'shoot')) {
        world.shotCount += 1;
        world.shotsByTeam[player.team] += 1;
      }
      return;
    }
    const mates = player.team === 'home' ? world.home : world.away;
    let target = null;
    let bestD = 230;
    for (const mate of mates) {
      if (mate === player) continue;
      const d = distance(mate.x, mate.y, world.lastAimX ?? goal.x, world.lastAimY ?? goal.y);
      if (d < bestD) {
        bestD = d;
        target = mate;
      }
    }
    if (target) tryKick(player, target.x, target.y, 540);
    else if (world.lastAimX !== undefined) tryKick(player, world.lastAimX, world.lastAimY, 540);
  }

  function step(dt, human) {
    world.events = [];
    if (world.phase === 'title' || world.phase === 'fulltime' || world.paused) {
      world.crowd = Math.max(0, world.crowd - dt * 0.2);
      return;
    }
    if (world.phase === 'goal') {
      world.celebration -= dt;
      world.crowd = Math.max(world.crowd, 0.9);
      if (world.celebration <= 0) kickoff(world.scorer === 'home' ? 'away' : 'home');
      return;
    }

    world.clock += dt;
    if (!world.halfAnnounced && matchMinute() >= 45) {
      world.halfAnnounced = true;
      world.events.push('whistle');
      world.goalMessage = 'Second half';
    }
    if (world.clock >= MATCH.seconds) {
      world.phase = 'fulltime';
      world.events.push('whistle-long');
      world.crowd = 0.8;
      return;
    }

    // Who has the ball? The nearest player, if close and the ball is tame.
    const ballSpeed = Math.hypot(world.ball.vx, world.ball.vy);
    for (const p of allPlayers()) {
      p.hasBall = false;
      p.kickTimer = Math.max(0, p.kickTimer - dt);
    }
    const holder = nearestPlayer(allPlayers(), world.ball.x, world.ball.y);
    if (holder.distance < PLAYER.kickReach + 6 && ballSpeed < 320) holder.player.hasBall = true;

    // The human drives the active player; everyone else (and everyone in demo) is AI.
    if (!world.demo && human) {
      updateActive();
      const p = world.active;
      stepPlayer(p, human.mx, human.my, human.sprint, dt);
      if (human.kick) humanKick(human.kick);
      if (human.switchPlayer) {
        const outfield = world.home.filter((q) => q.role !== 'GK' && q !== world.active);
        const next = nearestPlayer(outfield, world.ball.x, world.ball.y);
        if (next.player) world.active = next.player;
      }
    }

    // Every player decides from the same snapshot of the step, then all
    // moves apply together: no team gets a fresher read than the other.
    const choices = [];
    for (const teamKey of ['home', 'away']) {
      const mates = world[teamKey];
      const foes = world[teamKey === 'home' ? 'away' : 'home'];
      const attack = TEAMS[teamKey].attack;
      for (const player of mates) {
        if (!world.demo && teamKey === 'home' && player === world.active) continue;
        const ctx = { ball: world.ball, mates, foes, attack, random: rng };
        choices.push({ player, choice: decide(player, ctx), teamKey });
      }
    }
    for (const { player, choice, teamKey } of choices) {
      stepPlayer(player, choice.mx, choice.my, choice.sprint, dt);
      if (choice.action) {
        if (choice.action.kind === 'shoot') {
          world.shotCount += 1;
          world.shotsByTeam[teamKey] += 1;
        }
        tryKick(player, choice.action.tx, choice.action.ty, choice.action.power, choice.action.kind);
      }
    }

    // Dribbling: a slow ball at its carrier's feet travels with them.
    const carrier = allPlayers().find((p) => p.hasBall);
    if (carrier) dribble(world.ball, carrier);
    separate(allPlayers());
    if (stepBall(world.ball, dt)) world.events.push('bounce');

    const scored = goalScored(world.ball);
    if (scored) {
      world.score[scored] += 1;
      world.scorer = scored;
      world.phase = 'goal';
      world.celebration = MATCH.goalCelebration;
      world.crowd = 1;
      world.goalMessage = `${TEAMS[scored].name} score!`;
      world.ball.vx *= 0.05;
      world.ball.vy *= 0.05;
      world.events.push('goal');
      return;
    }
    world.crowd = Math.max(0, world.crowd - dt * 0.25);
  }

  world.kickoff = kickoff;
  world.startMatch = startMatch;
  world.step = step;
  world.matchMinute = matchMinute;
  world.half = half;
  world.clockText = clockText;
  world.humanKick = humanKick;
  world.allPlayers = allPlayers;
  world.nearestPlayer = nearestPlayer;
  world.STEP = STEP;
  return world;
}

/** Clamp helper re-exported for the renderer. */
export { clamp };

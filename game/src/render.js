// Everything the eye sees: the pitch with its markings, the stands and
// their crowd, the two kits, the ball, the scoreboard and the title, goal
// and full-time overlays. All drawing is canvas 2D, no images, so the game
// needs no asset files at all.

import { BALL, GOAL, HUD, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { createRandom } from './random.js';

const CROWD_COLOURS = ['#f8fafc', '#fca5a5', '#fcd34d', '#93c5fd', '#86efac', '#f0abfc', '#fdba74', '#c4b5fd'];
const GRASS_A = '#2f9e44';
const GRASS_B = '#2b8f3e';
const LINE = 'rgba(255,255,255,0.92)';

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function mouth() {
  const top = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  return { top, bottom: top + GOAL.mouth, centre: PITCH.y + PITCH.height / 2 };
}

export function createRenderer(seed = 1) {
  const random = createRandom(seed * 7919 + 13);
  // The crowd lives in the stands: the band under the scoreboard and the
  // side strips. Dots are fixed at build time so the stands never flicker.
  const crowd = [];
  for (let i = 0; i < 520; i += 1) {
    const band = random();
    let x;
    let y;
    if (band < 0.62) {
      x = 8 + random() * (VIEW.width - 16);
      y = HUD.height + 6 + random() * (PITCH.y - HUD.height - 12);
    } else if (band < 0.81) {
      x = 4 + random() * 20;
      y = PITCH.y + random() * PITCH.height;
    } else {
      x = VIEW.width - 24 + random() * 20;
      y = PITCH.y + random() * PITCH.height;
    }
    crowd.push({ x, y, colour: CROWD_COLOURS[Math.floor(random() * CROWD_COLOURS.length)], phase: random() * Math.PI * 2 });
  }

  function drawStands(ctx, time, excitement) {
    ctx.fillStyle = '#17251c';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const dot of crowd) {
      const bounce = excitement > 0.04 ? Math.abs(Math.sin(time * 7 + dot.phase)) * 7 * excitement : 0;
      ctx.fillStyle = dot.colour;
      ctx.fillRect(dot.x, dot.y - bounce, 3, 3);
    }
  }

  function drawPitch(ctx) {
    // Mowing stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? GRASS_A : GRASS_B;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    circle(ctx, PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 0);
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = LINE;
    circle(ctx, PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4);
    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 92, 150, PITCH.height - 184);
      ctx.strokeRect(Math.min(x0, x0 + dir * 58), PITCH.y + 172, 58, PITCH.height - 344);
      ctx.beginPath();
      ctx.arc(x0 + dir * 150, PITCH.y + PITCH.height / 2, 74, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
      ctx.stroke();
      // Penalty spot.
      ctx.fillStyle = LINE;
      circle(ctx, x0 + dir * 108, PITCH.y + PITCH.height / 2, 3.5);
      // Corner arcs.
      ctx.beginPath();
      ctx.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, PITCH.y, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, PITCH.y + PITCH.height, 14, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
      ctx.stroke();
    }
  }

  function drawGoal(ctx, side) {
    const m = mouth();
    const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
    const x1 = side === 0 ? PITCH.x : PITCH.x + PITCH.width + GOAL.depth;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(x0, x1), m.top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let gx = Math.min(x0, x1) + 6; gx < Math.max(x0, x1); gx += 7) {
      ctx.beginPath();
      ctx.moveTo(gx, m.top);
      ctx.lineTo(gx, m.bottom);
      ctx.stroke();
    }
    for (let gy = m.top + 8; gy < m.bottom; gy += 9) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x1), gy);
      ctx.lineTo(Math.max(x0, x1), gy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, m.top);
    ctx.lineTo(x1, m.top);
    ctx.lineTo(x1, m.bottom);
    ctx.lineTo(x0, m.bottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    circle(ctx, x0, m.top, 4);
    circle(ctx, x0, m.bottom, 4);
  }

  function drawPlayer(ctx, player, isActive, time) {
    const team = TEAMS[player.team];
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + PLAYER.radius - 2, PLAYER.radius, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.colour;
    circle(ctx, player.x, player.y, PLAYER.radius);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isActive ? '#fde047' : team.trim;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = team.numberColour;
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    if (player.hasBall) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isActive) {
      const bob = Math.sin(time * 5) * 2;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 16 + bob);
      ctx.lineTo(player.x - 7, player.y - PLAYER.radius - 25 + bob);
      ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 25 + bob);
      ctx.closePath();
      ctx.fill();
      // Stamina bar under the active player.
      const w = 30;
      const x = player.x - w / 2;
      const y = player.y + PLAYER.radius + 7;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 1, y - 1, w + 2, 6);
      ctx.fillStyle = player.stamina > 40 ? '#4ade80' : player.stamina > 15 ? '#facc15' : '#f87171';
      ctx.fillRect(x, y, (w * player.stamina) / 100, 4);
    }
  }

  function drawBall(ctx, ball) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 320) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ball.x - (ball.vx / speed) * 22, ball.y - (ball.vy / speed) * 22);
      ctx.lineTo(ball.x, ball.y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + BALL.radius - 1, BALL.radius, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, ball.x, ball.y, BALL.radius);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    circle(ctx, ball.x, ball.y, 2.6);
    circle(ctx, ball.x - 4.5, ball.y - 3, 1.4);
    circle(ctx, ball.x + 4.5, ball.y - 3, 1.4);
    circle(ctx, ball.x, ball.y + 4.5, 1.4);
  }

  function drawScoreboard(ctx, world) {
    const w = 430;
    const x = (VIEW.width - w) / 2;
    const y = 6;
    ctx.fillStyle = 'rgba(10,16,12,0.88)';
    ctx.fillRect(x, y, w, 44);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 43);
    ctx.textBaseline = 'middle';
    // Home chip.
    ctx.fillStyle = TEAMS.home.colour;
    ctx.fillRect(x + 8, y + 8, 62, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AZU', x + 39, y + 23);
    // Away chip.
    ctx.fillStyle = TEAMS.away.colour;
    ctx.fillRect(x + w - 70, y + 8, 62, 28);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('EMB', x + w - 39, y + 23);
    // Score.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText(`${world.score.home} - ${world.score.away}`, x + w / 2, y + 20);
    // Clock and half, under the score.
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.fillStyle = '#fde047';
    const label = world.phase === 'fulltime' ? 'FULL TIME' : `${world.clockText()}  •  ${world.half() === 1 ? '1ST' : '2ND'} HALF`;
    ctx.fillText(label, x + w / 2, y + 38);
    // League name, left of the board.
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('SUNSET LEAGUE', 14, y + 16);
    ctx.font = '12px Arial, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('6 v 6  •  90 minutes', 14, y + 34);
    // Hints, right of the board.
    ctx.textAlign = 'right';
    ctx.font = '12px Arial, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('P pause   •   M mute', VIEW.width - 14, y + 16);
    ctx.fillText('You: Azure Coast', VIEW.width - 14, y + 34);
  }

  function drawHints(ctx) {
    ctx.fillStyle = 'rgba(10,16,12,0.85)';
    ctx.fillRect(0, VIEW.height - 30, VIEW.width, 30);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD / Arrows — move    •    SPACE — shoot    •    CLICK — pass / shoot toward cursor    •    Q — switch player    •    SHIFT — sprint    •    R — restart', VIEW.width / 2, VIEW.height - 15);
  }

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,14,10,0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  function drawTitle(ctx, world) {
    ctx.fillStyle = 'rgba(5,10,7,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 640;
    const h = 380;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    panel(ctx, x, y, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('★  SUNSET LEAGUE  ★', VIEW.width / 2, y + 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.fillText('SOCCER', VIEW.width / 2, y + 112);
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillStyle = '#93c5fd';
    ctx.fillText('AZURE COAST', VIEW.width / 2 - 150, y + 158);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('vs', VIEW.width / 2, y + 158);
    ctx.fillStyle = '#fca5a5';
    ctx.fillText('EMBER RIDGE', VIEW.width / 2 + 150, y + 158);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '15px Arial, sans-serif';
    ctx.fillText('Six-a-side. Pass, press, shoot — first to glory over 90 minutes.', VIEW.width / 2, y + 200);
    ctx.fillText('WASD / Arrows move  •  SPACE shoot  •  CLICK pass or shoot', VIEW.width / 2, y + 228);
    ctx.fillText('Q switch player  •  SHIFT sprint (watch stamina)  •  P pause', VIEW.width / 2, y + 252);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('PRESS ENTER TO KICK OFF', VIEW.width / 2, y + 312);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px Arial, sans-serif';
    ctx.fillText('An original game — no licensed clubs, players, art or music.', VIEW.width / 2, y + 344);
  }

  function drawGoalBanner(ctx, world) {
    const team = TEAMS[world.scorer];
    ctx.fillStyle = 'rgba(5,10,7,0.35)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = team.colour;
    ctx.font = 'bold 92px Arial, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.strokeText('GOAL!', VIEW.width / 2, 330);
    ctx.fillText('GOAL!', VIEW.width / 2, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText(`${team.name} score — ${world.score.home} : ${world.score.away}`, VIEW.width / 2, 388);
    ctx.fillStyle = '#fde047';
    ctx.font = '16px Arial, sans-serif';
    ctx.fillText('The crowd is on its feet!', VIEW.width / 2, 420);
  }

  function drawFullTime(ctx, world) {
    ctx.fillStyle = 'rgba(5,10,7,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 620;
    const h = 320;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    panel(ctx, x, y, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('★  FULL TIME  ★', VIEW.width / 2, y + 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px Arial, sans-serif';
    ctx.fillText(`${world.score.home}  -  ${world.score.away}`, VIEW.width / 2, y + 122);
    ctx.font = 'bold 22px Arial, sans-serif';
    const result = world.score.home > world.score.away
      ? 'Azure Coast take the Sunset League derby!'
      : world.score.away > world.score.home
        ? 'Ember Ridge steal the Sunset League derby!'
        : 'Honours even in the Sunset League derby.';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(result, VIEW.width / 2, y + 168);
    ctx.font = '15px Arial, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`Shots on goal: ${world.shotCount}   •   Press R for a rematch`, VIEW.width / 2, y + 208);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText('PRESS R TO PLAY AGAIN', VIEW.width / 2, y + 262);
  }

  function drawPause(ctx) {
    ctx.fillStyle = 'rgba(5,10,7,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px Arial, sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, 340);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px Arial, sans-serif';
    ctx.fillText('Press P to resume  •  R to restart the match', VIEW.width / 2, 384);
  }

  /** Draw one frame. `time` drives the crowd; in a staged screenshot it is fixed so the frame never moves. */
  function draw(ctx, world, time) {
    drawStands(ctx, time, world.crowd);
    drawPitch(ctx);
    drawGoal(ctx, 0);
    drawGoal(ctx, 1);
    const players = [...world.home, ...world.away].sort((a, b) => a.y - b.y);
    for (const p of players) drawPlayer(ctx, p, !world.demo && world.phase === 'play' && p === world.active, time);
    drawBall(ctx, world.ball);
    drawScoreboard(ctx, world);
    drawHints(ctx);
    if (world.phase === 'title') drawTitle(ctx, world);
    else if (world.phase === 'goal') drawGoalBanner(ctx, world);
    else if (world.phase === 'fulltime') drawFullTime(ctx, world);
    else if (world.paused) drawPause(ctx);
    else if (world.goalMessage === 'Second half' && world.clock < 78) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.fillText('SECOND HALF', VIEW.width / 2, 130);
    }
  }

  return { draw };
}

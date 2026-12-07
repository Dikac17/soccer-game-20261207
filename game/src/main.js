// Bootstrap: build the world, wire input and sound, and run the fixed-step
// loop. With ?shot=start|play|goal|end&seed=N the game instead stages one
// deterministic screenshot scene and freezes on it.

import { STEP, VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
const shot = params.get('shot');

const world = createWorld(seed);
const renderer = createRenderer(seed);
const audio = createAudio();

function restart() {
  audio.whistle();
  world.startMatch();
}

const input = createInput(canvas, world, audio, restart);

/** Play the synthesised sound for each event the world raised this step. */
function playEvents(events) {
  for (const event of events) {
    if (event === 'kick') audio.kick(1);
    else if (event === 'bounce') audio.bounce();
    else if (event === 'goal') {
      audio.cheer(true);
      audio.whistle();
    } else if (event === 'whistle') audio.whistle();
    else if (event === 'whistle-long') audio.whistle(true);
  }
}

if (shot) {
  // Screenshot mode: stage the scene, then draw the same frozen frame.
  const frozenTime = stageShot(shot, world);
  renderer.draw(ctx, world, frozenTime);
  const status = document.getElementById('status');
  if (status) status.textContent = `Sunset League Soccer, ${shot} scene: Azure Coast ${world.score.home}, Ember Ridge ${world.score.away}, ${world.clockText()}.`;
} else {
  let last = performance.now();
  let accumulator = 0;
  let time = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      world.step(STEP, input.poll());
      playEvents(world.events);
      accumulator -= STEP;
    }
    time += elapsed;
    renderer.draw(ctx, world, time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Exposed for play-testing from the console: window.__game.world.
window.__game = { world };

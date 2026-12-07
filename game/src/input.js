// Keyboard and mouse input: WASD/arrows to move, Space to shoot, a click
// to pass or shoot toward the cursor, Q to switch player, Shift to sprint,
// P to pause, M to mute, R to restart, Enter to kick off. The canvas is a
// fixed 1280x720 view scaled to the window, so mouse positions are mapped
// back into view coordinates.

import { VIEW } from './config.js';

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas, world, audio, onRestart) {
  const keys = new Set();
  let mouseX = VIEW.width / 2;
  let mouseY = VIEW.height / 2;
  let clickKick = null;
  let switchQueued = false;

  function toView(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW.width,
      y: ((clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    audio.unlock();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyQ') switchQueued = true;
    if (event.code === 'KeyP' && world.phase === 'play') {
      world.paused = !world.paused;
      audio.click();
    }
    if (event.code === 'KeyM') audio.toggleMute();
    if (event.code === 'KeyR') onRestart();
    if (event.code === 'Enter') {
      if (world.phase === 'title') {
        audio.whistle();
        world.startMatch();
      } else if (world.phase === 'fulltime') {
        onRestart();
      }
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const p = toView(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
    world.lastAimX = mouseX;
    world.lastAimY = mouseY;
  });
  canvas.addEventListener('mousedown', (event) => {
    audio.unlock();
    const p = toView(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
    world.lastAimX = mouseX;
    world.lastAimY = mouseY;
    if (world.phase === 'title') {
      audio.whistle();
      world.startMatch();
      return;
    }
    if (world.phase !== 'play' || world.paused) return;
    // A click near the goal they attack is a shot; anywhere else is a pass toward the cursor.
    const goalX = world.active.team === 'home' ? 1250 : 30;
    const nearGoal = Math.abs(p.x - goalX) < 320 && Math.abs(p.y - 392) < 200;
    clickKick = nearGoal ? 'shoot' : 'pass';
  });

  /** The human's move for this step, consumed once per frame. */
  function poll() {
    let mx = 0;
    let my = 0;
    for (const code of keys) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        mx += dir[0];
        my += dir[1];
      }
    }
    const out = {
      mx,
      my,
      sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      kick: clickKick || (keys.has('Space') ? 'shoot' : null),
      switchPlayer: switchQueued,
    };
    clickKick = null;
    switchQueued = false;
    if (out.kick === 'shoot' && keys.has('Space')) keys.delete('Space');
    return out;
  }

  return { poll };
}

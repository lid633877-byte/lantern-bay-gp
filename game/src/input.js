// Keyboard + mouse input. Arrows/WASD drive, SPACE drifts, E (or click)
// uses the held item, P pauses, R restarts, M mutes. Holding the mouse on
// the left/right half of the screen also steers.

export const input = {
  left: false, right: false, up: false, down: false, drift: false,
  itemQueued: false,
  mouseSteer: 0,
  pointer: { x: 0, y: 0, down: false },
};

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'drift', ShiftLeft: 'drift', ShiftRight: 'drift',
};

export function initInput(canvas, hooks) {
  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
    if (e.code === 'KeyE' || e.code === 'Enter') input.itemQueued = true;
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
    if (e.code === 'KeyR') hooks.onRestart();
    if (e.code === 'KeyM') hooks.onMute();
    hooks.onAnyInput();
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
  });

  const toGame = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  canvas.addEventListener('pointerdown', (e) => {
    const p = toGame(e);
    input.pointer = { x: p.x, y: p.y, down: true };
    hooks.onAnyInput();
    hooks.onClick(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = toGame(e);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    if (input.pointer.down) {
      input.mouseSteer = p.x < canvas.width * 0.42 ? -1 : p.x > canvas.width * 0.58 ? 1 : 0;
    }
  });
  const release = () => { input.pointer.down = false; input.mouseSteer = 0; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointerleave', release);
}

export function steerAxis() {
  let axis = 0;
  if (input.left) axis -= 1;
  if (input.right) axis += 1;
  if (axis === 0) axis = input.mouseSteer;
  return axis;
}

// Astral Drift — keyboard and mouse. Keys are tracked as a live set so the
// game loop reads intent, not events; a click on the canvas sets a waypoint
// in world coordinates (the renderer owns the camera, so input asks it).

export function createInput(canvas, toWorld) {
  const keys = new Set();
  const input = {
    left: false, right: false, up: false, down: false,
    scanHeld: false, mineHeld: false,
    pressed: new Set(), // edge-triggered keys, consumed by the loop
    clicked: null, // { x, y } world point, consumed by the loop
  };

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
  };

  function refresh() {
    input.left = keys.has('left');
    input.right = keys.has('right');
    input.up = keys.has('up');
    input.down = keys.has('down');
    input.scanHeld = keys.has('KeyE');
    input.mineHeld = keys.has('Space');
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    if (KEYMAP[e.code]) keys.add(KEYMAP[e.code]);
    else keys.add(e.code);
    refresh();
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]);
    else keys.delete(e.code);
    refresh();
  });
  window.addEventListener('blur', () => { keys.clear(); refresh(); });

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.clicked = toWorld(e.clientX - rect.left, e.clientY - rect.top);
  });

  return input;
}

// Keyboard + mouse input: arrows/WASD to drive, Enter/Space to start, M to mute.
export function makeInput(canvas) {
  const keys = new Set();
  const state = { up: false, down: false, left: false, right: false, confirm: false, mute: false, clicked: false, clickX: 0, clickY: 0 };
  const update = () => {
    state.up = keys.has('ArrowUp') || keys.has('KeyW');
    state.down = keys.has('ArrowDown') || keys.has('KeyS');
    state.left = keys.has('ArrowLeft') || keys.has('KeyA');
    state.right = keys.has('ArrowRight') || keys.has('KeyD');
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'Enter' || e.code === 'Space') state.confirm = true;
    if (e.code === 'KeyM') state.mute = !state.mute;
    keys.add(e.code);
    update();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); update(); });
  window.addEventListener('blur', () => { keys.clear(); update(); });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    state.clicked = true;
    state.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    state.clickY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  state.consumeConfirm = () => { const v = state.confirm || state.clicked; state.confirm = false; state.clicked = false; return v; };
  state.consumeMute = () => { const v = state.mute; state.mute = false; return v; };
  return state;
}

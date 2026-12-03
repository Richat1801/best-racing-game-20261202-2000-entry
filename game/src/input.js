// Keyboard + pointer input. One shared state object; the game reads it,
// the screenshots staging writes it.

export function createInput() {
  const keys = new Set();
  const state = {
    up: false,
    down: false,
    left: false,
    right: false,
    brake: false,
    pause: false,
    restart: false,
    confirm: false,
    mute: false,
    keys,
    // Edge-triggered presses, consumed by the game each frame.
    pressed: new Set(),
  };

  function sync() {
    state.up = keys.has('ArrowUp') || keys.has('KeyW');
    state.down = keys.has('ArrowDown') || keys.has('KeyS');
    state.left = keys.has('ArrowLeft') || keys.has('KeyA');
    state.right = keys.has('ArrowRight') || keys.has('KeyD');
    state.brake = keys.has('Space');
  }

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) state.pressed.add(e.code);
    keys.add(e.code);
    if (e.code === 'KeyP' || e.code === 'Escape') state.pause = true;
    if (e.code === 'KeyR') state.restart = true;
    if (e.code === 'Enter') state.confirm = true;
    if (e.code === 'KeyM') state.mute = true;
    sync();
  }

  function onKeyUp(e) {
    keys.delete(e.code);
    sync();
  }

  function attach() {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  function detach() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  }

  function endFrame() {
    state.pressed.clear();
    state.pause = false;
    state.restart = false;
    state.confirm = false;
    state.mute = false;
  }

  // Test / staging helper: pretend a key is held.
  function setKey(code, held) {
    if (held) keys.add(code);
    else keys.delete(code);
    sync();
  }

  return { state, attach, detach, endFrame, setKey };
}

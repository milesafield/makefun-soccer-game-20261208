// Street Kickoff — keyboard and mouse input.
// One job: turn raw DOM events into a tidy snapshot the game loop reads:
// which way the player pushes, and which actions were just pressed.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, down: false };

  function codeOf(event) {
    return event.code;
  }

  function onKeyDown(event) {
    const gameKeys = [
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'KeyW', 'KeyA', 'KeyS', 'KeyD',
      'Space', 'KeyJ', 'KeyK', 'KeyL',
      'ShiftLeft', 'ShiftRight',
      'Enter', 'KeyP', 'KeyM', 'KeyR', 'Escape',
    ];
    if (gameKeys.includes(event.code)) event.preventDefault();
    if (!event.repeat) {
      keys.add(event.code);
      pressed.add(event.code);
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    mouse.clicked = true;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    keys,
    mouse,

    down(code) {
      return keys.has(code);
    },

    /** True only on the frame the key went down. */
    wasPressed(code) {
      return pressed.has(code);
    },

    /** True only on the frame the mouse was clicked. */
    wasClicked() {
      return mouse.clicked;
    },

    /** Movement vector from WASD or the arrow keys, normalised. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.hypot(x, y);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },

    sprinting() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },

    passPressed() {
      return pressed.has('Space') || pressed.has('KeyJ');
    },

    shootPressed() {
      return pressed.has('KeyK') || pressed.has('KeyL') || mouse.clicked;
    },

    confirmPressed() {
      return pressed.has('Enter') || mouse.clicked;
    },

    pausePressed() {
      return pressed.has('KeyP') || pressed.has('Escape');
    },

    mutePressed() {
      return pressed.has('KeyM');
    },

    restartPressed() {
      return pressed.has('KeyR');
    },

    /** Call at the end of each frame: edge triggers live one frame only. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}

// Keyboard and pointer input, read once per frame. The game never reads
// the DOM event stream directly, so the world can be driven by a scripted
// pilot (the screenshot scenes) through the same object shape.
export const ACTION_PASS = 'pass';
export const ACTION_SHOOT = 'shoot';
export const ACTION_SPRINT = 'sprint';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';

const KEY_ACTIONS = {
  Space: ACTION_PASS,
  KeyJ: ACTION_PASS,
  KeyK: ACTION_SHOOT,
  KeyX: ACTION_SHOOT,
  ShiftLeft: ACTION_SPRINT,
  ShiftRight: ACTION_SPRINT,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
};

const KEY_MOVES = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let aim = null;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    if (KEY_ACTIONS[event.code] !== undefined || KEY_MOVES[event.code] !== undefined) {
      event.preventDefault();
    }
    if (KEY_ACTIONS[event.code] !== undefined) pressed.add(KEY_ACTIONS[event.code]);
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    aim = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
    pressed.add(ACTION_SHOOT);
  }
  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    /** A unit move vector from the keys held this frame. */
    move() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const step = KEY_MOVES[code];
        if (step !== undefined) {
          x += step[0];
          y += step[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    heldAction(action) {
      for (const code of held) {
        if (KEY_ACTIONS[code] === action) return true;
      }
      return false;
    },
    /** True once for the frame the action was pressed. */
    pressedAction(action) {
      return pressed.has(action);
    },
    /** Where the last pointer press landed, in canvas pixels, or null. */
    aimPoint() {
      return aim;
    },
    /** Clear the one-frame presses and the aim after the world read them. */
    endFrame() {
      pressed.clear();
      aim = null;
    },
  };
}

/** A scripted stand-in for createInput: the screenshot pilot drives it. */
export function createPilotInput() {
  let move = { x: 0, y: 0 };
  let pressedActions = new Set();
  let heldActions = new Set();
  let aim = null;
  return {
    set(moveVector, actions, aimPoint) {
      move = moveVector;
      heldActions = new Set(actions);
      pressedActions = new Set(actions);
      aim = aimPoint ?? null;
    },
    move() {
      return move;
    },
    heldAction(action) {
      return heldActions.has(action);
    },
    pressedAction(action) {
      return pressedActions.has(action);
    },
    aimPoint() {
      return aim;
    },
    endFrame() {
      pressedActions.clear();
      aim = null;
    },
  };
}

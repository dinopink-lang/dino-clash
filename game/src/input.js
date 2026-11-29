// input.js — keyboard + mouse state for two players on one keyboard.
// Player 1: A/D move, W jump, S block, F claw, G tail, H special.
// Player 2: arrows move/jump/block, Comma claw, Period tail, Slash special.
// Edge detection (justPressed) is consumed once per frame by the game loop.

const held = new Set();
const pressed = new Set();
const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

// Keys that scroll the page if the browser keeps them.
const PAGE_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];

export const input = {
  get mouse() {
    return mouse;
  },
  isDown(code) {
    return held.has(code);
  },
  justPressed(code) {
    return pressed.has(code);
  },
  endFrame() {
    pressed.clear();
    mouse.clicked = false;
  },
};

// Translate a mouse event into canvas pixels (the canvas is scaled by CSS).
function canvasPoint(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * canvas.width,
    y: ((e.clientY - r.top) / r.height) * canvas.height,
  };
}

export function installInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (PAGE_KEYS.includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      held.add(e.code);
      pressed.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPoint(canvas, e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = canvasPoint(canvas, e);
    mouse.clickX = p.x;
    mouse.clickY = p.y;
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = true;
  });
}

// Per-player control maps: [left, right, jump, block, claw, tail, special]
// Built from one table so the two players can never drift apart.
function controlMap(left, right, jump, block, claw, tail, special) {
  return { left, right, jump, block, claw, tail, special };
}

export const P1_KEYS = controlMap('KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH');
export const P2_KEYS = controlMap('ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Comma', 'Period', 'Slash');

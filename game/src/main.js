// Duel Dapur Panas — boot, keyboard input, fixed-timestep loop.
// Two chefs fight on one keyboard. Modes: 1 = 2 pemain, 2 = lawan CPU,
// 3 = demo CPU vs CPU. Enter starts, R rematches, M returns to the menu.
//
// Screenshot modes (used for the entry's real screenshots, deterministic):
//   ?shot=start&seed=1  title screen
//   ?shot=play&seed=1   CPU vs CPU fight fast-forwarded 300 ticks
//   ?shot=end&seed=1    CPU vs CPU fight fast-forwarded until a KO
// The seed is fixed, the sim is seeded, and the fast-forward runs a fixed
// number of ticks, so every capture of the same URL is identical.

import { VIEW_W, VIEW_H } from './data.js';
import { createMatch, stepMatch, emptyInput, MATCH_END_TICKS } from './sim.js';
import { makeAiBrain, aiInput } from './ai.js';
import { drawMenu, drawMatch } from './render.js';
import { ensureAudio, playEvent } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1337') >>> 0 || 1337;
const shot = params.get('shot') || '';
// In a ?shot= URL the staged frame is frozen after the fast-forward below:
// the sim never advances and the background animation uses one fixed frame,
// so every capture of the same URL is pixel-identical.
const shotMode = shot !== '';
const SHOT_FRAME = 120;

const MODES = ['2p', 'cpu', 'demo'];

let screen = 'menu'; // menu | fight
let selectedMode = 0;
let match = null;
let brains = [makeAiBrain(), makeAiBrain()];
let frame = 0;
let paused = false;

// Read-only handle for automated checks (devtools / tests): live state.
window.__duel = { get match() { return match; }, get screen() { return screen; } };

// Keyboard state. Held keys drive movement/block; edge keys (jump/attacks)
// fire once per press and are consumed by the next sim tick.
const held = new Set();
const pressed = new Set();

const KEYMAP = {
  // Player 1
  KeyA: ['p1', 'left'],
  KeyD: ['p1', 'right'],
  KeyW: ['p1', 'jump'],
  KeyS: ['p1', 'block'],
  KeyF: ['p1', 'jab'],
  KeyG: ['p1', 'kick'],
  KeyH: ['p1', 'special'],
  // Player 2
  ArrowLeft: ['p2', 'left'],
  ArrowRight: ['p2', 'right'],
  ArrowUp: ['p2', 'jump'],
  ArrowDown: ['p2', 'block'],
  Comma: ['p2', 'jab'],
  Period: ['p2', 'kick'],
  Slash: ['p2', 'special'],
};

function buildInput(player) {
  const input = emptyInput();
  for (const code of held) {
    const map = KEYMAP[code];
    if (map && map[0] === player) input[map[1]] = true;
  }
  for (const code of pressed) {
    const map = KEYMAP[code];
    if (map && map[0] === player && (map[1] === 'jump' || map[1] === 'jab' || map[1] === 'kick' || map[1] === 'special')) {
      input[map[1]] = true;
    }
  }
  return input;
}

function startMatch(mode) {
  match = createMatch(seed, mode);
  brains = [makeAiBrain(), makeAiBrain()];
  screen = 'fight';
  paused = false;
}

function backToMenu() {
  match = null;
  screen = 'menu';
  paused = false;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash'].includes(e.code)) e.preventDefault();
  ensureAudio();
  if (e.repeat) return;
  held.add(e.code);
  pressed.add(e.code);

  if (e.code === 'Enter' && screen === 'menu') startMatch(MODES[selectedMode]);
  else if (e.code === 'Digit1' && screen === 'menu') { selectedMode = 0; startMatch('2p'); }
  else if (e.code === 'Digit2' && screen === 'menu') { selectedMode = 1; startMatch('cpu'); }
  else if (e.code === 'Digit3' && screen === 'menu') { selectedMode = 2; startMatch('demo'); }
  else if (e.code === 'KeyM') backToMenu();
  else if (e.code === 'KeyR' && screen === 'fight') startMatch(match.mode);
  else if (e.code === 'KeyP' && screen === 'fight') paused = !paused;
});
window.addEventListener('keyup', (e) => {
  held.delete(e.code);
});
window.addEventListener('blur', () => {
  held.clear();
});

// ---- deterministic shot modes: fast-forward the sim before first paint ----
function fastForward(match, ticks) {
  for (let i = 0; i < ticks; i++) {
    const in1 = aiInput(match, 0, brains[0]);
    const in2 = aiInput(match, 1, brains[1]);
    stepMatch(match, in1, in2);
    if (match.phase === 'matchEnd') break;
  }
}

if (shot === 'start') {
  screen = 'menu';
} else if (shot === 'play') {
  startMatch('demo');
  fastForward(match, 300);
} else if (shot === 'end') {
  startMatch('demo');
  // Step until the first round ends in a KO (or a safety cap), then a few
  // dozen more ticks so a fighter knocked out mid-air lands on the floor
  // before the capture.
  let koTicks = -1;
  for (let i = 0; i < 60 * 120; i++) {
    const in1 = aiInput(match, 0, brains[0]);
    const in2 = aiInput(match, 1, brains[1]);
    stepMatch(match, in1, in2);
    if (koTicks < 0 && match.phase === 'roundEnd' && match.roundReason === 'KO') koTicks = 0;
    else if (koTicks >= 0 && ++koTicks >= 45) break;
    if (match.phase === 'matchEnd') break;
  }
}

// ---- main loop: fixed 1/60s sim steps, render every animation frame ----
let last = performance.now();
let acc = 0;
const STEP_MS = 1000 / 60;

function tick(now) {
  requestAnimationFrame(tick);
  frame++;
  if (shotMode) {
    if (screen === 'menu') drawMenu(ctx, SHOT_FRAME, selectedMode);
    else if (match) drawMatch(ctx, match, SHOT_FRAME);
    return;
  }
  if (screen === 'menu') {
    drawMenu(ctx, frame, selectedMode);
    pressed.clear();
    last = now;
    acc = 0;
    return;
  }
  if (!match) return;
  acc += Math.min(now - last, 100);
  last = now;
  if (!paused) {
    while (acc >= STEP_MS) {
      acc -= STEP_MS;
      let in1;
      let in2;
      if (match.mode === '2p') {
        in1 = buildInput('p1');
        in2 = buildInput('p2');
      } else if (match.mode === 'cpu') {
        in1 = buildInput('p1');
        in2 = aiInput(match, 1, brains[1]);
      } else {
        in1 = aiInput(match, 0, brains[0]);
        in2 = aiInput(match, 1, brains[1]);
      }
      stepMatch(match, in1, in2);
      for (const ev of match.events) playEvent(ev);
      pressed.clear();
      // A finished match waits for R/M; keep rendering the winner screen.
      if (match.phase === 'matchEnd' && match.phaseT > MATCH_END_TICKS) break;
    }
  }
  drawMatch(ctx, match, frame, paused);
}

requestAnimationFrame(tick);

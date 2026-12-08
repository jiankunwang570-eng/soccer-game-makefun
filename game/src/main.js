// Neon Strikers — boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps (several in a slow frame, none in
// a fast one), and the renderer paints what is there. The game moves
// between four screens: title, play, paused and full time.
//
// ?seed=N fixes the kick-off pattern. ?shot=start|play|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput, createPilotInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = FIELD.width;
canvas.height = FIELD.height;
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts one visit.
  }
}

function runShot(name) {
  const pilot = createPilotInput();
  const scene = stageShot(name, world, pilot);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 1.2, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Crimson Comets against Azure Arrows, two minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const mine = world.state.score[0];
    const theirs = world.state.score[1];
    const result = mine > theirs ? mine - theirs : 0;
    if (result > best) {
      best = result;
      saveBest(best);
    }
    announce(`Full time. Crimson Comets ${mine}, Azure Arrows ${theirs}.`);
  }

  function playEvents(events) {
    for (const event of events) {
      if (event === EVENT_GOAL) {
        audio.cheer();
        announce(`Goal! ${world.state.score[0]} - ${world.state.score[1]}.`);
      } else if (event === EVENT_FULLTIME) {
        audio.whistle(true);
        endGame();
      } else if (event === 'kick') {
        audio.kick();
      } else if (event === 'bounce') {
        audio.bounce();
      }
    }
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += elapsed;
    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        const events = world.step(STEP, input);
        playEvents(events);
        accumulator -= STEP;
      }
    }
    if (input.pressedAction(ACTION_CONFIRM)) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
    }
    if (input.pressedAction(ACTION_PAUSE)) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    renderer.draw(world.state, screen, time, best);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') audio.toggleMute();
    if (event.code === 'Enter' || event.code === 'Space') audio.unlock();
  });
  announce('Neon Strikers. Press Enter to kick off.');
  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();

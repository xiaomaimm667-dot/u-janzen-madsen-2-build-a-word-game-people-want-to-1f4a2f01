// Boot, the screen state machine, the fixed-step loop and the (tiny, generated) sound.
// The game itself lives in world.js; this file reads the keys, feeds the letters to the
// world, drains the ink and paints what comes back.
//
// ?seed=N fixes the word order. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_MISS, EVENT_OVER, EVENT_SOLVE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function fit() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.resize(Math.round(window.innerWidth * ratio), Math.round(window.innerHeight * ratio));
}
window.addEventListener('resize', fit);
fit();

// --- sound: one short beep per event, made live so the game ships no audio files ---
const sfx = {
  ctx: null,
  ensure() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      this.ctx = null;
    }
  },
  beep(freq, dur = 0.07, delay = 0, type = 'square', gain = 0.03) {
    if (!this.ctx) return;
    const at = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(at);
    osc.stop(at + dur);
  },
  solve(golden) {
    this.beep(golden ? 784 : 660, 0.09);
    this.beep(golden ? 1175 : 880, 0.12, 0.07);
  },
  miss() {
    this.beep(150, 0.12, 0, 'sawtooth', 0.035);
  },
  over() {
    this.beep(392, 0.14);
    this.beep(330, 0.14, 0.13);
    this.beep(262, 0.22, 0.26);
  },
};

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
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

  function announce(message) {
    status.textContent = message;
  }

  function startRound() {
    sfx.ensure();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Round started. Read the word backwards and type it forwards.');
  }

  function endRound() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    sfx.over();
    announce(`Out of ink. Score ${world.state.score}. ${world.state.solved} words cracked.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRound();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    const letters = input.takeLetters();
    for (const letter of letters) {
      const events = world.typeLetter(letter);
      if (events & EVENT_MISS) sfx.miss();
      if (events & EVENT_SOLVE) {
        sfx.solve(world.state.lastSolve.golden);
        announce(`Cracked ${world.state.lastSolve.word.toUpperCase()} for ${world.state.lastSolve.points}. Score ${world.state.score}.`);
      }
      if (events & EVENT_OVER || world.state.over) {
        endRound();
        return;
      }
    }
    if (world.tick(STEP) & EVENT_OVER) endRound();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      input.takeLetters();
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running round rather than letting the ink drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Backwords. Every word arrives spelled backwards. Press Enter to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

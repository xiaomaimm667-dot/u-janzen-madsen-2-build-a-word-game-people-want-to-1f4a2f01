// The screenshot scenes behind ?shot=start|play|end&seed=n. Each one plays the real
// rules forward from a fresh world with a mortal typist at the keys — one who pauses
// to read each backwards word before typing it, types at a human pace and slips now
// and then — so the frame is what a real round looks like, at a believable score, and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * A typist for the scenes. Before each word it rests `readSeconds` (reading a word
 * backwards takes a moment), then types a letter every `letterSeconds`, rests
 * `pauseSeconds` after a solve, and on the words counted by `missEvery` presses one
 * wrong key first, as a hurried player does.
 */
function makeTypist(world, { readSeconds, letterSeconds, pauseSeconds, missEvery = 0, missOnWord = 0 }) {
  let cooldown = 0.5;
  let phase = 'read';
  let missedThisWord = false;
  return function type(dt) {
    cooldown -= dt;
    if (cooldown > 0) return;
    const state = world.state;
    if (phase === 'read') {
      phase = 'type';
      missedThisWord = false;
      cooldown = 0;
    }
    const wordNumber = state.solved + 1;
    const slipsHere = (missOnWord > 0 && wordNumber === missOnWord) || (missEvery > 0 && wordNumber % missEvery === 0);
    if (state.typedCount === 0 && !missedThisWord && slipsHere) {
      missedThisWord = true;
      world.typeLetter(state.word[0] === 'q' ? 'z' : 'q');
      cooldown = letterSeconds;
      return;
    }
    const before = state.solved;
    world.typeLetter(state.word[state.typedCount]);
    if (state.solved > before) {
      phase = 'read';
      cooldown = pauseSeconds + readSeconds;
    } else {
      cooldown = letterSeconds;
    }
  };
}

function simulate(world, seconds, typist, untilSolved = Infinity) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps && !world.state.over && world.state.solved < untilSolved; index += 1) {
    typist(STEP);
    world.tick(STEP);
  }
}

/** Set `world` to the named scene and return the screen to draw over it and the best score. */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // Caught just after the ninth word cracks: the +points flash is still on screen,
    // the streak stands rebuilt after one slip, the ink is honestly half spent, and
    // the next word already has two letters in its tiles.
    const typist = makeTypist(world, { readSeconds: 1.1, letterSeconds: 0.3, pauseSeconds: 0.8, missOnWord: 3 });
    simulate(world, 180, typist, 9);
    while (world.state.typedCount < 2 && !world.state.over) {
      world.typeLetter(world.state.word[world.state.typedCount]);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // A whole round at a mortal pace — reading pauses, slips every fifth word —
    // until the ink runs out on its own.
    const typist = makeTypist(world, { readSeconds: 1.5, letterSeconds: 0.36, pauseSeconds: 1.6, missEvery: 5 });
    simulate(world, 900, typist);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  return { screen: SCREEN_TITLE, best: 0 };
}

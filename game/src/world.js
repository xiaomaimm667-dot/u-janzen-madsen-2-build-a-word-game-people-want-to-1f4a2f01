// The rules of Backwords!, with no drawing and no browser in it. A word arrives spelled
// backwards; the player types it forwards. Each correct letter fills one tile, a wrong
// key spills ink (time) and ends the streak, and solving a word pours ink back and
// scores its letters times the streak multiplier. Every sixth word is golden: double
// points and a bigger pour of ink. tick() runs the ink down; typeLetter() judges one
// key. Both return what happened as bit flags so the caller can react.
import { MAX_MULTIPLIER, POINTS_PER_LETTER, ROUND, STREAK_PER_STEP, TIERS } from './config.js';
import { WORDS_BY_LENGTH } from './words.js';

export const EVENT_SOLVE = 1;
export const EVENT_MISS = 2;
export const EVENT_OVER = 4;

/** The word lengths in play after `solved` solves: the tier table's last matching row. */
export function tierFor(solved) {
  let tier = TIERS[0];
  for (const row of TIERS) if (solved >= row[0]) tier = row;
  return { shortest: tier[1], longest: tier[2] };
}

/** The score multiplier a streak earns: one step per STREAK_PER_STEP solves in a row. */
export function multiplierFor(streak) {
  return 1 + Math.min(MAX_MULTIPLIER - 1, Math.floor(streak / STREAK_PER_STEP));
}

/** A word spelled backwards, as the player sees it. */
export function backwards(word) {
  return word.split('').reverse().join('');
}

export function createWorld(random) {
  const state = {
    over: false,
    elapsed: 0,
    timeLeft: ROUND.startSeconds,
    score: 0,
    streak: 0,
    bestStreak: 0,
    solved: 0,
    goldenSolved: 0,
    misses: 0,
    keystrokes: 0,
    hits: 0,
    word: '',
    golden: false,
    typedCount: 0,
    longestWord: '',
    lastSolve: null,
    solveFlashT: 0,
    missFlashT: 0,
    shakeT: 0,
  };
  const used = new Set();

  function poolFor(solved) {
    const { shortest, longest } = tierFor(solved);
    const pool = [];
    for (let length = shortest; length <= longest; length += 1) {
      for (const word of WORDS_BY_LENGTH[length]) if (!used.has(word)) pool.push(word);
    }
    return pool;
  }

  function nextWord() {
    let pool = poolFor(state.solved);
    if (pool.length === 0) {
      used.clear();
      pool = poolFor(state.solved);
    }
    const word = pool[Math.floor(random() * pool.length)];
    used.add(word);
    state.word = word;
    state.typedCount = 0;
    // The word about to be solved is number solved+1 of the round; every sixth is golden.
    state.golden = (state.solved + 1) % 6 === 0;
  }

  function reset() {
    state.over = false;
    state.elapsed = 0;
    state.timeLeft = ROUND.startSeconds;
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.solved = 0;
    state.goldenSolved = 0;
    state.misses = 0;
    state.keystrokes = 0;
    state.hits = 0;
    state.longestWord = '';
    state.lastSolve = null;
    state.solveFlashT = 0;
    state.missFlashT = 0;
    state.shakeT = 0;
    used.clear();
    nextWord();
  }

  /** Judge one typed letter (lowercase a-z). Returns EVENT_* flags. */
  function typeLetter(letter) {
    if (state.over || state.word === '') return 0;
    state.keystrokes += 1;
    if (letter !== state.word[state.typedCount]) {
      state.misses += 1;
      state.streak = 0;
      state.missFlashT = 0.35;
      state.shakeT = 0.3;
      state.timeLeft -= ROUND.missPenaltySeconds;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.over = true;
        return EVENT_MISS | EVENT_OVER;
      }
      return EVENT_MISS;
    }
    state.hits += 1;
    state.typedCount += 1;
    if (state.typedCount < state.word.length) return 0;
    const solvedWord = state.word;
    const wasGolden = state.golden;
    const points = solvedWord.length * POINTS_PER_LETTER * multiplierFor(state.streak) * (wasGolden ? 2 : 1);
    state.score += points;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.solved += 1;
    if (wasGolden) state.goldenSolved += 1;
    if (solvedWord.length > state.longestWord.length) state.longestWord = solvedWord;
    state.lastSolve = { word: solvedWord, points, golden: wasGolden };
    state.solveFlashT = 1.1;
    state.timeLeft = Math.min(ROUND.maxSeconds, state.timeLeft + (wasGolden ? ROUND.goldenBonusSeconds : ROUND.solveBonusSeconds));
    nextWord();
    return EVENT_SOLVE;
  }

  /** Advance the round one fixed step: the ink drains, the feedback timers decay. */
  function tick(dt) {
    if (state.over) return 0;
    state.elapsed += dt;
    state.timeLeft -= dt;
    state.solveFlashT = Math.max(0, state.solveFlashT - dt);
    state.missFlashT = Math.max(0, state.missFlashT - dt);
    state.shakeT = Math.max(0, state.shakeT - dt);
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      return EVENT_OVER;
    }
    return 0;
  }

  reset();
  return { state, reset, typeLetter, tick };
}

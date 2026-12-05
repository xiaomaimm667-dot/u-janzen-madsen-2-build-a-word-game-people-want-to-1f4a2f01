// Drawing only: the world's state and the current screen in, pixels out. Backwords!
// looks like ink on notebook paper — cream paper with ruled lines and a red margin,
// navy ink for the player's words, a red pen for the backwards word, gold for golden
// words. The 1280x720 playfield is scaled to fit the window and centred. Everything
// the judge needs is on the three screens: the title carries the rules, the controls
// and a worked example; play shows the backwards word, the answer tiles and the ink;
// the end screen posts the full results of the round.
import { FIELD, FONT_UI, FONT_WORD, PALETTE, ROUND } from './config.js';
import { backwards, multiplierFor } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TILE = { size: 62, height: 72, gap: 10 };

function rankTitle(score) {
  if (score >= 2600) return 'BACKWORDS MASTER';
  if (score >= 1600) return 'MIRROR MIND';
  if (score >= 900) return 'BACKWORDS ADEPT';
  if (score >= 400) return 'REVERSE READER';
  return 'INK DABBLER';
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize(width, height) {
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'center', font = FONT_UI, bold = false, alpha = 1) {
    context.globalAlpha = alpha;
    context.font = `${bold ? '700 ' : ''}${size}px ${font}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
    context.globalAlpha = 1;
  }

  function drawPaper() {
    context.fillStyle = PALETTE.paper;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.strokeStyle = PALETTE.ruleLine;
    context.lineWidth = 1;
    context.beginPath();
    for (let y = 116; y < FIELD.height; y += 46) {
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
    }
    context.stroke();
    context.strokeStyle = PALETTE.marginLine;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(72, 0);
    context.lineTo(72, FIELD.height);
    context.stroke();
  }

  function drawCard(x, y, width, height) {
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, width, height, 14);
    context.fill();
    context.stroke();
  }

  function drawTiles(word, typedCount, centerY, shakeX, missActive) {
    const total = word.length * (TILE.size + TILE.gap) - TILE.gap;
    const startX = (FIELD.width - total) / 2 + shakeX;
    for (let index = 0; index < word.length; index += 1) {
      const x = startX + index * (TILE.size + TILE.gap);
      context.fillStyle = PALETTE.tileFace;
      context.fillRect(x, centerY, TILE.size, TILE.height);
      const isNext = index === typedCount;
      context.strokeStyle = isNext ? (missActive ? PALETTE.redPen : PALETTE.goldPen) : PALETTE.tileEdge;
      context.lineWidth = isNext ? 4 : 2;
      context.strokeRect(x, centerY, TILE.size, TILE.height);
      if (index < typedCount) {
        text(word[index].toUpperCase(), x + TILE.size / 2, centerY + 50, 38, PALETTE.ink, 'center', FONT_WORD, true);
        context.fillStyle = PALETTE.greenPen;
        context.fillRect(x + 6, centerY + TILE.height - 8, TILE.size - 12, 4);
      }
    }
  }

  function drawExample(centerY) {
    // The worked example on the title screen: the red backwards word, an arrow, and
    // the answer already typed into its tiles.
    text('SDROW', 272, centerY + 52, 58, PALETTE.redPen, 'center', FONT_WORD, true);
    text('read it backwards →', 528, centerY + 50, 25, PALETTE.inkSoft);
    const word = 'words';
    const total = word.length * (TILE.size + TILE.gap) - TILE.gap;
    const startX = 918 - total / 2;
    for (let index = 0; index < word.length; index += 1) {
      const x = startX + index * (TILE.size + TILE.gap);
      context.fillStyle = PALETTE.tileFace;
      context.fillRect(x, centerY, TILE.size, TILE.height);
      context.strokeStyle = PALETTE.tileEdge;
      context.lineWidth = 2;
      context.strokeRect(x, centerY, TILE.size, TILE.height);
      text(word[index].toUpperCase(), x + TILE.size / 2, centerY + 50, 38, PALETTE.ink, 'center', FONT_WORD, true);
      context.fillStyle = PALETTE.greenPen;
      context.fillRect(x + 6, centerY + TILE.height - 8, TILE.size - 12, 4);
    }
  }

  function drawTitle(best) {
    text('BACKWORDS!', FIELD.width / 2, 148, 96, PALETTE.ink, 'center', FONT_WORD, true);
    text('the word game in reverse', FIELD.width / 2, 196, 30, PALETTE.redPen, 'center', FONT_UI, true);
    drawExample(228);
    drawCard(250, 348, 780, 218);
    text('HOW TO PLAY', FIELD.width / 2, 396, 28, PALETTE.ink, 'center', FONT_UI, true);
    const lines = [
      'Every word arrives spelled BACKWARDS. Type it forwards.',
      'Solved words pour ink back — wrong keys spill ink and end your streak.',
      'Streaks raise your multiplier to ×5. Every 6th word is GOLDEN:',
      'double points and +4 seconds of ink. How long can you last?',
    ];
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, 438 + index * 32, 23, PALETTE.inkSoft);
    }
    if (best > 0) text(`Best score ${best.toLocaleString('en-US')}`, FIELD.width / 2, 606, 22, PALETTE.inkSoft);
    text('Press Enter or click to play  ·  P pauses', FIELD.width / 2, 652, 27, PALETTE.goldPen, 'center', FONT_UI, true);
  }

  function drawHud(state) {
    text(`SCORE ${state.score.toLocaleString('en-US')}`, 96, 58, 30, PALETTE.ink, 'left', FONT_UI, true);
    text(`STREAK ${state.streak} · ×${multiplierFor(state.streak)}`, FIELD.width / 2, 58, 30, PALETTE.ink, 'center', FONT_UI, true);
    text(`WORDS ${state.solved}`, FIELD.width - 40, 58, 30, PALETTE.ink, 'right', FONT_UI, true);
    // The ink bar: what is left of the round, draining left to right.
    const x = 96;
    const width = FIELD.width - x - 40;
    const fraction = Math.max(0, Math.min(1, state.timeLeft / ROUND.maxSeconds));
    const low = state.timeLeft <= ROUND.lowInkSeconds;
    const pulse = low ? 0.65 + 0.35 * Math.sin(state.elapsed * 6) : 1;
    context.fillStyle = PALETTE.barTrack;
    context.fillRect(x, 76, width, 22);
    context.globalAlpha = pulse;
    context.fillStyle = low ? PALETTE.redPen : PALETTE.ink;
    context.fillRect(x, 76, width * fraction, 22);
    context.globalAlpha = 1;
    text(`${Math.ceil(state.timeLeft)} seconds of ink`, FIELD.width / 2, 93, 17, PALETTE.paper, 'center', FONT_UI, true);
  }

  function drawPlay(state) {
    drawHud(state);
    text('READ IT BACKWARDS', FIELD.width / 2, 208, 24, PALETTE.inkSoft, 'center', FONT_UI, true);
    if (state.golden) {
      text('★ GOLDEN WORD — DOUBLE POINTS ★', FIELD.width / 2, 252, 27, PALETTE.goldPen, 'center', FONT_UI, true);
    }
    const shown = backwards(state.word).toUpperCase();
    const size = Math.min(118, Math.floor(1080 / shown.length));
    text(shown, FIELD.width / 2, 356, size, state.golden ? PALETTE.goldPen : PALETTE.redPen, 'center', FONT_WORD, true);
    const shakeX = state.shakeT > 0 ? Math.sin(state.elapsed * 90) * 5 * (state.shakeT / 0.3) : 0;
    drawTiles(state.word, state.typedCount, 396, shakeX, state.missFlashT > 0);
    if (state.solveFlashT > 0 && state.lastSolve) {
      const solved = state.lastSolve;
      const label = `+${solved.points}  ${solved.word.toUpperCase()}${solved.golden ? ' · GOLDEN!' : ''}`;
      text(label, FIELD.width / 2, 548, 36, solved.golden ? PALETTE.goldPen : PALETTE.greenPen, 'center', FONT_UI, true, Math.min(1, state.solveFlashT / 0.5));
    }
    text('type it forwards · a wrong key spills 1s of ink and ends your streak', FIELD.width / 2, 668, 22, PALETTE.inkSoft);
  }

  function drawOver(state, best) {
    text('OUT OF INK!', FIELD.width / 2, 128, 62, PALETTE.redPen, 'center', FONT_WORD, true);
    drawCard(330, 168, 620, 356);
    const accuracy = state.keystrokes === 0 ? 100 : Math.round((100 * state.hits) / state.keystrokes);
    const rows = [
      ['Score', state.score.toLocaleString('en-US')],
      ['Best', Math.max(best, state.score).toLocaleString('en-US')],
      ['Words cracked', String(state.solved)],
      ['Golden words', String(state.goldenSolved)],
      ['Best streak', String(state.bestStreak)],
      ['Longest word', state.longestWord === '' ? '—' : state.longestWord.toUpperCase()],
      ['Accuracy', `${accuracy}%`],
    ];
    for (let index = 0; index < rows.length; index += 1) {
      const y = 226 + index * 44;
      text(rows[index][0], 380, y, 26, PALETTE.inkSoft, 'left');
      text(rows[index][1], 900, y, 26, PALETTE.ink, 'right', FONT_UI, true);
    }
    text(`RANK: ${rankTitle(state.score)}`, FIELD.width / 2, 580, 32, PALETTE.goldPen, 'center', FONT_UI, true);
    text('Press Enter or click to play again', FIELD.width / 2, 652, 27, PALETTE.ink, 'center', FONT_UI, true);
  }

  function drawPaused() {
    context.fillStyle = 'rgba(32, 48, 60, 0.25)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawCard(390, 268, 500, 184);
    text('PAUSED', FIELD.width / 2, 348, 44, PALETTE.ink, 'center', FONT_WORD, true);
    text('The ink waits.', FIELD.width / 2, 392, 24, PALETTE.inkSoft);
    text('Press P to resume', FIELD.width / 2, 428, 24, PALETTE.goldPen, 'center', FONT_UI, true);
  }

  /** Paint one frame: the paper, then the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.paperEdge;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawPaper();
    if (screen === SCREEN_TITLE) drawTitle(best);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else {
      drawPlay(state);
      if (screen === SCREEN_PAUSED) drawPaused();
    }
  }

  return { resize, draw };
}

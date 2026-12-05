// Keyboard and pointer input. Letters the player types queue up as a string the loop
// drains each frame; one-shot presses (start or restart, pause) queue as bit flags and
// are taken once, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let letters = '';
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (/^Key[A-Z]$/.test(event.code)) {
      letters += event.code.slice(3).toLowerCase();
    } else return;
    event.preventDefault();
  });
  // A click or tap is a confirm: it starts and restarts, and never types a letter.
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The letters typed since the last call, in order, lowercase a-z. */
    takeLetters() {
      const taken = letters;
      letters = '';
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

// Backwords! — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. The look is ink on notebook paper: cream paper, navy ink, and a
// red pen for the backwards words.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second at any display rate. */
export const STEP = 1 / 60;

export const ROUND = {
  /** Ink on the clock when a round starts, in seconds. */
  startSeconds: 75,
  /** The ink bottle never holds more than this, however fast you type. */
  maxSeconds: 90,
  /** Ink a solved word pours back, in seconds. */
  solveBonusSeconds: 1.6,
  /** Ink a solved golden word pours back, in seconds. */
  goldenBonusSeconds: 4,
  /** Ink a wrong key spills, in seconds. */
  missPenaltySeconds: 1,
  /** At or below this many seconds the ink bar turns red and pulses. */
  lowInkSeconds: 15,
};

/** Points for one letter of a solved word, before the streak multiplier. */
export const POINTS_PER_LETTER = 10;

/** Every STREAK_PER_STEP solved words in a row raise the multiplier by one, to MAX_MULTIPLIER. */
export const STREAK_PER_STEP = 3;
export const MAX_MULTIPLIER = 5;

/**
 * Word lengths by words already solved: the round opens with short words and grows
 * longer ones as it warms up. Each tier is [first solve count, shortest, longest].
 */
export const TIERS = [
  [0, 4, 5],
  [5, 5, 7],
  [12, 6, 8],
  [20, 7, 10],
];

export const PALETTE = {
  paper: '#f6efdd',
  paperEdge: '#efe6cf',
  ruleLine: '#ddd2b4',
  marginLine: '#d98a80',
  ink: '#20303c',
  inkSoft: '#4a5a68',
  redPen: '#b3392e',
  greenPen: '#2e7d4f',
  goldPen: '#c07f13',
  tileFace: '#fffdf4',
  tileEdge: '#c9bc96',
  panel: '#fffaf0',
  panelEdge: '#20303c',
  barTrack: '#e3d7b8',
};

export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_WORD = '"Courier New", Courier, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'backwords.best';

// Emberfall Deck — every tuning number, colour and layout constant in one place.
// The playfield is a fixed 1280x480 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Screenshots are 1280x480.
export const FIELD = { width: 1280, height: 480 };

export const PLAYER_BASE = {
  maxHp: 70,
  energy: 3,
  handSize: 5,
  gold: 0,
};

export const RUN = {
  floors: 12, // floors 0..11; floor 11 is the boss, beating it ends the run
  restHealPct: 0.3,
  rewardChoices: 3,
};

/** Floor layouts: each entry lists the node types on that floor (left to right). */
export const FLOOR_TYPES = [
  ['battle'],
  ['battle', 'battle'],
  ['battle', 'battle'],
  ['rest', 'battle'],
  ['treasure', 'battle'],
  ['battle', 'battle'],
  ['elite', 'battle'],
  ['rest', 'battle'],
  ['battle', 'battle'],
  ['battle', 'battle'],
  ['elite', 'battle'],
  ['boss'],
];

export const PALETTE = {
  backdrop: '#171019',
  backdropTop: '#241428',
  backdropBottom: '#120d16',
  ember: '#ff7a2f',
  emberBright: '#ffb347',
  emberDeep: '#c2410c',
  gold: '#f2c94c',
  panel: '#241a2e',
  panelEdge: '#4a3560',
  text: '#f5efe6',
  muted: '#b8a8c4',
  dim: '#7d6b8a',
  hp: '#e5534b',
  hpBack: '#3a1a1c',
  block: '#5aa9e6',
  energy: '#38bdf8',
  cardAttack: '#8c2f2f',
  cardSkill: '#2f5d8c',
  cardPower: '#7c5a1e',
  cardBack: '#2b2138',
  enemyBody: '#6b4a8a',
  enemyElite: '#8a3d5c',
  enemyBoss: '#a83232',
  mapLine: '#6b5580',
  mapDone: '#8a7aa0',
  good: '#7bc96f',
  bad: '#ef5350',
  weak: '#b388eb',
  vuln: '#ff8a65',
  poison: '#9ccc65',
  strength: '#ffd54f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Card geometry on the 1280x480 field. */
export const CARD = { width: 118, height: 158, gap: 10, y: 300 };

/** Enemy drawing slots (centres) for 1, 2 or 3 enemies. */
export const ENEMY_SLOTS = [
  [900],
  [800, 1010],
  [720, 900, 1080],
];

export const PLAYER_POS = { x: 210, y: 190 };

/** Where the run's best victory is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-deck.best';
export const WINS_KEY = 'emberfall-deck.wins';

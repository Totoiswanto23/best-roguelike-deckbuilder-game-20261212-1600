// The card pool. Every card is data: the combat engine in game.js reads these
// fields, so a new card is one object, not new code. `up` holds the upgraded
// values (rest sites upgrade one card). Synergies are deliberate:
//  - Cinder Slash hits harder on Vulnerable enemies (Bash / Weakening Hex set it up)
//  - Ember Spark draws a card, feeding the 0-cost chain (Quick Step, Blood Pact)
//  - Poisoned Dagger + Immolate stack Poison; Leech Ember heals off aggression
//  - Flame Aura + Ember Heart are Powers that pay off over long fights
//  - Blood Pact trades HP for energy so big 2-cost cards land a turn early
export const CARDS = {
  strike: {
    id: 'strike', name: 'Strike', cost: 1, type: 'attack',
    text: 'Deal 6 damage.', dmg: 6, up: { dmg: 9 },
  },
  defend: {
    id: 'defend', name: 'Defend', cost: 1, type: 'skill',
    text: 'Gain 5 Block.', block: 5, up: { block: 8 },
  },
  bash: {
    id: 'bash', name: 'Bash', cost: 2, type: 'attack',
    text: 'Deal 8 damage. Apply 2 Vulnerable.', dmg: 8, vuln: 2, up: { dmg: 11, vuln: 3 },
  },
  emberSpark: {
    id: 'emberSpark', name: 'Ember Spark', cost: 0, type: 'attack',
    text: 'Deal 3 damage. Draw 1 card.', dmg: 3, draw: 1, up: { dmg: 5, draw: 1 },
  },
  cinderSlash: {
    id: 'cinderSlash', name: 'Cinder Slash', cost: 1, type: 'attack',
    text: 'Deal 5 damage. +4 if the enemy is Vulnerable.', dmg: 5, bonusVsVuln: 4, up: { dmg: 8, bonusVsVuln: 5 },
  },
  heavyBlow: {
    id: 'heavyBlow', name: 'Heavy Blow', cost: 2, type: 'attack',
    text: 'Deal 14 damage.', dmg: 14, up: { dmg: 18 },
  },
  immolate: {
    id: 'immolate', name: 'Immolate', cost: 2, type: 'attack',
    text: 'Deal 10 damage. Apply 2 Poison.', dmg: 10, poison: 2, up: { dmg: 13, poison: 3 },
  },
  fanFlames: {
    id: 'fanFlames', name: 'Fan the Flames', cost: 1, type: 'attack',
    text: 'Deal 2 damage and apply 1 Weak to ALL enemies.', dmg: 2, weak: 1, all: true, up: { dmg: 4, weak: 1 },
  },
  leechEmber: {
    id: 'leechEmber', name: 'Leech Ember', cost: 1, type: 'attack',
    text: 'Deal 4 damage. Heal 4 HP.', dmg: 4, heal: 4, up: { dmg: 6, heal: 6 },
  },
  poisonDagger: {
    id: 'poisonDagger', name: 'Poisoned Dagger', cost: 1, type: 'attack',
    text: 'Apply 4 Poison.', poison: 4, up: { poison: 6 },
  },
  ashShield: {
    id: 'ashShield', name: 'Ash Shield', cost: 1, type: 'skill',
    text: 'Gain 8 Block. Draw 1 card.', block: 8, draw: 1, up: { block: 11, draw: 1 },
  },
  quickStep: {
    id: 'quickStep', name: 'Quick Step', cost: 0, type: 'skill',
    text: 'Gain 4 Block. Draw 1 card.', block: 4, draw: 1, up: { block: 7, draw: 1 },
  },
  kindle: {
    id: 'kindle', name: 'Kindle', cost: 1, type: 'skill',
    text: 'Gain 2 Strength.', str: 2, up: { str: 3 },
  },
  weakenHex: {
    id: 'weakenHex', name: 'Weakening Hex', cost: 1, type: 'skill',
    text: 'Apply 2 Weak to ALL enemies.', weak: 2, all: true, up: { weak: 3 },
  },
  bloodPact: {
    id: 'bloodPact', name: 'Blood Pact', cost: 0, type: 'skill',
    text: 'Lose 3 HP. Gain 2 Energy.', loseHp: 3, energy: 2, up: { loseHp: 2, energy: 2 },
  },
  cauterize: {
    id: 'cauterize', name: 'Cauterize', cost: 1, type: 'skill',
    text: 'Heal 6 HP. Gain 4 Block.', heal: 6, block: 4, up: { heal: 9, block: 6 },
  },
  emberHeart: {
    id: 'emberHeart', name: 'Ember Heart', cost: 1, type: 'power',
    text: 'At the start of each turn, gain 3 Block.', power: 'emberHeart', up: { power: 'emberHeart', powerValue: 5 },
  },
  flameAura: {
    id: 'flameAura', name: 'Flame Aura', cost: 2, type: 'power',
    text: 'At the start of each turn, deal 3 damage to ALL enemies.', power: 'flameAura', up: { power: 'flameAura', powerValue: 5 },
  },
};

export const CARD_IDS = Object.keys(CARDS);

/** The starting deck: 4 Strike, 3 Defend, 1 Bash, 1 Ember Spark, 1 Kindle. */
export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike',
  'defend', 'defend', 'defend',
  'bash', 'emberSpark', 'kindle',
];

/** A deck entry is { id, upgraded }. `def()` resolves it to its card data. */
export function cardDef(entry) {
  const base = CARDS[entry.id];
  if (!entry.upgraded) return base;
  return { ...base, ...base.up };
}

export function makeCard(id) {
  return { id, upgraded: false };
}

/** Relics handed out by treasure rooms. Each changes one rule of the run. */
export const RELICS = {
  emberCore: { id: 'emberCore', name: 'Ember Core', text: '+1 Energy every turn.' },
  swiftQuill: { id: 'swiftQuill', name: 'Swift Quill', text: 'Draw +1 card each turn.' },
  spikedMantle: { id: 'spikedMantle', name: 'Spiked Mantle', text: 'Attackers take 3 damage.' },
  warmStone: { id: 'warmStone', name: 'Warm Stone', text: 'Heal 8 HP after each combat.' },
  ironHeart: { id: 'ironHeart', name: 'Iron Heart', text: '+8 Max HP, heal 8 HP now.' },
  stonePlate: { id: 'stonePlate', name: 'Stone Plate', text: 'Start each combat with 6 Block.' },
};

export const RELIC_IDS = Object.keys(RELICS);

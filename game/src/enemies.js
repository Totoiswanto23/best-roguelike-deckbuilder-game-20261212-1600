// The enemy roster. Each enemy is data plus a pattern: a list of intents it
// cycles through, so its next move is always telegraphed before it hits.
// Intent kinds: attack (deal damage), block (gain Block), buff (+Strength),
// debuff (apply Weak to the player), poison (damage + Poison), charge
// (telegraph: the NEXT intent is the big hit), summon (call a Wisp).
// `shape` picks how the renderer draws it; `color` tints it.
export const ENEMIES = {
  cinderRat: {
    id: 'cinderRat', name: 'Cinder Rat', hp: 13, shape: 'rat', color: '#8a6d4b',
    pattern: [{ kind: 'attack', value: 4 }, { kind: 'attack', value: 5 }],
  },
  ashImp: {
    id: 'ashImp', name: 'Ash Imp', hp: 16, shape: 'imp', color: '#b5651d',
    pattern: [{ kind: 'attack', value: 5 }, { kind: 'debuff', value: 1 }, { kind: 'attack', value: 6 }],
  },
  emberHound: {
    id: 'emberHound', name: 'Ember Hound', hp: 22, shape: 'hound', color: '#c2410c',
    pattern: [{ kind: 'attack', value: 6 }, { kind: 'charge' }, { kind: 'attack', value: 12 }],
  },
  slagGolem: {
    id: 'slagGolem', name: 'Slag Golem', hp: 30, shape: 'golem', color: '#7d8597',
    pattern: [{ kind: 'block', value: 9 }, { kind: 'attack', value: 7 }, { kind: 'attack', value: 8 }],
  },
  cursedWisp: {
    id: 'cursedWisp', name: 'Cursed Wisp', hp: 15, shape: 'wisp', color: '#9ccc65',
    pattern: [{ kind: 'poison', value: 2 }, { kind: 'attack', value: 3 }, { kind: 'buff', value: 2 }, { kind: 'attack', value: 6 }],
  },
  flameCultist: {
    id: 'flameCultist', name: 'Flame Cultist', hp: 24, shape: 'cultist', color: '#7e57c2',
    pattern: [{ kind: 'buff', value: 2 }, { kind: 'attack', value: 8 }, { kind: 'attack', value: 8 }, { kind: 'debuff', value: 1 }],
  },
  moltenKnight: {
    id: 'moltenKnight', name: 'Molten Knight', hp: 48, shape: 'knight', color: '#8a3d5c', elite: true,
    pattern: [{ kind: 'block', value: 10 }, { kind: 'attack', value: 10 }, { kind: 'charge' }, { kind: 'attack', value: 16 }],
  },
  ashenDragon: {
    id: 'ashenDragon', name: 'Ashen Dragon', hp: 78, shape: 'dragon', color: '#a83232', boss: true,
    pattern: [
      { kind: 'attack', value: 8 },
      { kind: 'charge' },
      { kind: 'attack', value: 15 },
      { kind: 'summon' },
      { kind: 'buff', value: 3 },
      { kind: 'attack', value: 11 },
    ],
  },
};

export const ENEMY_IDS = Object.keys(ENEMIES);

/** Which enemies can appear in a normal battle (act scales the pool). */
export const NORMAL_POOL = ['cinderRat', 'ashImp', 'emberHound', 'slagGolem', 'cursedWisp', 'flameCultist'];
export const LATE_POOL = ['emberHound', 'slagGolem', 'cursedWisp', 'flameCultist', 'ashImp'];
export const ELITE_ID = 'moltenKnight';
export const BOSS_ID = 'ashenDragon';
export const MINION_ID = 'cursedWisp';

/** Human-readable intent label for the bubble above an enemy. */
export function intentLabel(intent) {
  switch (intent.kind) {
    case 'attack': return `${intent.value}`;
    case 'block': return `+${intent.value}`;
    case 'buff': return `+${intent.value} STR`;
    case 'debuff': return 'WEAK';
    case 'poison': return `POISON ${intent.value}`;
    case 'charge': return 'CHARGE…';
    case 'summon': return 'SUMMON';
    default: return '?';
  }
}

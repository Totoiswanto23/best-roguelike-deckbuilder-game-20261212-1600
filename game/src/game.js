// Emberfall Deck — the whole game state machine. No DOM, no window: this file
// runs in the browser and in Node (soak), driven only by the seeded rng.
// Screens: title, map, combat, reward, rest, treasure, victory, gameover.
// The UI (input.js / render.js) and the tests call the same methods.
import { FIELD, PLAYER_BASE, RUN, FLOOR_TYPES } from './config.js';
import { createRandom, shuffle, pick } from './random.js';
import { CARDS, CARD_IDS, STARTER_DECK, cardDef, makeCard, RELICS, RELIC_IDS } from './cards.js';
import { ENEMIES, NORMAL_POOL, LATE_POOL, ELITE_ID, BOSS_ID, MINION_ID } from './enemies.js';

const NO_AUDIO = {
  click() {}, draw() {}, hit() {}, block() {}, coin() {}, heal() {}, power() {}, victory() {}, defeat() {},
};

function buildMap(rng) {
  const floors = FLOOR_TYPES.map((types, floor) => types.map((type, i) => {
    const count = types.length;
    const y = count === 1 ? 245 : 170 + i * 150;
    return {
      id: `f${floor}n${i}`, floor, type,
      x: 120 + floor * 96, y,
      done: false,
    };
  }));
  return { floors, currentFloor: -1, currentNode: null };
}

function availableNodes(state) {
  const next = state.map.currentFloor + 1;
  if (next >= state.map.floors.length) return [];
  return state.map.floors[next].filter((n) => !n.done);
}

function livingEnemies(combat) {
  return combat.enemies.filter((e) => e.hp > 0);
}

function makeEnemy(id) {
  const def = ENEMIES[id];
  return {
    id, def, name: def.name, hp: def.hp, maxHp: def.hp,
    block: 0, weak: 0, vuln: 0, str: 0, poison: 0,
    patternIdx: 0, hitFlash: 0, dead: false,
  };
}

function enemyIntent(enemy) {
  return enemy.def.pattern[enemy.patternIdx % enemy.def.pattern.length];
}

export function createGame(rng, audio) {
  const sound = audio || NO_AUDIO;
  const state = {
    screen: 'title',
    seed: 0,
    time: 0,
    run: null,
    map: null,
    combat: null,
    reward: null,
    treasure: null,
    rest: null,
    log: [],
    floaters: [],
    shake: 0,
    selectedCard: -1,
    message: '',
  };

  function log(msg) {
    state.log.push(msg);
    if (state.log.length > 6) state.log.shift();
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text: String(text), color, life: 1.1, maxLife: 1.1 });
  }

  function hasRelic(id) {
    return state.run && state.run.relics.some((r) => r.id === id);
  }

  function maxEnergy() {
    return PLAYER_BASE.energy + (hasRelic('emberCore') ? 1 : 0);
  }

  function handSize() {
    return PLAYER_BASE.handSize + (hasRelic('swiftQuill') ? 1 : 0);
  }

  function enemyX(index, count) {
    const slots = [[900], [800, 1010], [720, 900, 1080]][Math.min(count, 3) - 1] || [900];
    return slots[Math.min(index, slots.length - 1)];
  }

  // ---------- run setup ----------

  function startRun(seed) {
    const useSeed = Number.isInteger(seed) ? seed : Math.floor(Math.random() * 4294967296);
    state.seed = useSeed;
    state.rng = createRandom(useSeed);
    state.run = {
      hp: PLAYER_BASE.maxHp, maxHp: PLAYER_BASE.maxHp,
      gold: 0, deck: STARTER_DECK.map(makeCard), relics: [],
      floorsCleared: 0, kills: 0, cardsPlayed: 0, damageDealt: 0, turns: 0,
      weak: 0, str: 0, poison: 0, block: 0,
    };
    state.map = buildMap(state.rng);
    state.combat = null;
    state.reward = null;
    state.treasure = null;
    state.rest = null;
    state.selectedCard = -1;
    state.floaters = [];
    state.log = [];
    state.screen = 'map';
    log('The ember road begins. Pick a room.');
  }

  // ---------- map ----------

  function chooseNode(nodeId) {
    if (state.screen !== 'map') return false;
    const avail = availableNodes(state);
    const node = avail.find((n) => n.id === nodeId);
    if (!node) return false;
    node.done = true;
    state.map.currentFloor = node.floor;
    state.map.currentNode = node;
    state.run.floorsCleared += 1;
    sound.click();
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      startCombat(node.type);
    } else if (node.type === 'rest') {
      state.rest = { healed: false, upgraded: false };
      state.screen = 'rest';
      log('A quiet campfire. Rest a while.');
    } else if (node.type === 'treasure') {
      grantRelic();
    }
    return true;
  }

  function grantRelic() {
    const owned = new Set(state.run.relics.map((r) => r.id));
    const pool = RELIC_IDS.filter((id) => !owned.has(id));
    const id = pool.length ? pick(state.rng, pool) : pick(state.rng, RELIC_IDS);
    const relic = { ...RELICS[id] };
    state.run.relics.push(relic);
    if (id === 'ironHeart') {
      state.run.maxHp += 8;
      state.run.hp = Math.min(state.run.maxHp, state.run.hp + 8);
    }
    state.treasure = { relic };
    state.screen = 'treasure';
    sound.coin();
    log(`Treasure! Found ${relic.name} — ${relic.text}`);
  }

  function continueFromTreasure() {
    if (state.screen !== 'treasure') return false;
    state.treasure = null;
    state.screen = 'map';
    sound.click();
    return true;
  }

  function restHeal() {
    if (state.screen !== 'rest' || state.rest.healed) return false;
    const amount = Math.floor(state.run.maxHp * RUN.restHealPct);
    state.run.hp = Math.min(state.run.maxHp, state.run.hp + amount);
    state.rest.healed = true;
    sound.heal();
    floater(210, 130, `+${amount} HP`, '#7bc96f');
    log(`Rested by the fire. +${amount} HP.`);
    state.screen = 'map';
    return true;
  }

  function restUpgrade() {
    if (state.screen !== 'rest' || state.rest.upgraded) return false;
    const candidates = state.run.deck.filter((c) => !c.upgraded);
    if (!candidates.length) return false;
    const card = pick(state.rng, candidates);
    card.upgraded = true;
    state.rest.upgraded = true;
    sound.power();
    log(`Upgraded ${CARDS[card.id].name} at the campfire.`);
    state.screen = 'map';
    return true;
  }

  // ---------- combat ----------

  function pickBattleEnemies(kind, floor) {
    const rng = state.rng;
    if (kind === 'boss') return [BOSS_ID];
    if (kind === 'elite') {
      return rng() < 0.5 ? [ELITE_ID] : [ELITE_ID, 'cursedWisp'];
    }
    const pool = floor >= 6 ? LATE_POOL : NORMAL_POOL;
    const first = pick(rng, pool);
    if (rng() < 0.55) {
      let second = pick(rng, pool);
      let guard = 0;
      while (second === first && guard < 5) { second = pick(rng, pool); guard += 1; }
      return [first, second];
    }
    return [first];
  }

  function startCombat(kind) {
    const floor = state.map.currentFloor;
    const ids = pickBattleEnemies(kind, floor);
    const combat = {
      kind, turn: 0,
      enemies: ids.map(makeEnemy),
      hand: [], drawPile: [], discard: [], exhaust: [],
      energy: 0, maxEnergy: maxEnergy(),
      powers: [],
      over: false, won: false,
    };
    // The road gets harder the deeper you go: later floors bring tougher,
    // harder-hitting enemies (the boss floor hardest of all).
    for (const enemy of combat.enemies) {
      const scale = 1 + floor * 0.025 + (kind === 'boss' ? 0.1 : 0);
      enemy.maxHp = Math.round(enemy.maxHp * scale);
      enemy.hp = enemy.maxHp;
      if (floor >= 8) enemy.str += 1;
      if (kind === 'boss') enemy.str += 1;
    }
    state.combat = combat;
    state.run.block = 0;
    state.run.weak = 0;
    state.run.str = 0;
    state.run.poison = 0;
    state.combat.drawPile = shuffle(state.rng, state.run.deck);
    if (hasRelic('stonePlate')) state.run.block = 6;
    state.screen = 'combat';
    log(kind === 'boss' ? 'The Ashen Dragon wakes!' : kind === 'elite' ? 'An elite blocks the road!' : 'Enemies approach!');
    startTurn();
  }

  function drawCards(n) {
    const combat = state.combat;
    for (let i = 0; i < n; i += 1) {
      if (combat.drawPile.length === 0) {
        if (combat.discard.length === 0) break;
        combat.drawPile = shuffle(state.rng, combat.discard);
        combat.discard = [];
      }
      combat.hand.push(combat.drawPile.pop());
    }
  }

  function startTurn() {
    const combat = state.combat;
    const run = state.run;
    combat.turn += 1;
    run.turns += 1;
    // Block from last turn fades — except on the first turn, where a relic's
    // opening Block (Stone Plate) must survive until the enemies act.
    if (combat.turn > 1) run.block = 0;
    combat.energy = combat.maxEnergy;
    // Poison ticks on the player at the start of their turn.
    if (run.poison > 0) {
      const dmg = run.poison;
      run.hp = Math.max(0, run.hp - dmg);
      floater(210, 120, `-${dmg} poison`, '#9ccc65');
      run.poison = Math.max(0, run.poison - 1);
    }
    // Powers fire at the start of the turn.
    for (const power of combat.powers) {
      if (power.power === 'emberHeart') {
        run.block += power.powerValue || 3;
        floater(210, 150, `+${power.powerValue || 3} Block`, '#5aa9e6');
      } else if (power.power === 'flameAura') {
        const dmg = power.powerValue || 3;
        for (const e of livingEnemies(combat)) damageEnemy(e, dmg, true);
      }
    }
    drawCards(handSize());
    state.selectedCard = -1;
    sound.draw();
    checkCombatEnd();
  }

  function damageEnemy(enemy, amount, ignoreWeak) {
    const run = state.run;
    let dmg = Math.max(0, Math.floor(amount + run.str));
    if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
    if (!ignoreWeak && run.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (dmg <= 0) dmg = amount > 0 ? 1 : 0;
    const blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked;
    const dealt = dmg - blocked;
    enemy.hp = Math.max(0, enemy.hp - dealt);
    run.damageDealt += dealt;
    const idx = state.combat.enemies.indexOf(enemy);
    floater(enemyX(idx, state.combat.enemies.length), 120, dealt > 0 ? `-${dealt}` : 'Blocked', dealt > 0 ? '#ffb347' : '#5aa9e6');
    enemy.hitFlash = 0.25;
    if (dealt >= 10) state.shake = Math.max(state.shake, 6);
    if (enemy.hp <= 0 && !enemy.dead) {
      enemy.dead = true;
      run.kills += 1;
      run.gold += 8;
      log(`${enemy.name} falls! +8 gold.`);
    }
    return dealt;
  }

  function damagePlayer(amount, source) {
    const run = state.run;
    let dmg = Math.max(0, amount + (source ? source.str : 0));
    if (source && source.weak > 0) dmg = Math.floor(dmg * 0.75);
    const blocked = Math.min(run.block, dmg);
    run.block -= blocked;
    const dealt = dmg - blocked;
    run.hp = Math.max(0, run.hp - dealt);
    floater(210, 120, dealt > 0 ? `-${dealt}` : 'Blocked', dealt > 0 ? '#ef5350' : '#5aa9e6');
    if (dealt >= 8) state.shake = Math.max(state.shake, 5);
    return dealt;
  }

  function playCard(handIndex, targetIndex) {
    const combat = state.combat;
    if (state.screen !== 'combat' || !combat || combat.over) return { ok: false, reason: 'not in combat' };
    const entry = combat.hand[handIndex];
    if (!entry) return { ok: false, reason: 'no such card' };
    const def = cardDef(entry);
    if (def.cost > combat.energy) return { ok: false, reason: 'not enough energy' };
    const living = livingEnemies(combat);
    if (!living.length) return { ok: false, reason: 'no enemies' };
    let target = null;
    if (!def.all && def.type === 'attack') {
      target = combat.enemies[targetIndex];
      if (!target || target.hp <= 0) target = living[0];
    }
    combat.energy -= def.cost;
    state.run.cardsPlayed += 1;
    // Remove from hand first: draws below must not redraw this card.
    combat.hand.splice(handIndex, 1);
    state.selectedCard = -1;

    if (def.type === 'power') {
      combat.powers.push(def);
      sound.power();
      log(`${def.name} burns steady — a Power for this fight.`);
      return { ok: true };
    }

    if (def.dmg) {
      const targets = def.all ? living : [target];
      for (const e of targets) {
        let dmg = def.dmg;
        if (def.bonusVsVuln && e.vuln > 0) dmg += def.bonusVsVuln;
        damageEnemy(e, dmg, false);
      }
      sound.hit();
    }
    if (def.block) {
      state.run.block += def.block;
      floater(210, 150, `+${def.block} Block`, '#5aa9e6');
      sound.block();
    }
    if (def.draw) drawCards(def.draw);
    if (def.heal) {
      state.run.hp = Math.min(state.run.maxHp, state.run.hp + def.heal);
      floater(210, 120, `+${def.heal} HP`, '#7bc96f');
      sound.heal();
    }
    if (def.energy) combat.energy += def.energy;
    if (def.loseHp) {
      state.run.hp = Math.max(1, state.run.hp - def.loseHp);
      floater(210, 120, `-${def.loseHp} HP`, '#ef5350');
    }
    if (def.str) {
      state.run.str += def.str;
      log(`Strength +${def.str}.`);
    }
    if (def.weak || def.poison || def.vuln) {
      const targets = def.all ? living : [target];
      for (const e of targets) {
        if (def.weak) e.weak += def.weak;
        if (def.poison) e.poison += def.poison;
        if (def.vuln) e.vuln += def.vuln;
      }
      if (def.poison) log(`${target ? target.name : 'Enemies'} poisoned.`);
    }
    combat.discard.push(entry);
    if (!def.dmg && !def.block) sound.click();
    checkCombatEnd();
    return { ok: true };
  }

  function enemyAct(enemy) {
    const intent = enemyIntent(enemy);
    const run = state.run;
    // Poison ticks on the enemy at the start of its action.
    if (enemy.poison > 0) {
      const dmg = enemy.poison;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      const idx = state.combat.enemies.indexOf(enemy);
      floater(enemyX(idx, state.combat.enemies.length), 120, `-${dmg} poison`, '#9ccc65');
      enemy.poison = Math.max(0, enemy.poison - 1);
      if (enemy.hp <= 0 && !enemy.dead) {
        enemy.dead = true;
        run.kills += 1;
        run.gold += 8;
        log(`${enemy.name} succumbs to poison! +8 gold.`);
      }
      if (enemy.hp <= 0) { enemy.patternIdx += 1; return; }
    }
    switch (intent.kind) {
      case 'attack': {
        const dealt = damagePlayer(intent.value, enemy);
        sound.hit();
        if (dealt > 0 && hasRelic('spikedMantle')) {
          enemy.hp = Math.max(0, enemy.hp - 3);
          const idx = state.combat.enemies.indexOf(enemy);
          floater(enemyX(idx, state.combat.enemies.length), 120, '-3 thorns', '#ffb347');
          if (enemy.hp <= 0 && !enemy.dead) {
            enemy.dead = true;
            run.kills += 1;
            run.gold += 8;
          }
        }
        log(`${enemy.name} strikes for ${intent.value}.`);
        break;
      }
      case 'block':
        enemy.block += intent.value;
        sound.block();
        log(`${enemy.name} raises ${intent.value} Block.`);
        break;
      case 'buff':
        enemy.str += intent.value;
        log(`${enemy.name} grows stronger (+${intent.value}).`);
        break;
      case 'debuff':
        run.weak += intent.value;
        log(`${enemy.name} weakens you.`);
        break;
      case 'poison':
        run.poison += intent.value;
        damagePlayer(intent.value, enemy);
        log(`${enemy.name} spits venom.`);
        break;
      case 'charge':
        log(`${enemy.name} gathers embers… a big hit is coming!`);
        break;
      case 'summon': {
        const alive = livingEnemies(state.combat);
        if (alive.length < 3) {
          const wisp = makeEnemy(MINION_ID);
          state.combat.enemies.push(wisp);
          log(`${enemy.name} summons a Cursed Wisp!`);
        } else {
          damagePlayer(5, enemy);
          log(`${enemy.name} lashes out instead.`);
        }
        break;
      }
      default:
        break;
    }
    enemy.patternIdx += 1;
  }

  function endTurn() {
    const combat = state.combat;
    if (state.screen !== 'combat' || !combat || combat.over) return false;
    // Discard the hand, then every living enemy acts.
    combat.discard.push(...combat.hand);
    combat.hand = [];
    state.selectedCard = -1;
    for (const enemy of [...combat.enemies]) {
      if (enemy.hp <= 0) continue;
      enemyAct(enemy);
      if (state.run.hp <= 0) break;
    }
    if (state.run.hp <= 0) {
      combat.over = true;
      state.screen = 'gameover';
      sound.defeat();
      log('The embers die. The run is over.');
      return true;
    }
    if (checkCombatEnd()) return true;
    // Statuses tick down at the end of the round.
    state.run.weak = Math.max(0, state.run.weak - 1);
    for (const e of combat.enemies) {
      e.weak = Math.max(0, e.weak - 1);
      e.vuln = Math.max(0, e.vuln - 1);
    }
    startTurn();
    return true;
  }

  function checkCombatEnd() {
    const combat = state.combat;
    if (!combat || combat.over) return false;
    if (livingEnemies(combat).length > 0) return false;
    combat.over = true;
    combat.won = true;
    const kind = combat.kind;
    state.run.gold += kind === 'boss' ? 40 : kind === 'elite' ? 25 : 12;
    sound.coin();
    if (hasRelic('warmStone')) {
      state.run.hp = Math.min(state.run.maxHp, state.run.hp + 8);
      log('Warm Stone mends 8 HP.');
    }
    if (kind === 'boss') {
      state.screen = 'victory';
      sound.victory();
      log('The Ashen Dragon is ash. VICTORY!');
      return true;
    }
    // Card reward: 3 distinct cards, seeded.
    const pool = shuffle(state.rng, CARD_IDS);
    state.reward = { choices: pool.slice(0, RUN.rewardChoices) };
    state.screen = 'reward';
    log('Victory! Choose a card for your deck.');
    return true;
  }

  function chooseReward(index) {
    if (state.screen !== 'reward' || !state.reward) return false;
    const id = state.reward.choices[index];
    if (id) {
      state.run.deck.push(makeCard(id));
      log(`${CARDS[id].name} joins the deck.`);
    } else {
      log('Skipped the reward.');
    }
    state.reward = null;
    state.screen = 'map';
    sound.click();
    return true;
  }

  // ---------- lifecycle ----------

  function restart() {
    startRun(state.seed);
  }

  function update(dt) {
    state.time += dt;
    for (const f of state.floaters) f.life -= dt;
    state.floaters = state.floaters.filter((f) => f.life > 0);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.combat) {
      for (const e of state.combat.enemies) {
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      }
    }
  }

  return {
    state,
    startRun,
    chooseNode,
    continueFromTreasure,
    restHeal,
    restUpgrade,
    playCard,
    endTurn,
    chooseReward,
    restart,
    update,
    availableNodes: () => availableNodes(state),
    enemyIntent,
    enemyX,
    maxEnergy,
    handSize,
  };
}

/** One greedy autopilot move. Returns false when the run is over (victory/gameover). */
export function autopilotAct(game) {
  const s = game.state;
  if (s.screen === 'title') { game.startRun(); return true; }
  if (s.screen === 'map') {
    const avail = game.availableNodes();
    if (!avail.length) return false;
    game.chooseNode(avail[0].id);
    return true;
  }
  if (s.screen === 'combat') {
    const combat = s.combat;
    if (!combat || combat.over) return false;
    // Play every affordable card, best first: powers, then attacks on the
    // weakest living enemy, then skills. Repeat until nothing is affordable.
    for (let guard = 0; guard < 30; guard += 1) {
      const living = combat.enemies.filter((e) => e.hp > 0);
      if (!living.length) break;
      let bestIdx = -1;
      let bestScore = -1;
      combat.hand.forEach((entry, i) => {
        const def = cardDef(entry);
        if (def.cost > combat.energy) return;
        let score = 0;
        if (def.type === 'power') score = 50;
        else if (def.type === 'attack') score = 40 + (def.dmg || 0) + (def.poison || 0) * 2;
        else score = 20 + (def.block || 0) + (def.draw || 0) * 5 + (def.str || 0) * 10;
        if (def.cost === 0) score += 5;
        if (score > bestScore) { bestScore = score; bestIdx = i; }
      });
      if (bestIdx < 0) break;
      const target = combat.enemies.indexOf(living.reduce((a, b) => (a.hp <= b.hp ? a : b)));
      game.playCard(bestIdx, target);
      if (s.screen !== 'combat') return true;
    }
    game.endTurn();
    return true;
  }
  if (s.screen === 'reward') { game.chooseReward(0); return true; }
  if (s.screen === 'rest') {
    if (s.run.hp < s.run.maxHp * 0.75) game.restHeal();
    else game.restUpgrade();
    return true;
  }
  if (s.screen === 'treasure') { game.continueFromTreasure(); return true; }
  return false;
}

/** Play a whole run with the autopilot. Returns { result, turns, log }. */
export function runAutopilot(game, maxActs = 4000) {
  let acts = 0;
  while (acts < maxActs) {
    if (game.state.screen === 'victory') return { result: 'victory', acts };
    if (game.state.screen === 'gameover') return { result: 'gameover', acts };
    if (!autopilotAct(game)) return { result: 'stuck:' + game.state.screen, acts };
    acts += 1;
  }
  return { result: 'stuck:act-cap', acts };
}

export { FIELD };

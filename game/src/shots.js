// The screenshot scenes behind ?shot=start|play|action|end. Each one plays the
// real rules forward from a fresh run for a fixed seed, steered by the game's
// own autopilot, so the frame is what a short run really looks like and the
// same seed always gives the same frame.
//   start  — combat, turn 2: a full hand, damaged enemies, intents up, energy 3/3
//   play   — the same combat, frozen right after a Heavy Blow lands (damage
//            number + hit flash on the enemy)
//   action — the map of rooms after the first battle, next rooms glowing
//   end    — a full autopilot run to victory (seed 7 wins) or game over
import { autopilotAct, runAutopilot } from './game.js';
import { cardDef } from './cards.js';

const START_SEED = 7;
const END_SEED = 3; // soak: seed 3 wins the run (30 HP left); seed 7 dies at the boss

/** Play the first combat gently through turn 1, then stop at the fresh turn 2.
 * Only one card is played in turn 1 (no enemy can die to a single hit), so
 * both enemies are still standing for the cover — a full hand, two enemies
 * with intents, energy 3/3. */
function reachTurnTwo(game) {
  game.startRun(START_SEED);
  // Map -> first battle.
  autopilotAct(game);
  const combat = game.state.combat;
  // Play a single affordable attack on the weakest enemy.
  let played = 0;
  for (let guard = 0; guard < 10 && played < 1; guard += 1) {
    const c = game.state.combat;
    if (!c || game.state.screen !== 'combat') break;
    const living = c.enemies.filter((e) => e.hp > 0);
    if (!living.length) break;
    let idx = -1;
    c.hand.forEach((entry, i) => {
      const def = cardDef(entry);
      if (idx < 0 && def.type === 'attack' && def.cost <= c.energy) idx = i;
    });
    if (idx < 0) break;
    const target = c.enemies.indexOf(living.reduce((a, b) => (a.hp <= b.hp ? a : b)));
    game.playCard(idx, target);
    played += 1;
  }
  game.endTurn();
  // Frozen damage numbers from turn 1 would hang in mid-air (no update loop
  // runs in shot mode), so clear them; the play shot adds its own back.
  // The turn-1 hit flash would freeze as a grey halo too — clear it as well.
  game.state.floaters = [];
  for (const e of game.state.combat.enemies) e.hitFlash = 0;
  void combat;
}

export function stageShot(name, game) {
  if (name === 'action') {
    game.startRun(START_SEED);
    autopilotAct(game); // choose the first battle room
    // Win the battle, pick the reward — land back on the map.
    let guard = 0;
    while (game.state.screen !== 'map' && guard < 200) {
      autopilotAct(game);
      guard += 1;
    }
    return { screen: 'map' };
  }
  if (name === 'end') {
    game.startRun(END_SEED);
    const outcome = runAutopilot(game);
    return { screen: game.state.screen, outcome: outcome.result };
  }
  if (name === 'play') {
    reachTurnTwo(game);
    const combat = game.state.combat;
    // Find a Heavy Blow in hand (draw into it if needed by playing 0-costs);
    // if none is there, play the strongest attack instead.
    let idx = combat.hand.findIndex((entry) => cardDef(entry).id === 'heavyBlow');
    if (idx < 0) {
      let best = -1;
      let bestDmg = -1;
      combat.hand.forEach((entry, i) => {
        const def = cardDef(entry);
        if (def.type === 'attack' && (def.dmg || 0) > bestDmg && def.cost <= combat.energy) {
          bestDmg = def.dmg || 0;
          best = i;
        }
      });
      idx = best;
    }
    if (idx >= 0) {
      const living = combat.enemies.filter((e) => e.hp > 0);
      const target = combat.enemies.indexOf(living.reduce((a, b) => (a.hp <= b.hp ? a : b)));
      game.playCard(idx, target);
      // Freeze the hit: keep the damage number and the flash up for the shot.
      for (const f of game.state.floaters) f.life = Math.max(f.life, 0.9);
      for (const e of combat.enemies) if (e.hitFlash > 0) e.hitFlash = 0.25;
    }
    return { screen: 'combat' };
  }
  // Default: start — the cover.
  reachTurnTwo(game);
  return { screen: 'combat' };
}

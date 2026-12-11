// Mouse + keyboard input, translated into game calls. Every clickable thing
// on the 1280x480 field has a hit test here; the renderer draws the same
// geometry, so what you see is what you can click.
import { FIELD, CARD } from './config.js';
import { cardDef } from './cards.js';

/** Logical (1280x480) coordinates of a pointer event on the canvas. */
function logicalPos(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
    y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
  };
}

function handHit(state, x, y) {
  const combat = state.combat;
  if (!combat) return -1;
  const n = combat.hand.length;
  const totalW = n * CARD.width + (n - 1) * CARD.gap;
  const x0 = (FIELD.width - totalW) / 2;
  for (let i = 0; i < n; i += 1) {
    const cx = x0 + i * (CARD.width + CARD.gap);
    const raised = state.selectedCard === i ? 26 : 0;
    if (x >= cx && x <= cx + CARD.width && y >= CARD.y - raised && y <= CARD.y + CARD.height) return i;
  }
  return -1;
}

function enemyHit(state, x, y) {
  const combat = state.combat;
  if (!combat) return -1;
  const count = combat.enemies.length;
  const slots = [[900], [800, 1010], [720, 900, 1080]][Math.min(count, 3) - 1];
  for (let i = 0; i < combat.enemies.length; i += 1) {
    const e = combat.enemies[i];
    if (e.hp <= 0) continue;
    const cx = slots[Math.min(i, slots.length - 1)];
    const scale = e.def.boss ? 1.35 : e.def.elite ? 1.15 : 1;
    if (Math.abs(x - cx) < 60 * scale && y > 110 && y < 260) return i;
  }
  return -1;
}

export function createInput(canvas, game, audio) {
  const state = game.state;
  let hoverCard = -1;
  let mouse = { x: 0, y: 0 };

  function clickTitle(x, y) {
    if (x >= FIELD.width / 2 - 130 && x <= FIELD.width / 2 + 130 && y >= 300 && y <= 354) {
      game.startRun();
      return true;
    }
    return false;
  }

  function clickCombat(x, y) {
    // End Turn button.
    if (x >= 1006 && x <= 1156 && y >= 396 && y <= 442) {
      game.endTurn();
      return true;
    }
    const cardIdx = handHit(state, x, y);
    if (cardIdx >= 0) {
      const entry = state.combat.hand[cardIdx];
      const def = cardDef(entry);
      if (state.selectedCard === cardIdx) {
        // Clicking the selected card again plays it (self/all cards, or the
        // weakest enemy for attacks).
        if (def.type !== 'attack' || def.all) game.playCard(cardIdx, -1);
        else {
          const living = state.combat.enemies.map((e, i) => ({ e, i })).filter((o) => o.e.hp > 0);
          const weakest = living.reduce((a, b) => (a.e.hp <= b.e.hp ? a : b));
          game.playCard(cardIdx, weakest.i);
        }
      } else {
        state.selectedCard = cardIdx;
        audio.click();
      }
      return true;
    }
    const enemyIdx = enemyHit(state, x, y);
    if (enemyIdx >= 0 && state.selectedCard >= 0) {
      game.playCard(state.selectedCard, enemyIdx);
      return true;
    }
    if (enemyIdx >= 0) return true; // clicked an enemy with nothing selected
    state.selectedCard = -1;
    return false;
  }

  function clickMap(x, y) {
    for (const floor of state.map.floors) {
      for (const node of floor) {
        const dx = x - node.x;
        const dy = y - node.y;
        if (dx * dx + dy * dy <= 24 * 24) {
          game.chooseNode(node.id);
          return true;
        }
      }
    }
    return false;
  }

  function clickReward(x, y) {
    const reward = state.reward;
    if (!reward) return false;
    const totalW = 3 * CARD.width + 2 * 24;
    let cx = (FIELD.width - totalW) / 2;
    for (let i = 0; i < reward.choices.length; i += 1) {
      if (x >= cx && x <= cx + CARD.width && y >= 160 && y <= 160 + CARD.height) {
        game.chooseReward(i);
        return true;
      }
      cx += CARD.width + 24;
    }
    if (x >= FIELD.width / 2 - 60 && x <= FIELD.width / 2 + 60 && y >= 360 && y <= 400) {
      game.chooseReward(-1);
      return true;
    }
    return false;
  }

  function clickRest(x, y) {
    if (y >= 190 && y <= 300) {
      if (x >= FIELD.width / 2 - 260 && x <= FIELD.width / 2 - 20) { game.restHeal(); return true; }
      if (x >= FIELD.width / 2 + 20 && x <= FIELD.width / 2 + 260) { game.restUpgrade(); return true; }
    }
    return false;
  }

  function clickTreasure(x, y) {
    if (x >= FIELD.width / 2 - 80 && x <= FIELD.width / 2 + 80 && y >= 330 && y <= 374) {
      game.continueFromTreasure();
      return true;
    }
    return false;
  }

  function clickEnd(x, y) {
    if (x >= FIELD.width / 2 - 110 && x <= FIELD.width / 2 + 110 && y >= 372 && y <= 416) {
      game.restart();
      return true;
    }
    return false;
  }

  function onClick(event) {
    const pos = logicalPos(canvas, event);
    const screen = state.screen;
    if (screen === 'title') clickTitle(pos.x, pos.y);
    else if (screen === 'combat') clickCombat(pos.x, pos.y);
    else if (screen === 'map') clickMap(pos.x, pos.y);
    else if (screen === 'reward') clickReward(pos.x, pos.y);
    else if (screen === 'rest') clickRest(pos.x, pos.y);
    else if (screen === 'treasure') clickTreasure(pos.x, pos.y);
    else if (screen === 'victory' || screen === 'gameover') clickEnd(pos.x, pos.y);
  }

  function onMove(event) {
    const pos = logicalPos(canvas, event);
    mouse = pos;
    hoverCard = state.screen === 'combat' ? handHit(state, pos.x, pos.y) : -1;
  }

  function onKey(event) {
    const screen = state.screen;
    if (event.key === 'm' || event.key === 'M') {
      audio.toggleMute();
      return;
    }
    if (screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
      game.startRun();
      return;
    }
    if ((screen === 'victory' || screen === 'gameover') && (event.key === 'r' || event.key === 'R' || event.key === 'Enter')) {
      game.restart();
      return;
    }
    if (screen !== 'combat') return;
    if (event.key === ' ' || event.key === 'Enter') {
      game.endTurn();
      event.preventDefault();
      return;
    }
    const num = Number.parseInt(event.key, 10);
    if (num >= 1 && num <= 5 && state.combat && num <= state.combat.hand.length) {
      state.selectedCard = num - 1;
      audio.click();
    }
  }

  canvas.addEventListener('click', onClick);
  canvas.addEventListener('mousemove', onMove);
  window.addEventListener('keydown', onKey);

  return {
    get hoverCard() { return hoverCard; },
    get mouse() { return mouse; },
  };
}

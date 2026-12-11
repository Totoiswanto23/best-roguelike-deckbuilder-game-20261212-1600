// Emberfall Deck — everything on screen, drawn on one canvas. The logical
// field is 1280x480 and the canvas is scaled to fit the window, so the frame
// a screenshot takes is exactly the frame a player sees.
import { FIELD, CARD, ENEMY_SLOTS, PLAYER_POS, PALETTE, FONT } from './config.js';
import { CARDS, cardDef } from './cards.js';
import { intentLabel } from './enemies.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawBar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    rr(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
}

/** Small icon per intent kind, drawn with shapes (no emoji). */
function drawIntentIcon(ctx, kind, cx, cy, s, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  if (kind === 'attack') {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.6, cy + s * 0.6);
    ctx.lineTo(cx + s * 0.5, cy - s * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.5, cy - s * 0.5);
    ctx.lineTo(cx + s * 0.2, cy - s * 0.7);
    ctx.lineTo(cx + s * 0.7, cy - s * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.6, cy + s * 0.6);
    ctx.lineTo(cx - s * 0.75, cy + s * 0.35);
    ctx.moveTo(cx - s * 0.6, cy + s * 0.6);
    ctx.lineTo(cx - s * 0.35, cy + s * 0.75);
    ctx.stroke();
  } else if (kind === 'block') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.7);
    ctx.lineTo(cx + s * 0.6, cy - s * 0.4);
    ctx.lineTo(cx + s * 0.6, cy + s * 0.2);
    ctx.quadraticCurveTo(cx + s * 0.6, cy + s * 0.7, cx, cy + s * 0.8);
    ctx.quadraticCurveTo(cx - s * 0.6, cy + s * 0.7, cx - s * 0.6, cy + s * 0.2);
    ctx.lineTo(cx - s * 0.6, cy - s * 0.4);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'buff') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.7);
    ctx.lineTo(cx + s * 0.6, cy + s * 0.1);
    ctx.lineTo(cx + s * 0.2, cy + s * 0.1);
    ctx.lineTo(cx + s * 0.2, cy + s * 0.7);
    ctx.lineTo(cx - s * 0.2, cy + s * 0.7);
    ctx.lineTo(cx - s * 0.2, cy + s * 0.1);
    ctx.lineTo(cx - s * 0.6, cy + s * 0.1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'debuff') {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.7);
    ctx.lineTo(cx + s * 0.6, cy - s * 0.1);
    ctx.lineTo(cx + s * 0.2, cy - s * 0.1);
    ctx.lineTo(cx + s * 0.2, cy - s * 0.7);
    ctx.lineTo(cx - s * 0.2, cy - s * 0.7);
    ctx.lineTo(cx - s * 0.2, cy - s * 0.1);
    ctx.lineTo(cx - s * 0.6, cy - s * 0.1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'poison') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.8);
    ctx.quadraticCurveTo(cx + s * 0.65, cy + s * 0.1, cx, cy + s * 0.75);
    ctx.quadraticCurveTo(cx - s * 0.65, cy + s * 0.1, cx, cy - s * 0.8);
    ctx.fill();
  } else if (kind === 'charge') {
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.2, cy - s * 0.8);
    ctx.lineTo(cx - s * 0.35, cy + s * 0.1);
    ctx.lineTo(cx + s * 0.05, cy + s * 0.1);
    ctx.lineTo(cx - s * 0.2, cy + s * 0.8);
    ctx.lineTo(cx + s * 0.35, cy - s * 0.1);
    ctx.lineTo(cx - s * 0.05, cy - s * 0.1);
    ctx.closePath();
    ctx.fill();
  } else { // summon
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.6, cy);
    ctx.lineTo(cx + s * 0.6, cy);
    ctx.moveTo(cx, cy - s * 0.6);
    ctx.lineTo(cx, cy + s * 0.6);
    ctx.stroke();
  }
}

const TYPE_COLOR = { attack: PALETTE.cardAttack, skill: PALETTE.cardSkill, power: PALETTE.cardPower };

function drawCardFace(ctx, def, x, y, w, h, opts = {}) {
  const selected = opts.selected;
  const dimmed = opts.dimmed;
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.45;
  // Card body.
  ctx.fillStyle = '#1d1426';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.cardBack;
  rr(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = selected ? PALETTE.emberBright : PALETTE.panelEdge;
  ctx.lineWidth = selected ? 3 : 1.5;
  rr(ctx, x, y, w, h, 9);
  ctx.stroke();
  // Type band.
  ctx.fillStyle = TYPE_COLOR[def.type] || PALETTE.cardBack;
  rr(ctx, x + 1, y + 1, w - 2, 30, 8);
  ctx.fill();
  ctx.fillRect(x + 1, y + 22, w - 2, 9);
  // Cost orb.
  ctx.fillStyle = PALETTE.energy;
  ctx.beginPath();
  ctx.arc(x + 17, y + 17, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#06283d';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(def.cost), x + 17, y + 18);
  // Name.
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold ${def.name.length > 13 ? 12 : 14}px ${FONT}`;
  ctx.fillText(def.name, x + w / 2 + 8, y + 17);
  // Art band: a flame gem per card type.
  const cx = x + w / 2;
  const cy = y + 62;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 30);
  grad.addColorStop(0, PALETTE.emberBright);
  grad.addColorStop(0.6, PALETTE.ember);
  grad.addColorStop(1, 'rgba(194,65,12,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.type === 'skill' ? PALETTE.block : def.type === 'power' ? PALETTE.gold : '#fff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(def.type === 'attack' ? '✦' : def.type === 'skill' ? '⬢' : '☀', cx, cy + 1);
  // Type + text.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillText(def.type.toUpperCase(), cx, y + 100);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `11px ${FONT}`;
  const lines = wrapText(ctx, def.text, w - 16);
  lines.slice(0, 4).forEach((line, i) => ctx.fillText(line, cx, y + 116 + i * 13));
  ctx.restore();
}

function drawEnemy(ctx, enemy, x, y, scale) {
  const c = enemy.def.color;
  const flash = enemy.hitFlash > 0;
  ctx.save();
  if (flash) ctx.globalAlpha = 0.85;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = c;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  const shape = enemy.def.shape;
  if (shape === 'rat') {
    ctx.beginPath(); ctx.ellipse(0, 8, 34, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-26, -6, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-14, -12, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(32, 8); ctx.quadraticCurveTo(58, 2, 62, -14); ctx.stroke();
  } else if (shape === 'imp') {
    ctx.beginPath(); ctx.ellipse(0, 10, 26, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-18, -8); ctx.lineTo(-26, -28); ctx.lineTo(-10, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, -8); ctx.lineTo(26, -28); ctx.lineTo(10, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-24, 18); ctx.lineTo(-34, 30); ctx.lineTo(-14, 26); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(24, 18); ctx.lineTo(34, 30); ctx.lineTo(14, 26); ctx.closePath(); ctx.fill();
  } else if (shape === 'hound') {
    ctx.beginPath(); ctx.ellipse(0, 10, 36, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-30, -2, 14, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-38, -14); ctx.lineTo(-44, -28); ctx.lineTo(-30, -16); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-24, -14); ctx.lineTo(-20, -30); ctx.lineTo(-12, -14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b1a12';
    ctx.beginPath(); ctx.ellipse(-42, 0, 6, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (shape === 'golem') {
    ctx.fillRect(-26, -22, 52, 52);
    ctx.strokeRect(-26, -22, 52, 52);
    ctx.fillRect(-22, -38, 44, 18);
    ctx.strokeRect(-22, -38, 44, 18);
    ctx.fillRect(-34, -14, 10, 34);
    ctx.fillRect(24, -14, 10, 34);
  } else if (shape === 'wisp') {
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.quadraticCurveTo(24, -10, 20, 12);
    ctx.quadraticCurveTo(10, 28, 0, 28);
    ctx.quadraticCurveTo(-10, 28, -20, 12);
    ctx.quadraticCurveTo(-24, -10, 0, -34);
    ctx.fill(); ctx.stroke();
  } else if (shape === 'cultist') {
    ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(26, 30); ctx.lineTo(-26, 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -12, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (shape === 'knight') {
    ctx.beginPath(); ctx.ellipse(0, 12, 28, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -18, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -30); ctx.lineTo(0, -44); ctx.lineTo(8, -30); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d7d7d7';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(28, -6); ctx.lineTo(44, -30); ctx.stroke();
  } else { // dragon
    ctx.beginPath(); ctx.ellipse(0, 10, 46, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-30, -8); ctx.quadraticCurveTo(-58, -34, -46, -52); ctx.quadraticCurveTo(-30, -34, -14, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(28, -8); ctx.quadraticCurveTo(56, -34, 44, -52); ctx.quadraticCurveTo(28, -34, 12, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(38, -4, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(26, -22); ctx.lineTo(20, -38); ctx.lineTo(32, -24); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(40, -22); ctx.lineTo(40, -40); ctx.lineTo(48, -22); ctx.closePath(); ctx.fill();
  }
  // Eyes.
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-9, -4, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -4, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a0d0d';
  ctx.beginPath(); ctx.arc(-9, -4, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(9, -4, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (flash) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, 52 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlayer(ctx, run, x, y, time) {
  const bob = Math.sin(time * 2) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  // Cloak.
  ctx.fillStyle = '#3b2a5e';
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(30, 34);
  ctx.lineTo(-30, 34);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Hood.
  ctx.fillStyle = '#4a3560';
  ctx.beginPath();
  ctx.arc(0, -34, 20, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#171019';
  ctx.beginPath();
  ctx.arc(0, -32, 13, 0, Math.PI * 2);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = PALETTE.emberBright;
  ctx.beginPath(); ctx.arc(-5, -33, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5, -33, 2.5, 0, Math.PI * 2); ctx.fill();
  // Staff with ember orb.
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(34, 30); ctx.lineTo(40, -44); ctx.stroke();
  const glow = ctx.createRadialGradient(40, -50, 2, 40, -50, 18);
  glow.addColorStop(0, PALETTE.emberBright);
  glow.addColorStop(1, 'rgba(194,65,12,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(40, -50, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath(); ctx.arc(40, -50, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function statusChips(ctx, x, y, ent) {
  const chips = [];
  if (ent.weak > 0) chips.push({ label: `Weak ${ent.weak}`, color: PALETTE.weak });
  if (ent.vuln > 0) chips.push({ label: `Vuln ${ent.vuln}`, color: PALETTE.vuln });
  if (ent.str > 0) chips.push({ label: `Str ${ent.str}`, color: PALETTE.strength });
  if (ent.poison > 0) chips.push({ label: `Poison ${ent.poison}`, color: PALETTE.poison });
  ctx.font = `bold 10px ${FONT}`;
  let cx = x;
  for (const chip of chips) {
    const w = ctx.measureText(chip.label).width + 12;
    ctx.fillStyle = chip.color;
    rr(ctx, cx, y, w, 15, 7);
    ctx.fill();
    ctx.fillStyle = '#1a0d0d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(chip.label, cx + w / 2, y + 8);
    cx += w + 4;
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.backdropTop);
    g.addColorStop(1, PALETTE.backdropBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Drifting embers (render-only, from the clock).
    ctx.save();
    for (let i = 0; i < 26; i += 1) {
      const px = (i * 137.5 + state.time * (8 + (i % 5) * 3)) % FIELD.width;
      const py = FIELD.height - ((i * 89.3 + state.time * (14 + (i % 4) * 6)) % (FIELD.height + 40)) + 20;
      ctx.globalAlpha = 0.25 + (i % 3) * 0.15;
      ctx.fillStyle = i % 4 === 0 ? PALETTE.emberBright : PALETTE.ember;
      ctx.beginPath();
      ctx.arc(px, py, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud(state) {
    const run = state.run;
    if (!run) return;
    ctx.fillStyle = 'rgba(10,6,14,0.72)';
    ctx.fillRect(0, 0, FIELD.width, 46);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath(); ctx.moveTo(0, 46); ctx.lineTo(FIELD.width, 46); ctx.stroke();
    // Player HP.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('EMBER MAGE', 16, 14);
    drawBar(ctx, 16, 24, 200, 12, run.hp / run.maxHp, PALETTE.hp, PALETTE.hpBack);
    ctx.fillStyle = '#fff';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText(`${run.hp}/${run.maxHp}${run.block > 0 ? `  +${run.block} Block` : ''}`, 222, 30);
    // Gold, floor, deck size.
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`◆ ${run.gold} gold`, 340, 24);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`Floor ${Math.max(1, state.map ? state.map.currentFloor + 1 : 1)} / 12`, 460, 24);
    ctx.fillText(`Deck ${run.deck.length}`, 560, 24);
    // Relics.
    let rx = 660;
    ctx.font = `bold 12px ${FONT}`;
    for (const relic of run.relics) {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(rx, 23, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2a00';
      ctx.textAlign = 'center';
      ctx.fillText(relic.name[0], rx, 24);
      rx += 26;
    }
    // Right side: log line.
    if (state.log.length) {
      ctx.fillStyle = PALETTE.dim;
      ctx.font = `12px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(state.log[state.log.length - 1], FIELD.width - 16, 24);
      ctx.textAlign = 'left';
    }
  }

  function drawFloaters(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of state.floaters) {
      const age = 1 - f.life / f.maxLife;
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.5));
      ctx.fillStyle = f.color;
      ctx.font = `bold ${18 + (age < 0.15 ? 6 : 0)}px ${FONT}`;
      ctx.fillText(f.text, f.x, f.y - age * 34);
    }
    ctx.globalAlpha = 1;
  }

  function drawHand(state, ui) {
    const combat = state.combat;
    if (!combat) return;
    const n = combat.hand.length;
    const totalW = n * CARD.width + (n - 1) * CARD.gap;
    let x = (FIELD.width - totalW) / 2;
    combat.hand.forEach((entry, i) => {
      const def = cardDef(entry);
      const hovered = ui.hoverCard === i;
      const selected = state.selectedCard === i;
      const y = CARD.y - (selected ? 26 : hovered ? 12 : 0);
      drawCardFace(ctx, def, x, y, CARD.width, CARD.height, {
        selected, dimmed: def.cost > combat.energy,
      });
      if (selected) {
        ctx.fillStyle = PALETTE.emberBright;
        ctx.font = `bold 12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(def.type === 'attack' ? 'Click an enemy!' : 'Click again to play', x + CARD.width / 2, y - 10);
      }
      x += CARD.width + CARD.gap;
    });
    // Energy orb (big, bottom-left).
    const ex = 118;
    const ey = 408;
    const eg = ctx.createRadialGradient(ex - 8, ey - 10, 4, ex, ey, 40);
    eg.addColorStop(0, '#bfe9ff');
    eg.addColorStop(0.5, PALETTE.energy);
    eg.addColorStop(1, '#075985');
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(ex, ey, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#06283d';
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${combat.energy}/${combat.maxEnergy}`, ex, ey - 2);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText('ENERGY', ex, ey + 48);
    // Draw pile (bottom-left) and discard pile (bottom-right).
    drawPile(ctx, 18, 392, combat.drawPile.length, 'DRAW');
    drawPile(ctx, FIELD.width - 82, 392, combat.discard.length, 'DISCARD');
    // End Turn button.
    const bx = 1006;
    const by = 396;
    ctx.fillStyle = combat.energy === 0 ? '#7c2d12' : '#9a3412';
    rr(ctx, bx, by, 150, 46, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.emberBright;
    ctx.lineWidth = 2;
    rr(ctx, bx, by, 150, 46, 8);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('END TURN', bx + 75, by + 24);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('[Space]', bx + 75, by + 62);
  }

  function drawPile(ctx, x, y, count, label) {
    ctx.fillStyle = '#241a2e';
    rr(ctx, x + 4, y - 4, 60, 66, 6);
    ctx.fill();
    ctx.fillStyle = '#2b2138';
    rr(ctx, x, y, 60, 66, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(count), x + 30, y + 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 10px ${FONT}`;
    ctx.fillText(label, x + 30, y + 52);
  }

  function drawCombat(state, ui) {
    const combat = state.combat;
    const run = state.run;
    drawPlayer(ctx, run, PLAYER_POS.x, PLAYER_POS.y, state.time);
    // Player HP + statuses under the mage.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawBar(ctx, PLAYER_POS.x - 70, PLAYER_POS.y + 52, 140, 12, run.hp / run.maxHp, PALETTE.hp, PALETTE.hpBack);
    ctx.fillStyle = '#fff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText(`${run.hp}/${run.maxHp}${run.block > 0 ? `  Block ${run.block}` : ''}`, PLAYER_POS.x, PLAYER_POS.y + 70);
    statusChips(ctx, PLAYER_POS.x - 60, PLAYER_POS.y + 88, run);
    // Powers in play.
    if (combat.powers.length) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'left';
      combat.powers.forEach((p, i) => {
        ctx.fillText(`✦ ${p.name}`, 16, 70 + i * 18);
      });
    }
    // Enemies.
    const count = combat.enemies.length;
    combat.enemies.forEach((enemy, i) => {
      if (enemy.hp <= 0 && enemy.dead) return;
      const slots = ENEMY_SLOTS[Math.min(count, 3) - 1];
      const cx = slots[Math.min(i, slots.length - 1)];
      const cy = 185;
      const scale = enemy.def.boss ? 1.35 : enemy.def.elite ? 1.15 : 1;
      // Target highlight when a card is selected.
      if (state.selectedCard >= 0) {
        const def = cardDef(combat.hand[state.selectedCard]);
        if (def && def.type === 'attack' && !def.all) {
          ctx.strokeStyle = 'rgba(255,179,71,0.8)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.arc(cx, cy, 62 * scale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      drawEnemy(ctx, enemy, cx, cy, scale);
      // HP bar.
      drawBar(ctx, cx - 55, cy + 62, 110, 11, enemy.hp / enemy.maxHp, PALETTE.hp, PALETTE.hpBack);
      ctx.fillStyle = '#fff';
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${enemy.name}  ${enemy.hp}/${enemy.maxHp}${enemy.block > 0 ? `  Block ${enemy.block}` : ''}`, cx, cy + 84);
      statusChips(ctx, cx - 55, cy + 96, enemy);
      // Intent bubble above the enemy — the telegraph the player plans around.
      const intent = state.combat && enemy.hp > 0 ? intentFor(enemy) : null;
      if (intent) {
        const bx = cx - 52;
        const by = cy - 118;
        ctx.fillStyle = intent.kind === 'attack' || intent.kind === 'charge' ? '#7f1d1d' : '#1e3a5f';
        rr(ctx, bx, by, 104, 34, 8);
        ctx.fill();
        ctx.strokeStyle = intent.kind === 'attack' || intent.kind === 'charge' ? PALETTE.bad : PALETTE.block;
        ctx.lineWidth = 1.5;
        rr(ctx, bx, by, 104, 34, 8);
        ctx.stroke();
        drawIntentIcon(ctx, intent.kind, bx + 18, by + 17, 10, '#fff');
        ctx.fillStyle = '#fff';
        ctx.font = `bold 13px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(intentLabel(intent), bx + 34, by + 18);
      }
    });
    // Turn banner.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`Turn ${combat.turn} — play cards, then End Turn`, FIELD.width / 2, 62);
    drawHand(state, ui);
    drawFloaters(state);
  }

  // The intent shown is the enemy's next move, from its pattern.
  function intentFor(enemy) {
    return enemy.def.pattern[enemy.patternIdx % enemy.def.pattern.length];
  }

  function drawMap(state) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('THE EMBER ROAD', FIELD.width / 2, 66);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('Pick a room. The road ends at the Ashen Dragon.', FIELD.width / 2, 92);
    const map = state.map;
    // The next floor's rooms are the ones the player can pick now.
    const nextFloor = map.currentFloor + 1;
    const avail = new Set(
      nextFloor < map.floors.length ? map.floors[nextFloor].map((n) => n.id) : [],
    );
    // Lines between floors.
    ctx.strokeStyle = PALETTE.mapLine;
    ctx.lineWidth = 2;
    for (let f = 0; f < map.floors.length - 1; f += 1) {
      for (const a of map.floors[f]) {
        for (const b of map.floors[f + 1]) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
    const TYPE_FILL = {
      battle: '#8c2f2f', elite: '#8a3d5c', rest: '#2f7d4f',
      treasure: '#a67c00', boss: '#a83232',
    };
    const TYPE_GLYPH = { battle: '⚔', elite: '☠', rest: '▲', treasure: '◆', boss: '♛' };
    for (const floor of map.floors) {
      for (const node of floor) {
        const isAvail = avail.has(node.id);
        const isCurrent = state.map.currentNode && state.map.currentNode.id === node.id;
        ctx.fillStyle = node.done && !isCurrent ? PALETTE.mapDone : TYPE_FILL[node.type];
        ctx.beginPath();
        ctx.arc(node.x, node.y, isAvail ? 22 : 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isAvail ? PALETTE.emberBright : isCurrent ? '#fff' : PALETTE.panelEdge;
        ctx.lineWidth = isAvail || isCurrent ? 3 : 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `bold 16px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(TYPE_GLYPH[node.type], node.x, node.y + 1);
        ctx.fillStyle = isAvail ? PALETTE.emberBright : PALETTE.muted;
        ctx.font = `bold 10px ${FONT}`;
        ctx.fillText(node.type.toUpperCase(), node.x, node.y + 34);
        if (isCurrent) {
          ctx.fillStyle = PALETTE.emberBright;
          ctx.font = `bold 11px ${FONT}`;
          ctx.fillText('YOU', node.x, node.y - 30);
        }
      }
    }
    // Legend.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('⚔ Battle    ☠ Elite    ▲ Rest (heal / upgrade)    ◆ Treasure (relic)    ♛ Boss', 90, 452);
  }

  function drawReward(state) {
    ctx.fillStyle = 'rgba(10,6,14,0.82)';
    ctx.fillRect(0, 46, FIELD.width, FIELD.height - 46);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VICTORY — CHOOSE A CARD', FIELD.width / 2, 96);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('One card joins your deck. Click it — or Skip below.', FIELD.width / 2, 124);
    const reward = state.reward;
    if (reward) {
      const totalW = 3 * CARD.width + 2 * 24;
      let x = (FIELD.width - totalW) / 2;
      reward.choices.forEach((id) => {
        drawCardFace(ctx, CARDS[id], x, 160, CARD.width, CARD.height);
        x += CARD.width + 24;
      });
    }
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, FIELD.width / 2 - 60, 360, 120, 40, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    rr(ctx, FIELD.width / 2 - 60, 360, 120, 40, 8);
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText('SKIP', FIELD.width / 2, 381);
  }

  function drawRest(state) {
    ctx.fillStyle = 'rgba(10,6,14,0.82)';
    ctx.fillRect(0, 46, FIELD.width, FIELD.height - 46);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('CAMPFIRE', FIELD.width / 2, 110);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('Rest a while. Pick one — the fire burns out after.', FIELD.width / 2, 140);
    const buttons = [
      { label: 'REST', sub: `Heal ${Math.floor(state.run.maxHp * 0.3)} HP`, x: FIELD.width / 2 - 260 },
      { label: 'UPGRADE', sub: 'Upgrade a random card', x: FIELD.width / 2 + 20 },
    ];
    for (const b of buttons) {
      ctx.fillStyle = '#2f5d3a';
      rr(ctx, b.x, 190, 240, 110, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.good;
      ctx.lineWidth = 2;
      rr(ctx, b.x, 190, 240, 110, 10);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText(b.label, b.x + 120, 228);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `13px ${FONT}`;
      ctx.fillText(b.sub, b.x + 120, 262);
    }
  }

  function drawTreasure(state) {
    ctx.fillStyle = 'rgba(10,6,14,0.82)';
    ctx.fillRect(0, 46, FIELD.width, FIELD.height - 46);
    const relic = state.treasure && state.treasure.relic;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('TREASURE!', FIELD.width / 2, 110);
    if (relic) {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(FIELD.width / 2, 190, 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2a00';
      ctx.font = `bold 34px ${FONT}`;
      ctx.fillText(relic.name[0], FIELD.width / 2, 191);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText(relic.name, FIELD.width / 2, 258);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `15px ${FONT}`;
      ctx.fillText(relic.text, FIELD.width / 2, 288);
    }
    ctx.fillStyle = PALETTE.ember;
    rr(ctx, FIELD.width / 2 - 80, 330, 160, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText('CONTINUE', FIELD.width / 2, 353);
  }

  function drawEndPanel(state, victory) {
    ctx.fillStyle = 'rgba(10,6,14,0.85)';
    ctx.fillRect(0, 46, FIELD.width, FIELD.height - 46);
    const run = state.run;
    ctx.fillStyle = victory ? PALETTE.emberBright : PALETTE.bad;
    ctx.font = `bold 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(victory ? 'VICTORY!' : 'THE EMBERS DIE', FIELD.width / 2, 120);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(
      victory ? 'The Ashen Dragon is ash. The road is yours.' : 'The run ends here — but the deck remembers.',
      FIELD.width / 2, 156,
    );
    const stats = [
      `Floors cleared: ${run.floorsCleared} / 12`,
      `Enemies slain: ${run.kills}`,
      `Cards played: ${run.cardsPlayed}`,
      `Damage dealt: ${run.damageDealt}`,
      `Gold earned: ${run.gold}`,
      `Deck size: ${run.deck.length}`,
    ];
    ctx.font = `15px ${FONT}`;
    stats.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 200 + i * 26));
    ctx.fillStyle = PALETTE.ember;
    rr(ctx, FIELD.width / 2 - 110, 372, 220, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText('RUN AGAIN  [R]', FIELD.width / 2, 395);
  }

  function drawTitle(state) {
    // A live combat scene behind the title: the game already ran a few turns.
    drawBackground(state);
    ctx.fillStyle = 'rgba(10,6,14,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.emberBright;
    ctx.font = `bold 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EMBERFALL DECK', FIELD.width / 2, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    ctx.fillText('A roguelike deckbuilder — build the deck, beat the road, slay the dragon.', FIELD.width / 2, 196);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Click a card, then click an enemy. End Turn when you are done.', FIELD.width / 2, 228);
    ctx.fillText('1–5 select a card · Space ends the turn · M mute · R new run', FIELD.width / 2, 252);
    // Begin button.
    ctx.fillStyle = PALETTE.ember;
    rr(ctx, FIELD.width / 2 - 130, 300, 260, 54, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.emberBright;
    ctx.lineWidth = 2;
    rr(ctx, FIELD.width / 2 - 130, 300, 260, 54, 10);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('BEGIN THE RUN', FIELD.width / 2, 328);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('12 rooms · 18 cards · 8 enemies · relics · one dragon', FIELD.width / 2, 396);
  }

  function draw(state, screen, ui) {
    ctx.save();
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    ctx.translate(shakeX, shakeY);
    drawBackground(state);
    if (screen === 'title') {
      drawTitle(state);
      ctx.restore();
      return;
    }
    drawHud(state);
    if (screen === 'map') drawMap(state);
    else if (screen === 'combat') drawCombat(state, ui);
    else if (screen === 'reward') drawReward(state);
    else if (screen === 'rest') drawRest(state);
    else if (screen === 'treasure') drawTreasure(state);
    else if (screen === 'victory') drawEndPanel(state, true);
    else if (screen === 'gameover') drawEndPanel(state, false);
    ctx.restore();
  }

  return { draw };
}

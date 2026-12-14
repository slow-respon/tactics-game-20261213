// All drawing: the ember-lit battlefield, terrain, unit figures with distinct
// silhouettes per class, move/attack overlays, the turn-order strip, the side
// panel with unit cards and damage forecasts, and combat effects.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from './data.js';
import { key, terrainAt } from './board.js';
import { effectiveAtk, effectiveDef, turnOrder } from './combat.js';

export const PANEL_X = 884;
export const PANEL_W = 368;

const INK = '#f3e6cf';
const DIM = '#c9b18c';
const GOLD = '#ffd98a';

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

export function tileCenter(x, y) {
  return { cx: BOARD_X + x * TILE + TILE / 2, cy: BOARD_Y + y * TILE + TILE / 2 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrainTile(ctx, state, x, y, time) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const kind = state.map[y][x];
  const checker = (x + y) % 2 === 0;
  const base = {
    '.': checker ? '#5d6b3a' : '#556335',
    F: checker ? '#42582f' : '#3c512b',
    H: checker ? '#7a6a44' : '#71613d',
    '~': '#274b5e',
    K: '#6e6258',
    R: checker ? '#8a7350' : '#816b4a',
    W: '#5c554c',
  }[kind] || '#5d6b3a';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);

  // Deterministic ground texture: grass strokes, pebbles, ash flecks.
  for (let i = 0; i < 7; i++) {
    const gx = px + 6 + hash(x, y, i) * (TILE - 12);
    const gy = py + 8 + hash(y, x, i + 20) * (TILE - 14);
    ctx.strokeStyle = kind === '~' ? 'rgba(160,210,230,.35)' : 'rgba(0,0,0,.18)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (kind === '~') {
      const wave = Math.sin(time / 700 + x * 1.3 + i) * 2;
      ctx.moveTo(gx - 7, gy + wave);
      ctx.quadraticCurveTo(gx, gy - 3 + wave, gx + 7, gy + wave);
    } else {
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 2, gy - 5);
      ctx.moveTo(gx + 3, gy);
      ctx.lineTo(gx + 5, gy - 4);
    }
    ctx.stroke();
  }
  if (hash(x, y, 77) > 0.72 && kind !== '~') {
    ctx.fillStyle = 'rgba(255,150,70,.5)';
    ctx.beginPath();
    ctx.arc(px + 12 + hash(x, y, 78) * 50, py + 14 + hash(x, y, 79) * 46, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  if (kind === 'F') drawTree(ctx, px + TILE / 2, py + TILE - 10, 1);
  if (kind === 'H') {
    ctx.fillStyle = 'rgba(0,0,0,.16)';
    ctx.beginPath();
    ctx.ellipse(px + TILE / 2, py + TILE - 16, 27, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#93805a';
    ctx.beginPath();
    ctx.moveTo(px + 10, py + TILE - 14);
    ctx.lineTo(px + TILE / 2, py + 16);
    ctx.lineTo(px + TILE - 10, py + TILE - 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a89064';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 16);
    ctx.lineTo(px + TILE - 10, py + TILE - 14);
    ctx.lineTo(px + TILE / 2, py + TILE - 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb37a';
    ctx.beginPath();
    ctx.arc(px + TILE / 2, py + 20, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (kind === 'K') {
    ctx.fillStyle = '#7d7163';
    ctx.fillRect(px + 14, py + 26, TILE - 28, TILE - 36);
    ctx.fillStyle = '#8d8071';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 14 + i * 13, py + 16, 9, 12);
    ctx.fillStyle = '#4a3b2c';
    ctx.fillRect(px + TILE / 2 - 7, py + TILE - 30, 14, 20);
    ctx.fillStyle = '#c9452f';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 2);
    ctx.lineTo(px + TILE / 2 + 17, py + 8);
    ctx.lineTo(px + TILE / 2, py + 15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3a2d20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 2);
    ctx.lineTo(px + TILE / 2, py + 28);
    ctx.stroke();
  }
  if (kind === 'W') {
    ctx.fillStyle = '#6d655b';
    const blocks = [[8, 40, 26, 22], [30, 28, 30, 26], [52, 44, 18, 18], [18, 52, 34, 14]];
    for (const [bx, by, bw, bh] of blocks) {
      ctx.fillRect(px + bx, py + by, bw, bh);
      ctx.strokeStyle = 'rgba(0,0,0,.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + bx, py + by, bw, bh);
    }
  }
  if (kind === 'R') {
    ctx.fillStyle = 'rgba(255,235,200,.14)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 14 + i * 17, py + 20 + hash(x, y, i + 40) * 36, 6, 3.4, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = 'rgba(20,14,8,.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawTree(ctx, cx, baseY, scale) {
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, 20 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(cx - 3 * scale, baseY - 16 * scale, 6 * scale, 16 * scale);
  const layers = [[26, 34], [20, 50], [13, 64]];
  const greens = ['#2f4d26', '#38602e', '#43703a'];
  layers.forEach(([half, top], i) => {
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(cx - half * scale, baseY - (top - 22) * scale);
    ctx.lineTo(cx, baseY - top * scale);
    ctx.lineTo(cx + half * scale, baseY - (top - 22) * scale);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,160,80,.75)';
  ctx.beginPath();
  ctx.arc(cx + 9 * scale, baseY - 30 * scale, 2.2 * scale, 0, Math.PI * 2);
  ctx.arc(cx - 11 * scale, baseY - 42 * scale, 1.8 * scale, 0, Math.PI * 2);
  ctx.fill();
}

// A little hooded figure; silhouette and weapon change per class so classes
// read at a glance even when the screenshot is shrunk.
export function drawFigure(ctx, unit, cx, cy, scale, time, opts = {}) {
  const cls = unit.cls;
  const bob = opts.still ? 0 : Math.sin(time / 420 + unit.id * 1.7) * 1.6;
  const y = cy + bob;
  const s = scale;
  ctx.save();
  if (unit.acted && !opts.portrait) ctx.globalAlpha = 0.55;
  if (unit.deathFade > 0) ctx.globalAlpha = Math.max(0, 1 - unit.deathFade);

  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 27 * s, 20 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak body.
  ctx.fillStyle = unit.flash > 0 ? '#fff2e0' : cls.cloak;
  ctx.beginPath();
  ctx.moveTo(cx - 15 * s, cy + 26 * s);
  ctx.quadraticCurveTo(cx - 16 * s, y - 6 * s, cx - 8 * s, y - 14 * s);
  ctx.lineTo(cx + 8 * s, y - 14 * s);
  ctx.quadraticCurveTo(cx + 16 * s, y - 6 * s, cx + 15 * s, cy + 26 * s);
  ctx.quadraticCurveTo(cx, cy + 31 * s, cx - 15 * s, cy + 26 * s);
  ctx.fill();
  // Trim sash.
  ctx.strokeStyle = cls.trim;
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 11 * s, y + 8 * s);
  ctx.lineTo(cx + 11 * s, y + 2 * s);
  ctx.stroke();
  // Belt.
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(cx - 12 * s, y + 13 * s, 24 * s, 4 * s);

  // Head and hood.
  ctx.fillStyle = cls.skin;
  ctx.beginPath();
  ctx.arc(cx, y - 20 * s, 9 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cls.cloak;
  ctx.beginPath();
  ctx.arc(cx, y - 22 * s, 11 * s, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(cx, y - 34 * s, cx - 11 * s, y - 22 * s);
  ctx.fill();
  if (cls.boss) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 10 * s, y - 28 * s);
    ctx.lineTo(cx - 16 * s, y - 38 * s);
    ctx.moveTo(cx + 10 * s, y - 28 * s);
    ctx.lineTo(cx + 16 * s, y - 38 * s);
    ctx.stroke();
  }
  // Eyes.
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(cx - 3.2 * s, y - 20 * s, 1.3 * s, 0, Math.PI * 2);
  ctx.arc(cx + 3.2 * s, y - 20 * s, 1.3 * s, 0, Math.PI * 2);
  ctx.fill();

  drawWeapon(ctx, unit, cx, y, s);
  ctx.restore();
}

function drawWeapon(ctx, unit, cx, y, s) {
  const id = unit.classId;
  ctx.save();
  ctx.lineCap = 'round';
  if (id === 'knight' || id === 'warlord' || id === 'brute') {
    // Sword / maul raised at the right side, shield on the left.
    ctx.strokeStyle = '#d8dee8';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 14 * s, y + 10 * s);
    ctx.lineTo(cx + 24 * s, y - 22 * s);
    ctx.stroke();
    ctx.strokeStyle = '#8a6a3c';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 11 * s, y + 14 * s);
    ctx.lineTo(cx + 16 * s, y + 6 * s);
    ctx.stroke();
    if (id !== 'brute') {
      ctx.fillStyle = id === 'warlord' ? '#5c1a1a' : '#2f4d7a';
      ctx.beginPath();
      ctx.moveTo(cx - 22 * s, y - 8 * s);
      ctx.lineTo(cx - 10 * s, y - 8 * s);
      ctx.lineTo(cx - 10 * s, y + 12 * s);
      ctx.quadraticCurveTo(cx - 16 * s, y + 20 * s, cx - 22 * s, y + 12 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
      ctx.fillStyle = '#ff8a4a';
      ctx.beginPath();
      ctx.arc(cx - 16 * s, y + 2 * s, 3 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'archer') {
    ctx.strokeStyle = '#7a4a26';
    ctx.lineWidth = 3.4 * s;
    ctx.beginPath();
    ctx.arc(cx + 16 * s, y - 4 * s, 20 * s, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 1.2 * s;
    const top = { x: cx + 16 * s + Math.cos(-Math.PI * 0.42) * 20 * s, y: y - 4 * s + Math.sin(-Math.PI * 0.42) * 20 * s };
    const bot = { x: cx + 16 * s + Math.cos(Math.PI * 0.42) * 20 * s, y: y - 4 * s + Math.sin(Math.PI * 0.42) * 20 * s };
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bot.x, bot.y);
    ctx.stroke();
    ctx.strokeStyle = '#e8d8b0';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 2 * s, y - 4 * s);
    ctx.lineTo(cx + 30 * s, y - 4 * s);
    ctx.stroke();
  } else if (id === 'mage' || id === 'hexer' || id === 'cleric') {
    ctx.strokeStyle = '#6a4a2c';
    ctx.lineWidth = 3.4 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 16 * s, y + 22 * s);
    ctx.lineTo(cx + 20 * s, y - 26 * s);
    ctx.stroke();
    const glow = id === 'cleric' ? '#ffd98a' : id === 'mage' ? '#ff8a4a' : '#9fe8d8';
    const pulse = 5 + Math.sin(Date.now() / 300 + unit.id) * 1.2;
    ctx.fillStyle = glow;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 14 * s;
    ctx.beginPath();
    ctx.arc(cx + 20 * s, y - 30 * s, pulse * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (id === 'cleric') {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2 * s;
      ctx.strokeRect(cx + 14 * s, y - 38 * s, 12 * s, 15 * s);
    }
  } else {
    // Rogue / stalker twin knives.
    ctx.strokeStyle = '#d8dee8';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 13 * s, y + 8 * s);
    ctx.lineTo(cx + 24 * s, y - 8 * s);
    ctx.moveTo(cx - 13 * s, y + 8 * s);
    ctx.lineTo(cx - 24 * s, y - 8 * s);
    ctx.stroke();
  }
  ctx.restore();
}

function drawUnitOnBoard(ctx, state, unit, time) {
  const { cx, cy } = tileCenter(unit.px, unit.py);
  const shakeX = unit.shake > 0 ? (Math.random() - 0.5) * 7 * unit.shake : 0;
  // Side ring.
  ctx.strokeStyle = unit.side === 'hero' ? 'rgba(110,180,255,.95)' : 'rgba(255,105,85,.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 27, 23, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (state.selected === unit && state.phase === 'player') {
    const pulse = 1 + Math.sin(time / 220) * 0.08;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 27, 27 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawFigure(ctx, unit, cx + shakeX, cy - 4, 1, time);
  // Class glyph badge.
  ctx.fillStyle = unit.side === 'hero' ? '#2f4d7a' : '#7a2f24';
  ctx.beginPath();
  ctx.arc(cx - 24, cy - 26, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,190,.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#fff4dc';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.cls.glyph, cx - 24, cy - 25);
  // HP bar.
  const w = 52;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,8,6,.72)';
  roundRect(ctx, cx - w / 2 - 1, cy + 31, w + 2, 9, 4);
  ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7ec850' : frac > 0.25 ? '#e8b83c' : '#e05252';
  if (frac > 0) {
    roundRect(ctx, cx - w / 2, cy + 32, w * frac, 7, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.fillText(String(Math.max(0, unit.hp)), cx, cy + 36);
  // Status pips.
  let pipX = cx + 16;
  const pip = (color, letter) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(pipX, cy - 26, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c140d';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.fillText(letter, pipX, cy - 25);
    pipX += 17;
  };
  if (unit.burnTurns > 0) pip('#ff8a4a', 'B');
  if (unit.stunned) pip('#ffd98a', 'Z');
  if (unit.hexTurns > 0) pip('#9fe8d8', 'H');
  if (unit.slowTurns > 0) pip('#b8c8e8', 'S');
}

function drawOverlays(ctx, state, time) {
  const ui = state.ui;
  if (ui.reach) {
    for (const tile of ui.reach.values()) {
      const px = BOARD_X + tile.x * TILE;
      const py = BOARD_Y + tile.y * TILE;
      ctx.fillStyle = 'rgba(80,160,255,.27)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,210,255,.75)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
      ctx.fillStyle = 'rgba(230,245,255,.9)';
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (ui.threat) {
    for (const t of ui.threat) {
      if (ui.reach && ui.reach.has(key(t.x, t.y))) continue;
      const px = BOARD_X + t.x * TILE;
      const py = BOARD_Y + t.y * TILE;
      ctx.fillStyle = 'rgba(220,60,45,.20)';
      ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = 'rgba(255,110,90,.55)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (ui.path && ui.path.length > 1) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time / 40;
    ctx.beginPath();
    ui.path.forEach((p, i) => {
      const { cx, cy } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (ui.targets) {
    for (const t of ui.targets) {
      const { cx, cy } = tileCenter(t.x, t.y);
      const pulse = 1 + Math.sin(time / 180) * 0.1;
      ctx.strokeStyle = '#ff5c48';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 30 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 38 * pulse, cy); ctx.lineTo(cx - 24 * pulse, cy);
      ctx.moveTo(cx + 24 * pulse, cy); ctx.lineTo(cx + 38 * pulse, cy);
      ctx.moveTo(cx, cy - 38 * pulse); ctx.lineTo(cx, cy - 24 * pulse);
      ctx.moveTo(cx, cy + 24 * pulse); ctx.lineTo(cx, cy + 38 * pulse);
      ctx.stroke();
    }
  }
  if (ui.abilityTiles) {
    for (const t of ui.abilityTiles) {
      const px = BOARD_X + t.x * TILE;
      const py = BOARD_Y + t.y * TILE;
      ctx.fillStyle = 'rgba(255,190,80,.32)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (state.cursor) {
    const px = BOARD_X + state.cursor.x * TILE;
    const py = BOARD_Y + state.cursor.y * TILE;
    ctx.strokeStyle = 'rgba(255,244,220,.95)';
    ctx.lineWidth = 2.6;
    const c = 14;
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 3 + c); ctx.lineTo(px + 3, py + 3); ctx.lineTo(px + 3 + c, py + 3);
    ctx.moveTo(px + TILE - 3 - c, py + 3); ctx.lineTo(px + TILE - 3, py + 3); ctx.lineTo(px + TILE - 3, py + 3 + c);
    ctx.moveTo(px + TILE - 3, py + TILE - 3 - c); ctx.lineTo(px + TILE - 3, py + TILE - 3); ctx.lineTo(px + TILE - 3 - c, py + TILE - 3);
    ctx.moveTo(px + 3 + c, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3); ctx.lineTo(px + 3, py + TILE - 3 - c);
    ctx.stroke();
  }
}

function drawHeader(ctx, state, time) {
  ctx.fillStyle = '#241a12';
  ctx.fillRect(0, 0, 1280, 108);
  ctx.fillStyle = 'rgba(255,170,90,.14)';
  ctx.fillRect(0, 106, 1280, 2);
  // Ember sparks drifting in the header.
  for (let i = 0; i < 26; i++) {
    const sx = (hash(i, 3) * 1280 + time / (30 + i)) % 1280;
    const sy = 12 + hash(i, 9) * 86 + Math.sin(time / 600 + i) * 4;
    ctx.fillStyle = `rgba(255,${150 + (i % 5) * 16},70,${0.25 + hash(i, 5) * 0.5})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.4 + hash(i, 7) * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('EMBER BANNER', 28, 44);
  ctx.fillStyle = INK;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('T A C T I C S', 30, 72);
  ctx.fillStyle = DIM;
  ctx.font = '16px Georgia, serif';
  ctx.fillText(state.battleName, 30, 96);

  // Turn + phase.
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Turn ' + state.turn, 1252, 40);
  ctx.fillStyle = state.phase === 'player' ? '#8ec8ff' : state.phase === 'enemy' ? '#ff9a86' : GOLD;
  ctx.font = 'bold 18px Georgia, serif';
  const phaseText = state.phase === 'player' ? 'YOUR MOVE' : state.phase === 'enemy' ? 'FOE TURN' : state.phase.toUpperCase();
  ctx.fillText(phaseText, 1252, 66);
  ctx.fillStyle = DIM;
  ctx.font = '14px Georgia, serif';
  ctx.fillText(state.objective, 1252, 92);

  // Turn-order strip: fastest first, acted units dimmed.
  const order = turnOrder(state);
  const chipW = 46;
  const startX = 640 - (order.length * chipW) / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = DIM;
  ctx.font = '12px Georgia, serif';
  ctx.fillText('TURN ORDER', 640, 22);
  order.forEach((unit, i) => {
    const cx = startX + i * chipW + chipW / 2;
    const cy = 56;
    ctx.save();
    if (unit.acted) ctx.globalAlpha = 0.38;
    ctx.fillStyle = unit.side === 'hero' ? 'rgba(63,111,181,.35)' : 'rgba(160,60,48,.35)';
    roundRect(ctx, cx - 20, cy - 24, 40, 52, 8);
    ctx.fill();
    ctx.strokeStyle = state.activeUnit === unit ? GOLD : 'rgba(255,230,190,.35)';
    ctx.lineWidth = state.activeUnit === unit ? 2.6 : 1.2;
    ctx.stroke();
    drawFigure(ctx, unit, cx, cy - 2, 0.52, time, { still: true, portrait: true });
    ctx.fillStyle = INK;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText(unit.name.slice(0, 6), cx, cy + 24);
    ctx.restore();
  });
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lineHeight;
}

function drawButton(ctx, state, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  ctx.fillStyle = opts.primary ? (enabled ? '#a8562a' : '#5c4632') : (enabled ? '#3a2c1e' : '#2c2118');
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = enabled ? 'rgba(255,217,138,.65)' : 'rgba(255,217,138,.2)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = enabled ? '#fff4dc' : '#8a7a62';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  state.uiButtons.push({ id, x, y, w, h, enabled });
}

function drawPanel(ctx, state, time) {
  const x = PANEL_X;
  ctx.fillStyle = 'rgba(36,26,18,.96)';
  roundRect(ctx, x, BOARD_Y, PANEL_W, ROWS * TILE, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,.25)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  state.uiButtons = [];

  const focus = state.hoverUnit || state.selected;
  let y = BOARD_Y + 18;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  if (focus) {
    // Portrait medallion.
    ctx.fillStyle = focus.side === 'hero' ? 'rgba(63,111,181,.3)' : 'rgba(160,60,48,.3)';
    ctx.beginPath();
    ctx.arc(x + 52, y + 42, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = focus.side === 'hero' ? '#6eb4ff' : '#ff7a5c';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    drawFigure(ctx, focus, x + 52, y + 44, 1.05, time, { portrait: true });
    ctx.fillStyle = INK;
    ctx.font = 'bold 27px Georgia, serif';
    ctx.fillText(focus.name, x + 108, y + 30);
    ctx.fillStyle = DIM;
    ctx.font = '17px Georgia, serif';
    ctx.fillText(focus.cls.title + (focus.cls.boss ? '  ★ BOSS' : ''), x + 108, y + 54);
    ctx.fillStyle = focus.side === 'hero' ? '#8ec8ff' : '#ff9a86';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(focus.side === 'hero' ? 'YOUR BANNER' : 'FOE', x + 108, y + 76);
    y += 100;
    // HP bar.
    const frac = Math.max(0, focus.hp / focus.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    roundRect(ctx, x + 20, y, PANEL_W - 40, 20, 6);
    ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#7ec850' : frac > 0.25 ? '#e8b83c' : '#e05252';
    if (frac > 0) {
      roundRect(ctx, x + 20, y, (PANEL_W - 40) * frac, 20, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#fff8ea';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`HP ${Math.max(0, focus.hp)} / ${focus.maxHp}`, x + PANEL_W / 2, y + 15);
    ctx.textAlign = 'left';
    y += 38;
    const stats = [
      ['ATK', effectiveAtk(state, focus)], ['DEF', effectiveDef(state, focus)],
      ['MOVE', focus.cls.move], ['RANGE', focus.cls.range[0] + '–' + focus.cls.range[1]],
      ['SPEED', focus.cls.speed], ['HIT', focus.cls.hit + '%'],
    ];
    stats.forEach(([label, value], i) => {
      const sx = x + 20 + (i % 3) * 112;
      const sy = y + Math.floor(i / 3) * 44;
      ctx.fillStyle = 'rgba(255,235,200,.07)';
      roundRect(ctx, sx, sy, 102, 38, 7);
      ctx.fill();
      ctx.fillStyle = DIM;
      ctx.font = '11px Georgia, serif';
      ctx.fillText(label, sx + 10, sy + 15);
      ctx.fillStyle = INK;
      ctx.font = 'bold 19px Georgia, serif';
      ctx.fillText(String(value), sx + 10, sy + 34);
    });
    y += 100;
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText('⚔ ' + focus.cls.weapon, x + 20, y);
    y += 24;
    ctx.fillStyle = '#ffb37a';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText('✦ ' + focus.cls.ability, x + 20, y);
    y += 22;
    ctx.fillStyle = DIM;
    ctx.font = '15px Georgia, serif';
    y = wrapText(ctx, focus.cls.abilityText, x + 20, y, PANEL_W - 40, 20);
    const statuses = [];
    if (focus.burnTurns > 0) statuses.push('Burning (' + focus.burnTurns + ')');
    if (focus.stunned) statuses.push('Stunned');
    if (focus.hexTurns > 0) statuses.push('Hexed -3 ATK');
    if (focus.slowTurns > 0) statuses.push('Hamstrung -2 MOVE');
    if (statuses.length) {
      ctx.fillStyle = '#ff9a86';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText(statuses.join(' · '), x + 20, y + 4);
      y += 26;
    }
  } else {
    ctx.fillStyle = INK;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('Choose a hero', x + 20, y + 26);
    ctx.fillStyle = DIM;
    ctx.font = '16px Georgia, serif';
    y = wrapText(ctx, 'Blue rings are your banner, red rings are foes. Forest and hills protect, the keep heals, blackwater blocks. Preview every strike before you commit — the forecast never lies.', x + 20, y + 56, PANEL_W - 40, 22);
    y += 8;
  }

  // Forecast box.
  const fc = state.ui.forecast;
  if (fc) {
    const boxY = BOARD_Y + 352;
    ctx.fillStyle = 'rgba(90,30,20,.55)';
    roundRect(ctx, x + 16, boxY, PANEL_W - 32, 104, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,100,.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffd9c8';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(`${fc.attacker.name} → ${fc.defender.name}`, x + 30, boxY + 26);
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = INK;
    ctx.fillText(`Damage ${fc.result.damage}   Hit ${fc.result.hit}%   Crit ${fc.result.crit}%`, x + 30, boxY + 52);
    ctx.fillStyle = fc.result.kills ? '#7ec850' : DIM;
    ctx.fillText(
      fc.result.kills ? 'This strike defeats the foe!' :
        fc.result.counter ? `Counter: ${fc.result.counter.damage} dmg at ${fc.result.counter.hit}%` : 'No counterattack.',
      x + 30, boxY + 78,
    );
    ctx.fillStyle = DIM;
    ctx.font = '14px Georgia, serif';
    ctx.fillText('Click the foe again to strike.', x + 30, boxY + 97);
  }

  // Terrain readout for the cursor tile.
  if (state.cursor) {
    const ground = terrainAt(state, state.cursor.x, state.cursor.y);
    const ty = BOARD_Y + ROWS * TILE - 148;
    ctx.fillStyle = 'rgba(255,235,200,.06)';
    roundRect(ctx, x + 16, ty, PANEL_W - 32, 52, 9);
    ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(ground.name, x + 30, ty + 21);
    ctx.fillStyle = DIM;
    ctx.font = '13.5px Georgia, serif';
    wrapText(ctx, ground.blurb, x + 30, ty + 40, PANEL_W - 60, 17);
  }

  // Action buttons.
  const by = BOARD_Y + ROWS * TILE - 84;
  const sel = state.selected;
  const canAct = state.phase === 'player' && sel && sel.side === 'hero' && !sel.acted && !state.busy;
  drawButton(ctx, state, 'ability', x + 16, by, 160, 44,
    sel ? '✦ ' + sel.cls.ability : '✦ Ability',
    { enabled: canAct && !state.ui.abilityMode, primary: state.ui.abilityMode });
  drawButton(ctx, state, 'wait', x + 188, by, 76, 44, 'Wait', { enabled: canAct });
  drawButton(ctx, state, 'end', x + 276, by, 76, 44, 'End ▶', {
    enabled: state.phase === 'player' && !state.busy, primary: true,
  });
  drawButton(ctx, state, 'restart', x + 16, by + 52, 160, 30, '↻ Restart battle', { enabled: !state.busy });
  drawButton(ctx, state, 'mute', x + 188, by + 52, 164, 30, state.muted ? '🔇 Sound off (M)' : '🔊 Sound on (M)');
}

function drawFx(ctx, state, time) {
  for (const p of state.fx.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const proj of state.fx.projectiles) {
    const t = proj.t;
    const x = proj.x0 + (proj.x1 - proj.x0) * t;
    const y = proj.y0 + (proj.y1 - proj.y0) * t - Math.sin(t * Math.PI) * proj.arc;
    ctx.strokeStyle = proj.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - proj.dx * 14, y - proj.dy * 14 + Math.cos(t * Math.PI) * 4);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = proj.color;
    ctx.shadowColor = proj.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(x, y, proj.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.textAlign = 'center';
  for (const f of state.fx.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
    ctx.font = `bold ${f.size}px Georgia, serif`;
    ctx.strokeStyle = 'rgba(20,12,6,.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, state, time) {
  if (!state.banner) return;
  const age = time - state.banner.at;
  if (age > 1900) return;
  const alpha = age < 220 ? age / 220 : age > 1500 ? Math.max(0, 1 - (age - 1500) / 400) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(24,16,10,.82)';
  const w = 560;
  roundRect(ctx, 640 - w / 2, 330, w, 104, 16);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(state.banner.title, 640, 378);
  ctx.fillStyle = INK;
  ctx.font = '18px Georgia, serif';
  ctx.fillText(state.banner.sub || '', 640, 408);
  ctx.restore();
}

function drawEndScreen(ctx, state, time) {
  if (state.phase !== 'won' && state.phase !== 'lost' && state.phase !== 'campaign') return;
  ctx.fillStyle = 'rgba(16,11,8,.78)';
  ctx.fillRect(0, 108, 1280, 692);
  // Rising embers.
  for (let i = 0; i < 60; i++) {
    const ex = hash(i, 31) * 1280;
    const ey = 800 - ((hash(i, 37) * 700 + time / (14 + (i % 7))) % 700);
    ctx.fillStyle = `rgba(255,${140 + (i % 6) * 16},70,${0.3 + hash(i, 41) * 0.55})`;
    ctx.beginPath();
    ctx.arc(ex + Math.sin(time / 500 + i) * 12, ey, 1.6 + hash(i, 43) * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  const won = state.phase !== 'lost';
  ctx.fillStyle = won ? GOLD : '#ff9a86';
  ctx.font = 'bold 64px Georgia, serif';
  const title = state.phase === 'campaign' ? 'THE BANNER STANDS' : won ? 'VICTORY' : 'THE BANNER FALLS';
  ctx.fillText(title, 640, 330);
  ctx.fillStyle = INK;
  ctx.font = '22px Georgia, serif';
  const sub = state.phase === 'campaign'
    ? 'Warlord Vex is broken and the Ashwood crossing is yours. Campaign complete!'
    : won ? `${state.battleName} is yours in ${state.turn} turns.`
    : 'Your heroes are scattered. Regroup and try the crossing again.';
  ctx.fillText(sub, 640, 372);
  const heroesLeft = state.units.filter((u) => u.side === 'hero' && u.hp > 0).length;
  ctx.fillStyle = DIM;
  ctx.font = '18px Georgia, serif';
  ctx.fillText(`Heroes standing: ${heroesLeft} of 5   ·   Foes defeated: ${state.kills}`, 640, 408);
  state.uiButtons = state.uiButtons.filter((b) => b.id === 'mute');
  if (state.phase === 'won') {
    drawButton(ctx, state, 'next', 490, 448, 300, 56, '▶  Next battle', { primary: true });
  }
  drawButton(ctx, state, 'again', 490, state.phase === 'won' ? 520 : 448, 300, 56,
    state.phase === 'campaign' ? '↻  Play campaign again' : '↻  Replay battle');
}

export function render(ctx, state, time) {
  ctx.clearRect(0, 0, 1280, 800);
  ctx.fillStyle = '#1d150f';
  ctx.fillRect(0, 0, 1280, 800);
  drawHeader(ctx, state, time);
  // Board frame.
  ctx.fillStyle = '#2c2015';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,.3)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state, x, y, time);
  }
  drawOverlays(ctx, state, time);
  const sorted = state.units.filter((u) => u.hp > 0 || u.deathFade > 0 && u.deathFade < 1)
    .slice().sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnitOnBoard(ctx, state, unit, time);
  drawFx(ctx, state, time);
  drawPanel(ctx, state, time);
  drawBanner(ctx, state, time);
  drawEndScreen(ctx, state, time);
  // Log line at the board's foot.
  if (state.log) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(20,14,9,.82)';
    const w = Math.min(820, 24 + ctx.measureText(state.log).width + 90);
    ctx.font = '16px Georgia, serif';
    roundRect(ctx, BOARD_X, 756, Math.max(320, Math.min(836, 30 + ctx.measureText(state.log).width)), 32, 8);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(state.log, BOARD_X + 14, 777);
  }
}

export { key };

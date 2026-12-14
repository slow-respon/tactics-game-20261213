// Ember Banner Tactics — game state, input, turn flow and animation.
// Select a hero, blue tiles are where it can move, the red wash is where it
// can strike after moving; click a foe once to preview, again to commit.

import { BATTLES, BOARD_X, BOARD_Y, CLASSES, HERO_LINES, TILE } from './data.js';
import { adjacentTiles, key, manhattan, pathTo, reachableTiles, terrainAt, threatTiles, tilesInRange, unitAt } from './board.js';
import { backstabReady, forecast, livingUnits, makeUnit } from './combat.js';
import { planFoeTurn } from './ai.js';
import { render, tileCenter } from './render.js';
import { isMuted, setMuted, sfx, startDrums } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
let rngState = (Number(params.get('seed')) || 20261214) >>> 0;
function rng() {
  rngState = (rngState + 0x6d2b79f5) >>> 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const state = {
  battleIndex: 0,
  battleName: '',
  objective: '',
  map: [],
  units: [],
  turn: 1,
  phase: 'player',
  selected: null,
  hoverUnit: null,
  cursor: null,
  activeUnit: null,
  busy: false,
  kills: 0,
  log: '',
  banner: null,
  muted: false,
  ui: { reach: null, threat: null, targets: null, path: null, forecast: null, abilityMode: false, abilityTiles: null },
  uiButtons: [],
  fx: { particles: [], projectiles: [], floaters: [] },
  pendingTarget: null,
};

function banner(title, sub) {
  state.banner = { title, sub, at: performance.now() };
}

function log(text) {
  state.log = text;
}

function loadBattle(index) {
  const battle = BATTLES[index];
  state.battleIndex = index;
  state.battleName = battle.name;
  state.objective = battle.objective;
  state.map = battle.map;
  state.turn = 1;
  state.phase = 'player';
  state.kills = 0;
  state.selected = null;
  state.hoverUnit = null;
  state.activeUnit = null;
  state.busy = false;
  state.pendingTarget = null;
  state.fx = { particles: [], projectiles: [], floaters: [] };
  let id = 1;
  state.units = [
    ...battle.heroes.map(([cls, name, x, y]) => makeUnit('hero', cls, CLASSES[cls], name, x, y, id++)),
    ...battle.foes.map(([cls, name, x, y]) => makeUnit('foe', cls, CLASSES[cls], name, x, y, id++)),
  ];
  clearUi();
  banner(battle.name.split('—')[1].trim(), battle.objective);
  log('Your move. Click a hero with a blue ring.');
  const first = state.units.find((u) => u.side === 'hero');
  selectUnit(first);
}

function clearUi() {
  state.ui = { reach: null, threat: null, targets: null, path: null, forecast: null, abilityMode: false, abilityTiles: null };
  state.pendingTarget = null;
}

function refreshUi() {
  const unit = state.selected;
  state.ui.forecast = null;
  state.ui.path = null;
  if (!unit || unit.hp <= 0 || state.phase !== 'player' || unit.acted) {
    state.ui.reach = null;
    state.ui.threat = null;
    state.ui.targets = null;
    state.ui.abilityTiles = null;
    return;
  }
  const reach = unit.moved
    ? new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]])
    : reachableTiles(state, unit);
  state.ui.reach = reach;
  state.ui.threat = threatTiles(state, unit, reach);
  state.ui.targets = attackTargets(unit).map((u) => ({ x: u.x, y: u.y }));
  state.ui.abilityTiles = state.ui.abilityMode ? abilityTiles(unit) : null;
}

function attackTargets(unit) {
  const tiles = new Set(tilesInRange(state, unit).map((t) => key(t.x, t.y)));
  return livingUnits(state, unit.side === 'hero' ? 'foe' : 'hero')
    .filter((u) => tiles.has(key(u.x, u.y)));
}

function abilityTiles(unit) {
  if (unit.classId === 'cleric') {
    return livingUnits(state, 'hero')
      .filter((u) => u !== unit && manhattan(unit, u) <= 3)
      .map((u) => ({ x: u.x, y: u.y }));
  }
  if (unit.classId === 'knight' || unit.classId === 'rogue') {
    return adjacentTiles(unit.x, unit.y)
      .filter((t) => {
        const u = unitAt(state, t.x, t.y);
        return u && u.side === 'foe';
      });
  }
  // Archer volley and mage kindle use weapon range.
  const tiles = new Set(tilesInRange(state, unit).map((t) => key(t.x, t.y)));
  return livingUnits(state, 'foe')
    .filter((u) => tiles.has(key(u.x, u.y)))
    .map((u) => ({ x: u.x, y: u.y }));
}

function selectUnit(unit) {
  state.selected = unit;
  state.ui.abilityMode = false;
  state.pendingTarget = null;
  if (unit) {
    state.cursor = { x: unit.x, y: unit.y };
    sfx.select();
  }
  refreshUi();
}

function floater(unit, text, color = '#fff4dc', size = 26) {
  const { cx, cy } = tileCenter(unit.px, unit.py);
  state.fx.floaters.push({ x: cx, y: cy - 44, text, color, size, life: 1.15 });
}

function burst(unit, color, count = 16, speed = 130) {
  const { cx, cy } = tileCenter(unit.px, unit.py);
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const v = speed * (0.35 + rng() * 0.85);
    state.fx.particles.push({
      x: cx, y: cy - 10,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 70,
      r: 2 + rng() * 3.4, color, life: 0.65 + rng() * 0.5,
    });
  }
}

async function animateMove(unit, path) {
  if (!path || path.length < 2) return;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1];
    const to = path[i];
    sfx.step();
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + ((to.x - from.x) * s) / steps;
      unit.py = from.y + ((to.y - from.y) * s) / steps - Math.sin((s / steps) * Math.PI) * 0.14;
      await sleep(26);
    }
    unit.x = to.x;
    unit.y = to.y;
    unit.px = to.x;
    unit.py = to.y;
  }
}

async function animateStrike(attacker, defender) {
  const ranged = manhattan(attacker, defender) > 1;
  if (ranged) {
    if (attacker.classId === 'archer') sfx.bow();
    else sfx.fire();
    const a = tileCenter(attacker.px, attacker.py);
    const b = tileCenter(defender.px, defender.py);
    const dx = b.cx - a.cx;
    const dy = b.cy - a.cy;
    const len = Math.hypot(dx, dy) || 1;
    const proj = {
      x0: a.cx + 14, y0: a.cy - 22, x1: b.cx, y1: b.cy - 14,
      dx: dx / len, dy: dy / len, t: 0, arc: 46,
      color: attacker.classId === 'archer' ? '#e8d8b0' : attacker.classId === 'cleric' ? '#ffd98a' : '#ff9a4a',
      r: attacker.classId === 'archer' ? 3.4 : 6,
    };
    state.fx.projectiles.push(proj);
    for (let s = 0; s <= 12; s++) {
      proj.t = s / 12;
      await sleep(24);
    }
    state.fx.projectiles = state.fx.projectiles.filter((p) => p !== proj);
  } else {
    sfx.sword();
    const ox = attacker.px;
    const oy = attacker.py;
    const dx = Math.sign(defender.x - attacker.x) * 0.34;
    const dy = Math.sign(defender.y - attacker.y) * 0.34;
    for (let s = 1; s <= 4; s++) {
      attacker.px = ox + (dx * s) / 4;
      attacker.py = oy + (dy * s) / 4;
      await sleep(22);
    }
    for (let s = 3; s >= 0; s--) {
      attacker.px = ox + (dx * s) / 4;
      attacker.py = oy + (dy * s) / 4;
      await sleep(22);
    }
    attacker.px = ox;
    attacker.py = oy;
  }
}

function applyDamage(target, amount, label) {
  target.hp -= amount;
  target.flash = 1;
  target.shake = 1;
  floater(target, label || ('-' + amount), '#ffd9c8', 30);
  burst(target, '#ff9a6a', 14);
  if (target.hp <= 0) {
    target.hp = 0;
    target.deathFade = 0.01;
    sfx.death();
    burst(target, target.side === 'hero' ? '#8ec8ff' : '#ff7a5c', 30, 170);
    floater(target, 'DEFEATED', target.side === 'hero' ? '#8ec8ff' : '#ffb37a', 24);
    if (target.side === 'foe') state.kills++;
    log(`${target.name} is defeated!`);
  }
}

async function resolveStrike(attacker, defender, opts = {}) {
  const shot = forecast(state, attacker, defender, opts);
  await animateStrike(attacker, defender);
  const roll = rng() * 100;
  if (roll > shot.hit) {
    sfx.miss();
    floater(defender, 'MISS', '#d8e2f0', 26);
    log(`${attacker.name} strikes at ${defender.name} — missed! ${terrainAt(state, defender.x, defender.y).name} cover saved them.`);
  } else {
    const crit = rng() * 100 < shot.crit;
    const damage = crit ? Math.round(shot.damage * 1.6) : shot.damage;
    if (crit) sfx.crit();
    else sfx.hit();
    applyDamage(defender, damage, crit ? `CRIT -${damage}` : '-' + damage);
    if (defender.hp > 0) {
      log(`${attacker.name} hits ${defender.name} for ${damage}${crit ? ' (critical!)' : ''}.`);
    }
  }
  await sleep(240);
  // Counterattack.
  if (defender.hp > 0 && shot.counter && !opts.noCounter) {
    await animateStrike(defender, attacker);
    if (rng() * 100 > shot.counter.hit) {
      sfx.miss();
      floater(attacker, 'MISS', '#d8e2f0', 24);
      log(`${defender.name} counters — missed!`);
    } else {
      sfx.hit();
      applyDamage(attacker, shot.counter.damage);
      if (attacker.hp > 0) log(`${defender.name} counters ${attacker.name} for ${shot.counter.damage}.`);
    }
    await sleep(220);
  }
  checkEnd();
}

async function useAbility(unit, target) {
  state.busy = true;
  state.activeUnit = unit;
  clearUi();
  if (unit.classId === 'knight') {
    log(`${unit.name}: Shield Slam!`);
    await resolveStrike(unit, target, { scale: 0.7, noCounter: true });
    if (target.hp > 0) {
      target.stunned = true;
      sfx.stun();
      floater(target, 'STUNNED', '#ffd98a', 24);
      log(`${target.name} is stunned and loses its next turn.`);
    }
  } else if (unit.classId === 'rogue') {
    const ready = backstabReady(state, unit, target);
    log(ready ? `${unit.name}: Backstab!` : `${unit.name} strikes from the front.`);
    await resolveStrike(unit, target, ready ? { scale: 2, guaranteed: true, crit: 0, noCounter: true } : {});
  } else if (unit.classId === 'archer') {
    log(`${unit.name}: Volley! Arrows rain on ${target.name}.`);
    sfx.bow();
    const victims = [target, ...adjacentTiles(target.x, target.y)
      .map((t) => unitAt(state, t.x, t.y))
      .filter((u) => u && u.side === 'foe')];
    for (const victim of victims) {
      const shot = forecast(state, unit, victim, { scale: 0.6, noCounter: true });
      await animateStrike(unit, victim);
      if (rng() * 100 <= shot.hit) {
        sfx.hit();
        applyDamage(victim, shot.damage);
      } else {
        sfx.miss();
        floater(victim, 'MISS', '#d8e2f0', 22);
      }
      await sleep(160);
    }
    checkEnd();
  } else if (unit.classId === 'mage') {
    log(`${unit.name}: Kindle! ${target.name} catches fire.`);
    await resolveStrike(unit, target, { scale: 0.6, noCounter: true });
    if (target.hp > 0) {
      target.burnTurns = 2;
      floater(target, 'BURNING', '#ff9a4a', 24);
      burst(target, '#ff8a4a', 22, 110);
    }
  } else if (unit.classId === 'cleric') {
    sfx.heal();
    const healed = Math.min(12, target.maxHp - target.hp);
    target.hp += healed;
    floater(target, '+' + healed, '#9fe89a', 30);
    burst(target, '#ffd98a', 20, 90);
    log(`${unit.name} mends ${target.name} for ${healed} HP.`);
    await sleep(420);
  }
  finishUnit(unit);
  state.busy = false;
  state.activeUnit = null;
  afterHeroAction();
}

function finishUnit(unit) {
  unit.acted = true;
  unit.moved = true;
  if (state.selected === unit) state.selected = null;
  clearUi();
}

function afterHeroAction() {
  if (state.phase !== 'player') return;
  const next = livingUnits(state, 'hero').find((u) => !u.acted);
  if (next) selectUnit(next);
  else {
    state.selected = null;
    clearUi();
    log('Every hero has acted. Press End to face the foe turn.');
  }
}

function checkEnd() {
  if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'campaign') return true;
  if (livingUnits(state, 'foe').length === 0) {
    state.phase = state.battleIndex >= BATTLES.length - 1 ? 'campaign' : 'won';
    sfx.victory();
    banner('VICTORY', state.battleName);
    return true;
  }
  if (livingUnits(state, 'hero').length === 0) {
    state.phase = 'lost';
    sfx.defeat();
    banner('DEFEAT', 'The banner falls.');
    return true;
  }
  return false;
}

function startPhase(side) {
  for (const unit of livingUnits(state, side)) {
    unit.acted = false;
    unit.moved = false;
    unit.moveLeft = Math.max(1, unit.cls.move - (unit.slowTurns > 0 ? 2 : 0));
    if (unit.slowTurns > 0) unit.slowTurns--;
    if (unit.hexTurns > 0) unit.hexTurns--;
    const ground = terrainAt(state, unit.x, unit.y);
    if (ground.heal && unit.hp < unit.maxHp) {
      const healed = Math.min(ground.heal, unit.maxHp - unit.hp);
      unit.hp += healed;
      floater(unit, '+' + healed + ' keep', '#9fe89a', 20);
    }
    if (unit.burnTurns > 0) {
      unit.burnTurns--;
      applyDamage(unit, 3, 'BURN -3');
      log(`${unit.name} burns for 3.`);
    }
    if (unit.stunned) {
      unit.stunned = false;
      unit.acted = true;
      floater(unit, 'STUNNED', '#ffd98a', 20);
    }
  }
  checkEnd();
}

async function enemyPhase() {
  state.phase = 'enemy';
  state.selected = null;
  clearUi();
  banner('FOE TURN', 'The warband moves…');
  sfx.turn();
  await sleep(900);
  startPhase('foe');
  for (const foe of livingUnits(state, 'foe')) {
    if (state.phase !== 'enemy') return;
    if (foe.hp <= 0 || foe.acted) continue;
    state.activeUnit = foe;
    state.cursor = { x: foe.x, y: foe.y };
    const plan = planFoeTurn(state, foe);
    await animateMove(foe, plan.path);
    foe.moved = true;
    await sleep(180);
    if (plan.target && plan.target.hp > 0) {
      if (plan.ability && foe.classId === 'hexer') {
        log(`${foe.name} hexes ${plan.target.name}: -3 ATK.`);
        await animateStrike(foe, plan.target);
        plan.target.hexTurns = 2;
        floater(plan.target, 'HEXED', '#9fe8d8', 24);
        burst(plan.target, '#9fe8d8', 16, 100);
        await sleep(320);
      } else if (plan.ability && foe.classId === 'stalker') {
        log(`${foe.name} hamstrings ${plan.target.name}.`);
        await resolveStrike(foe, plan.target, { scale: 0.7, noCounter: true });
        if (plan.target.hp > 0) {
          plan.target.slowTurns = 1;
          floater(plan.target, '-2 MOVE', '#b8c8e8', 22);
        }
      } else {
        await resolveStrike(foe, plan.target);
        // Brute shove.
        if (foe.classId === 'brute' && plan.target.hp > 0) {
          const dx = Math.sign(plan.target.x - foe.x);
          const dy = Math.sign(plan.target.y - foe.y);
          const nx = plan.target.x + dx;
          const ny = plan.target.y + dy;
          if (nx >= 0 && ny >= 0 && nx < 11 && ny < 8 && terrainAt(state, nx, ny).pass && !unitAt(state, nx, ny)) {
            plan.target.x = nx;
            plan.target.y = ny;
            plan.target.px = nx;
            plan.target.py = ny;
            floater(plan.target, 'SHOVED', '#ffb37a', 20);
            log(`${foe.name} shoves ${plan.target.name} back!`);
            await sleep(260);
          }
        }
      }
    } else {
      log(`${foe.name} advances.`);
    }
    foe.acted = true;
    state.activeUnit = null;
    if (checkEnd()) return;
    await sleep(260);
  }
  state.turn++;
  state.phase = 'player';
  banner('TURN ' + state.turn, 'Your move, banner-bearer.');
  sfx.turn();
  startPhase('hero');
  if (state.phase === 'player') afterHeroAction();
}

async function heroMove(unit, dest) {
  const reach = state.ui.reach;
  const path = pathTo(reach, dest.x, dest.y);
  state.busy = true;
  state.activeUnit = unit;
  state.ui.path = null;
  await animateMove(unit, path);
  unit.moved = true;
  state.busy = false;
  state.activeUnit = null;
  const ground = terrainAt(state, unit.x, unit.y);
  log(`${unit.name} moves to ${ground.name}. ${HERO_LINES[unit.classId] || ''}`);
  refreshUi();
  const targets = attackTargets(unit);
  if (targets.length === 0 && abilityTiles(unit).length === 0) {
    // Nothing to strike: stay selected so the player can Wait, but hint End.
    log(`${unit.name} holds ${ground.name}. No foe in range — Wait, or pick another hero.`);
  }
}

async function heroAttack(unit, target) {
  state.busy = true;
  state.activeUnit = unit;
  clearUi();
  await resolveStrike(unit, target);
  finishUnit(unit);
  state.busy = false;
  state.activeUnit = null;
  afterHeroAction();
}

function showForecast(attacker, defender) {
  const opts = {};
  if (attacker.classId === 'rogue' && backstabReady(state, attacker, defender)) {
    opts.scale = 2;
    opts.guaranteed = true;
    opts.crit = 0;
    opts.noCounter = true;
  }
  state.ui.forecast = { attacker, defender, result: forecast(state, attacker, defender, opts) };
}

async function handleTileClick(x, y) {
  if (state.busy || state.phase !== 'player') return;
  state.cursor = { x, y };
  const clicked = unitAt(state, x, y);
  const sel = state.selected;

  if (sel && !sel.acted) {
    // Ability targeting.
    if (state.ui.abilityMode) {
      const valid = abilityTiles(sel).some((t) => t.x === x && t.y === y);
      if (valid && clicked) {
        await useAbility(sel, clicked);
        return;
      }
      state.ui.abilityMode = false;
      refreshUi();
      return;
    }
    // Attack: first click previews, second commits.
    if (clicked && clicked.side === 'foe' && attackTargets(sel).includes(clicked)) {
      if (state.pendingTarget === clicked) {
        state.pendingTarget = null;
        await heroAttack(sel, clicked);
      } else {
        state.pendingTarget = clicked;
        showForecast(sel, clicked);
        sfx.select();
      }
      return;
    }
    // Move.
    if (!sel.moved && state.ui.reach && state.ui.reach.has(key(x, y)) && !(x === sel.x && y === sel.y)) {
      state.pendingTarget = null;
      await heroMove(sel, { x, y });
      return;
    }
  }
  if (clicked && clicked.side === 'hero' && !clicked.acted) {
    selectUnit(clicked);
    log(`${clicked.name} ready. Blue tiles move, red wash strikes.`);
  } else if (clicked) {
    state.hoverUnit = clicked;
    if (sel && clicked.side === 'foe') showForecast(sel, clicked);
  }
}

async function handleButton(id) {
  if (id === 'mute') {
    state.muted = !state.muted;
    setMuted(state.muted);
    return;
  }
  if (state.busy) return;
  if (id === 'restart' || id === 'again') {
    loadBattle(state.phase === 'campaign' ? 0 : state.battleIndex);
    return;
  }
  if (id === 'next') {
    loadBattle(Math.min(BATTLES.length - 1, state.battleIndex + 1));
    return;
  }
  if (state.phase !== 'player') return;
  const sel = state.selected;
  if (id === 'ability' && sel && !sel.acted) {
    state.ui.abilityMode = !state.ui.abilityMode;
    state.pendingTarget = null;
    refreshUi();
    log(state.ui.abilityMode
      ? `${sel.name}: ${sel.cls.ability}. Click a gold tile.`
      : 'Ability cancelled.');
    sfx.select();
  } else if (id === 'wait' && sel && !sel.acted) {
    log(`${sel.name} waits on ${terrainAt(state, sel.x, sel.y).name}.`);
    finishUnit(sel);
    afterHeroAction();
  } else if (id === 'end') {
    state.busy = true;
    await enemyPhase();
    state.busy = false;
  }
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 1280,
    y: ((event.clientY - rect.top) / rect.height) * 800,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const pos = canvasPos(event);
  const tx = Math.floor((pos.x - BOARD_X) / TILE);
  const ty = Math.floor((pos.y - BOARD_Y) / TILE);
  if (tx >= 0 && ty >= 0 && tx < 11 && ty < 8) {
    state.cursor = { x: tx, y: ty };
    state.hoverUnit = unitAt(state, tx, ty);
    const sel = state.selected;
    if (sel && !sel.acted && state.phase === 'player' && !state.busy) {
      if (!sel.moved && state.ui.reach && state.ui.reach.has(key(tx, ty))) {
        state.ui.path = pathTo(state.ui.reach, tx, ty);
      } else state.ui.path = null;
      if (state.hoverUnit && state.hoverUnit.side === 'foe' && attackTargets(sel).includes(state.hoverUnit)) {
        showForecast(sel, state.hoverUnit);
      } else if (!state.pendingTarget) state.ui.forecast = null;
    }
  }
});

canvas.addEventListener('click', async (event) => {
  startDrums();
  const pos = canvasPos(event);
  for (const button of [...state.uiButtons].reverse()) {
    if (button.enabled && pos.x >= button.x && pos.x <= button.x + button.w &&
        pos.y >= button.y && pos.y <= button.y + button.h) {
      await handleButton(button.id);
      return;
    }
  }
  const tx = Math.floor((pos.x - BOARD_X) / TILE);
  const ty = Math.floor((pos.y - BOARD_Y) / TILE);
  if (tx >= 0 && ty >= 0 && tx < 11 && ty < 8) await handleTileClick(tx, ty);
});

window.addEventListener('keydown', async (event) => {
  startDrums();
  const k = event.key.toLowerCase();
  if (k === 'm') {
    await handleButton('mute');
    return;
  }
  if (state.busy || state.phase !== 'player') return;
  if (k === 'tab') {
    event.preventDefault();
    const ready = livingUnits(state, 'hero').filter((u) => !u.acted);
    if (ready.length) {
      const idx = ready.indexOf(state.selected);
      selectUnit(ready[(idx + 1) % ready.length]);
    }
  } else if (k === 'e') {
    await handleButton('end');
  } else if (k === 'escape') {
    state.ui.abilityMode = false;
    state.pendingTarget = null;
    refreshUi();
  } else if (k.startsWith('arrow')) {
    event.preventDefault();
    const cur = state.cursor || { x: 0, y: 0 };
    const dx = k === 'arrowleft' ? -1 : k === 'arrowright' ? 1 : 0;
    const dy = k === 'arrowup' ? -1 : k === 'arrowdown' ? 1 : 0;
    state.cursor = {
      x: Math.max(0, Math.min(10, cur.x + dx)),
      y: Math.max(0, Math.min(7, cur.y + dy)),
    };
    state.hoverUnit = unitAt(state, state.cursor.x, state.cursor.y);
  } else if (k === 'enter' && state.cursor) {
    await handleTileClick(state.cursor.x, state.cursor.y);
  }
});

// --- Screenshot staging: deterministic mid-battle poses for the dossier. ---
function stageShot(kind) {
  loadBattle(kind === 'victory' ? 1 : 0);
  state.banner = null;
  const byName = (name) => state.units.find((u) => u.name === name);
  const place = (name, x, y, hp) => {
    const u = byName(name);
    u.x = x; u.y = y; u.px = x; u.py = y;
    if (hp) u.hp = hp;
    return u;
  };
  if (kind === 'cover') {
    state.turn = 3;
    place('Bram', 5, 3, 24);
    place('Sella', 9, 6, 20);
    place('Odric', 4, 6, 15);
    place('Miren', 3, 4, 21);
    const rogue = place('Tamsin', 8, 5, 19);
    place('Veska', 9, 5, 14);
    place('Ghor', 8, 2, 27);
    byName('Veska').burnTurns = 1;
    selectUnit(rogue);
    state.hoverUnit = byName('Veska');
    state.pendingTarget = byName('Veska');
    showForecast(rogue, byName('Veska'));
    state.cursor = { x: 9, y: 5 };
    log('Tamsin slips behind Veska — Backstab preview: double damage, guaranteed.');
  } else if (kind === 'preview') {
    state.turn = 2;
    place('Bram', 5, 3, 30);
    const archer = place('Sella', 9, 3, 18);
    place('Odric', 4, 6, 18);
    place('Miren', 3, 4, 21);
    place('Tamsin', 6, 5, 22);
    place('Ghor', 8, 2, 21);
    selectUnit(archer);
    state.hoverUnit = byName('Ghor');
    state.pendingTarget = byName('Ghor');
    showForecast(archer, byName('Ghor'));
    state.cursor = { x: 8, y: 2 };
    log('Sella on the Cinder Hill: +1 range, +1 ATK. Forecast before she looses.');
  } else if (kind === 'ability') {
    state.turn = 4;
    place('Bram', 6, 3, 17);
    place('Sella', 4, 5, 12);
    const mage = place('Odric', 6, 5, 14);
    place('Miren', 5, 4, 21);
    place('Tamsin', 7, 6, 22);
    place('Ghor', 8, 3, 19);
    place('Rill', 7, 5, 16);
    selectUnit(mage);
    state.ui.abilityMode = true;
    refreshUi();
    state.cursor = { x: 8, y: 3 };
    log('Odric readies Kindle — gold tiles burn for two turns.');
  } else if (kind === 'victory') {
    state.turn = 6;
    state.kills = 7;
    for (const foe of livingUnits(state, 'foe')) foe.hp = 0;
    place('Bram', 6, 2, 13);
    place('Sella', 5, 4, 16);
    place('Odric', 5, 6, 9);
    place('Miren', 4, 5, 21);
    place('Tamsin', 7, 3, 18);
    state.phase = 'campaign';
    state.selected = null;
    clearUi();
    log('Warlord Vex is broken. The banner stands over the keep.');
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else loadBattle(0);
state.muted = isMuted();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const unit of state.units) {
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 3.2);
    if (unit.shake > 0) unit.shake = Math.max(0, unit.shake - dt * 2.6);
    if (unit.hp <= 0 && unit.deathFade > 0 && unit.deathFade < 1) {
      unit.deathFade = Math.min(1, unit.deathFade + dt * 0.9);
    }
  }
  state.fx.particles = state.fx.particles.filter((p) => (p.life -= dt) > 0);
  for (const p of state.fx.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  state.fx.floaters = state.fx.floaters.filter((f) => (f.life -= dt) > 0);
  for (const f of state.fx.floaters) f.y -= 34 * dt;
  render(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

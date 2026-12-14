// Combat maths: damage and hit forecasts, status effects, and resolving a
// strike (with counterattack) so the preview always matches the outcome.

import { manhattan, rangeOf, terrainAt } from './board.js';

export function effectiveAtk(state, unit) {
  let atk = unit.cls.atk + (unit.hexTurns > 0 ? -3 : 0);
  if (terrainAt(state, unit.x, unit.y).high && unit.cls.range[1] > 1) atk += 1;
  if (unit.side === 'foe' && state.units.some((u) => u.hp > 0 && u.cls.boss)) atk += 1;
  return Math.max(1, atk);
}

export function effectiveDef(state, unit) {
  return unit.cls.def + terrainAt(state, unit.x, unit.y).def;
}

export function hitChance(state, attacker, defender) {
  const avoid = terrainAt(state, defender.x, defender.y).avoid;
  const speedEdge = (attacker.cls.speed - defender.cls.speed) * 2;
  return Math.max(35, Math.min(100, attacker.cls.hit + speedEdge - avoid));
}

export function forecast(state, attacker, defender, opts = {}) {
  const scale = opts.scale ?? 1;
  const raw = effectiveAtk(state, attacker) - effectiveDef(state, defender);
  const damage = Math.max(1, Math.round(raw * scale));
  const hit = opts.guaranteed ? 100 : hitChance(state, attacker, defender);
  const crit = opts.crit ?? (attacker.cls.speed - defender.cls.speed >= 4 ? 15 : 5);
  const [lo, hi] = rangeOf(state, defender);
  const dist = manhattan(attacker, defender);
  const canCounter = !opts.noCounter && defender.hp > damage && dist >= lo && dist <= hi;
  let counter = null;
  if (canCounter) {
    const counterRaw = effectiveAtk(state, defender) - effectiveDef(state, attacker);
    counter = {
      damage: Math.max(1, counterRaw),
      hit: hitChance(state, defender, attacker),
    };
  }
  return { damage, hit, crit, counter, kills: damage >= defender.hp };
}

// Backstab condition: the rogue strikes a foe that has another hero beside it.
export function backstabReady(state, rogue, target) {
  return state.units.some(
    (u) => u.hp > 0 && u.side === 'hero' && u !== rogue && manhattan(u, target) === 1,
  );
}

export function makeUnit(side, classId, cls, name, x, y, id) {
  return {
    id, side, classId, cls, name, x, y,
    hp: cls.hp, maxHp: cls.hp,
    moveLeft: cls.move, acted: false, moved: false,
    burnTurns: 0, hexTurns: 0, slowTurns: 0, stunned: false,
    px: x, py: y, flash: 0, shake: 0, deathFade: 0,
  };
}

export function livingUnits(state, side) {
  return state.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}

export function turnOrder(state) {
  return livingUnits(state).slice().sort((a, b) => b.cls.speed - a.cls.speed || a.id - b.id);
}

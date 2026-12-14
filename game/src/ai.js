// Enemy brain: every foe scores every tile it can reach against every hero
// it could strike from there, weighing damage, kills, counterattack risk and
// defensive ground. With no shot on offer it advances on the nearest hero,
// preferring forest, hills and the keep.

import { manhattan, pathTo, rangeOf, reachableTiles, terrainAt } from './board.js';
import { forecast } from './combat.js';

function groundBonus(state, x, y) {
  const ground = terrainAt(state, x, y);
  return ground.def * 1.6 + ground.avoid * 0.05 + (ground.heal ? 2 : 0);
}

export function planFoeTurn(state, foe) {
  const reach = reachableTiles(state, foe);
  const heroes = state.units.filter((u) => u.hp > 0 && u.side === 'hero');
  const [lo, hi] = rangeOf(state, foe);
  let best = null;

  for (const tile of reach.values()) {
    const saved = { x: foe.x, y: foe.y };
    foe.x = tile.x;
    foe.y = tile.y;
    for (const hero of heroes) {
      const dist = manhattan(foe, hero);
      if (dist < lo || dist > hi) continue;
      const shot = forecast(state, foe, hero);
      let score = shot.damage * (shot.hit / 100) * 3;
      if (shot.kills) score += 40;
      if (hero.cls.title.includes('Cleric') || hero.cls.title.includes('Mage')) score += 4;
      if (shot.counter) score -= shot.counter.damage * (shot.counter.hit / 100) * 2.2;
      score += groundBonus(state, tile.x, tile.y);
      score -= tile.cost * 0.15;
      // Class flavour: hexers curse healthy heroes, stalkers hamstring movers.
      let ability = false;
      if (foe.classId === 'hexer' && hero.hexTurns === 0 && hero.hp > shot.damage) {
        ability = true;
        score += 5;
      }
      if (foe.classId === 'stalker' && hero.slowTurns === 0 && hero.cls.move >= 5) {
        ability = true;
        score += 3;
      }
      if (!best || score > best.score) {
        best = { score, dest: { x: tile.x, y: tile.y }, target: hero, ability };
      }
    }
    foe.x = saved.x;
    foe.y = saved.y;
  }

  if (best) {
    best.path = pathTo(reach, best.dest.x, best.dest.y);
    return best;
  }

  // No attack available: close the distance, favouring safe ground.
  let advance = null;
  for (const tile of reach.values()) {
    const nearest = Math.min(...heroes.map((h) => Math.abs(h.x - tile.x) + Math.abs(h.y - tile.y)));
    const score = -nearest * 4 + groundBonus(state, tile.x, tile.y) - tile.cost * 0.2;
    if (!advance || score > advance.score) {
      advance = { score, dest: { x: tile.x, y: tile.y }, target: null, ability: false };
    }
  }
  advance.path = pathTo(reach, advance.dest.x, advance.dest.y);
  return advance;
}

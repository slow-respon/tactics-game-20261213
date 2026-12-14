// Board geometry: terrain lookup, movement flood-fill with terrain costs,
// attack-range rings, and line helpers. Pure functions over the battle state.

import { COLS, ROWS, TERRAIN } from './data.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(state, x, y) {
  return TERRAIN[state.map[y][x]] || TERRAIN['.'];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Allies can be passed through, foes block.
// Returns a Map of "x,y" -> {x, y, cost, from} for every reachable tile.
export function reachableTiles(state, unit) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const ground = terrainAt(state, nx, ny);
      if (!ground.pass) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + ground.cost;
      if (cost > unit.moveLeft) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x: nx, y: ny, cost, from: key(cur.x, cur.y) });
        queue.push({ x: nx, y: ny, cost });
      }
    }
  }
  // A unit may end its move only on an empty tile (or where it stands).
  for (const [k, tile] of [...best]) {
    const occupant = unitAt(state, tile.x, tile.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && reach.has(k)) {
    const tile = reach.get(k);
    path.unshift({ x: tile.x, y: tile.y });
    k = tile.from;
  }
  return path;
}

// Effective weapon range, with the hill bonus for ranged units.
export function rangeOf(state, unit) {
  const [lo, hi] = unit.cls.range;
  const onHill = terrainAt(state, unit.x, unit.y).high && hi > 1;
  return [lo, hi + (onHill ? 1 : 0)];
}

export function tilesInRange(state, unit, fromX = unit.x, fromY = unit.y) {
  const [lo, hi] = rangeOf(state, unit);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (d >= lo && d <= hi) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Every tile the unit could attack after moving: the union of range rings
// around each reachable tile. Shown as the red threat overlay.
export function threatTiles(state, unit, reach) {
  const seen = new Set();
  const tiles = [];
  for (const tile of reach.values()) {
    for (const t of tilesInRange(state, unit, tile.x, tile.y)) {
      const k = key(t.x, t.y);
      if (!seen.has(k)) {
        seen.add(k);
        tiles.push(t);
      }
    }
  }
  return tiles;
}

export function adjacentTiles(x, y) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
    .filter((t) => inBoard(t.x, t.y));
}

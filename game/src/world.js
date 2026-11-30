// Emberfall Vale — the world itself: terrain, resource nodes, buildings.
// One job: grow the vale from a seed and answer "what is here, and can I walk there".
import { TILE, WORLD_TILES } from './config.js';
import { makeRng, tileHash } from './random.js';

export const T_GRASS = 0;
export const T_FOREST = 1;
export const T_WATER = 2;
export const T_SAND = 3;
export const T_ROCK = 4;

function blob(rng, tiles, kind, cx, cy, radius) {
  for (let y = Math.max(0, cy - radius); y <= Math.min(WORLD_TILES - 1, cy + radius); y += 1) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(WORLD_TILES - 1, cx + radius); x += 1) {
      const d = Math.hypot(x - cx, y - cy) + rng.range(-1.2, 1.2);
      if (d < radius) tiles[y * WORLD_TILES + x] = kind;
    }
  }
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const tiles = new Uint8Array(WORLD_TILES * WORLD_TILES); // all grass
  // Ponds, then sand rims, then forest patches, then rocky ground.
  const ponds = [];
  for (let i = 0; i < 5; i += 1) {
    const cx = rng.int(8, WORLD_TILES - 9);
    const cy = rng.int(8, WORLD_TILES - 9);
    const r = rng.int(3, 6);
    ponds.push({ cx, cy, r });
    blob(rng, tiles, T_SAND, cx, cy, r + 1);
    blob(rng, tiles, T_WATER, cx, cy, r);
  }
  for (let i = 0; i < 9; i += 1) blob(rng, tiles, T_FOREST, rng.int(6, WORLD_TILES - 7), rng.int(6, WORLD_TILES - 7), rng.int(4, 8));
  for (let i = 0; i < 6; i += 1) blob(rng, tiles, T_ROCK, rng.int(6, WORLD_TILES - 7), rng.int(6, WORLD_TILES - 7), rng.int(2, 4));

  const world = { tiles, trees: [], rocks: [], bushes: [], tufts: [], shrooms: [], buildings: [], seed };
  const walkable = (x, y) => {
    const t = tileAt(world, x, y);
    return t !== T_WATER;
  };
  const scatter = (list, count, kinds, minGap) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = rng.range(3 * TILE, (WORLD_TILES - 3) * TILE);
      const y = rng.range(3 * TILE, (WORLD_TILES - 3) * TILE);
      const t = tileAt(world, x, y);
      if (!kinds.includes(t)) continue;
      if (list.some((e) => Math.hypot(e.x - x, e.y - y) < minGap)) continue;
      list.push({ x, y, hp: 3, maxHp: 3, variant: rng.next(), regrow: 0 });
      placed += 1;
    }
  };
  // Trees cluster in the forest; rocks on stone and grass; bushes and tufts anywhere dry.
  scatter(world.trees, 110, [T_GRASS, T_FOREST], 52);
  scatter(world.rocks, 46, [T_GRASS, T_ROCK], 70);
  scatter(world.bushes, 26, [T_GRASS, T_FOREST], 90);
  scatter(world.tufts, 140, [T_GRASS, T_FOREST, T_SAND], 34);
  scatter(world.shrooms, 22, [T_FOREST, T_GRASS], 80);
  return world;
}

export function tileAt(world, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) return T_WATER;
  return world.tiles[ty * WORLD_TILES + tx];
}

export function tileVariant(x, y) { return tileHash(Math.floor(x / TILE), Math.floor(y / TILE)); }

// A circle (the player, a wolf) against terrain and solid nodes.
export function blockedAt(world, x, y, radius) {
  if (x < radius || y < radius || x > WORLD_TILES * TILE - radius || y > WORLD_TILES * TILE - radius) return true;
  for (const [cx, cy] of [[x - radius, y - radius], [x + radius, y - radius], [x - radius, y + radius], [x + radius, y + radius], [x, y]]) {
    if (tileAt(world, cx, cy) === T_WATER) return true;
  }
  for (const tree of world.trees) {
    if (tree.hp > 0 && Math.hypot(tree.x - x, tree.y - y) < 20 + radius) return true;
  }
  for (const rock of world.rocks) {
    if (rock.hp > 0 && Math.hypot(rock.x - x, rock.y - y) < 22 + radius) return true;
  }
  for (const b of world.buildings) {
    if (b.kind === 'wall' && Math.hypot(b.x - x, b.y - y) < 26 + radius) return true;
    if (b.kind === 'campfire' && Math.hypot(b.x - x, b.y - y) < 24 + radius) return true;
    if (b.kind === 'shelter' && Math.hypot(b.x - x, b.y - y) < 30 + radius) return true;
  }
  return false;
}

// Nearest gatherable node inside reach of (x, y), preferring the aim direction.
export function nearestNode(world, x, y, reach, ax, ay) {
  let best = null;
  let bestScore = Infinity;
  const consider = (list, kind, radius) => {
    for (const e of list) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d > reach + radius) continue;
      const dot = d === 0 ? 1 : ((e.x - x) * ax + (e.y - y) * ay) / d;
      const score = d - Math.max(0, dot) * 18;
      if (score < bestScore) { bestScore = score; best = { kind, node: e, dist: d }; }
    }
  };
  consider(world.trees, 'tree', 18);
  consider(world.rocks, 'rock', 20);
  consider(world.bushes, 'bush', 16);
  consider(world.tufts, 'tuft', 12);
  consider(world.shrooms, 'shroom', 12);
  return best;
}

export function nearestBuilding(world, x, y, kinds, radius) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.buildings) {
    if (!kinds.includes(b.kind)) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < radius && d < bestD) { bestD = d; best = b; }
  }
  return best;
}

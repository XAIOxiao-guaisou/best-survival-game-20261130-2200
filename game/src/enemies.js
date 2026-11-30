// Emberfall Vale — the threat: gloomwolves that hunt by night.
// One job: spawn them at dusk, steer them at the player, keep them out of firelight.
import { ALPHA_DAMAGE, ALPHA_HP, TILE, WOLF_ATTACK_CD, WOLF_DAMAGE, WOLF_FIRE_KEEPOUT, WOLF_HP, WOLF_SPEED, WORLD_SIZE } from './config.js';

export function spawnWolf(rng, player, day, alpha) {
  // Appear at the world's edge, a good run from the player.
  let x = 0;
  let y = 0;
  for (let tries = 0; tries < 12; tries += 1) {
    const edge = rng.int(0, 3);
    if (edge === 0) { x = rng.range(2 * TILE, WORLD_SIZE - 2 * TILE); y = 2 * TILE; }
    if (edge === 1) { x = rng.range(2 * TILE, WORLD_SIZE - 2 * TILE); y = WORLD_SIZE - 2 * TILE; }
    if (edge === 2) { x = 2 * TILE; y = rng.range(2 * TILE, WORLD_SIZE - 2 * TILE); }
    if (edge === 3) { x = WORLD_SIZE - 2 * TILE; y = rng.range(2 * TILE, WORLD_SIZE - 2 * TILE); }
    if (Math.hypot(x - player.x, y - player.y) > 520) break;
  }
  return {
    x, y, hp: alpha ? ALPHA_HP : WOLF_HP, maxHp: alpha ? ALPHA_HP : WOLF_HP,
    alpha, speed: WOLF_SPEED * (alpha ? 1.08 : 1),
    attackCd: 0, walkPhase: rng.range(0, 6), hitT: 0, lungeT: 0,
    damage: alpha ? ALPHA_DAMAGE : WOLF_DAMAGE,
  };
}

// How many wolves the night brings: one more each night, up to six, plus an alpha from day 4.
export function wolvesForNight(day) {
  return { count: Math.min(1 + day, 6), alpha: day >= 4 };
}

// The keepout circle of a lit fire: wolves will not step inside it.
function fireCircle(b) {
  return { x: b.x, y: b.y, r: b.kind === 'campfire' ? WOLF_FIRE_KEEPOUT + 40 : WOLF_FIRE_KEEPOUT };
}

function insideCircle(c, x, y) {
  return Math.hypot(c.x - x, c.y - y) < c.r;
}

export function stepWolf(wolf, state, dt) {
  const { player, world } = state;
  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  wolf.attackCd = Math.max(0, wolf.attackCd - dt);
  wolf.hitT = Math.max(0, wolf.hitT - dt);
  wolf.lungeT = Math.max(0, wolf.lungeT - dt);

  // A wolf will not step into firelight: when its stride would cross any fire's
  // keepout circle, it slides along that circle's edge instead, still hunting.
  // Every fire is checked, because two overlapping lights must not give a wolf
  // a way in: circling one torch must never carry it inside the campfire's ring.
  const mx = dx / dist;
  const my = dy / dist;
  const speed = wolf.lungeT > 0 ? wolf.speed * 1.9 : wolf.speed;
  let nx = wolf.x + mx * speed * dt;
  let ny = wolf.y + my * speed * dt;
  for (const b of world.buildings) {
    if (b.kind !== 'campfire' && b.kind !== 'torch') continue;
    const c = fireCircle(b);
    if (!insideCircle(c, wolf.x, wolf.y) && insideCircle(c, nx, ny)) {
      const fx = wolf.x - c.x;
      const fy = wolf.y - c.y;
      const fl = Math.hypot(fx, fy) || 1;
      let tx = -fy / fl;
      let ty = fx / fl;
      if (tx * mx + ty * my < 0) { tx = -tx; ty = -ty; }
      nx = wolf.x + tx * speed * dt;
      ny = wolf.y + ty * speed * dt;
    }
  }
  wolf.x = nx;
  wolf.y = ny;
  wolf.walkPhase += dt * 9;

  // Spike traps bite anything that crosses them.
  for (const b of world.buildings) {
    if (b.kind === 'spikes' && Math.hypot(b.x - wolf.x, b.y - wolf.y) < 30) {
      wolf.hp -= 18 * dt * 2;
      wolf.hitT = 0.25;
    }
  }
  // Walls hold a wolf up: it chews instead of passing.
  for (const b of world.buildings) {
    if (b.kind === 'wall' && Math.hypot(b.x - wolf.x, b.y - wolf.y) < 34) {
      b.hp -= 6 * dt;
      wolf.x -= mx * speed * dt * 0.9;
      wolf.y -= my * speed * dt * 0.9;
    }
  }
  // Bite when close.
  if (dist < 34 && wolf.attackCd <= 0) {
    wolf.attackCd = WOLF_ATTACK_CD;
    wolf.lungeT = 0.25;
    return { bite: wolf.damage };
  }
  return null;
}

// Emberfall Vale — the simulation: one fixed step of the whole game.
// One job: advance time, needs, gathering, building, wolves and the win/lose line.
// No DOM, no Math.random, no Date: the same seed and inputs always replay the same vale.
import {
  DAY_LENGTH, FIRE_WARMTH_RADIUS, FREEZE_DAMAGE, GATHER_REACH, HATCHET_DAMAGE, HATCHET_REACH,
  HEALTH_REGEN, HUNGER_DRAIN, PLAYER_SPEED, SHELTER_RADIUS, SPEAR_DAMAGE, SPEAR_REACH,
  STARVE_DAMAGE, SWING_TIME, TILE, WARMTH_DAY_REGEN, WARMTH_NIGHT_DRAIN, FIRE_WARMTH_REGEN,
  WIN_DAY, WORLD_SIZE, isNight,
} from './config.js';
import { makeRng } from './random.js';
import { blockedAt, generateWorld, nearestBuilding, nearestNode, tileAt } from './world.js';
import { addItem, createPlayer, eatItem } from './player.js';
import { craft, placeBuilding } from './crafting.js';
import { spawnWolf, stepWolf, wolvesForNight } from './enemies.js';

export function createGame(seed = 7) {
  const rng = makeRng(seed);
  const world = generateWorld(seed);
  // Start near the middle, on dry ground.
  let px = WORLD_SIZE / 2;
  let py = WORLD_SIZE / 2;
  for (let tries = 0; tries < 40 && tileAt(world, px, py) === 2; tries += 1) {
    px += TILE;
    if (px > WORLD_SIZE - 4 * TILE) { px = WORLD_SIZE / 2; py += TILE; }
  }
  const player = createPlayer(px, py);
  return {
    seed, rng, world, player,
    time: 0.06, day: 1, elapsed: 0,
    wolves: [], particles: [], floaters: [],
    screen: 'title', // title | play | over | win
    weather: { rain: 0, target: 0, timer: 30 },
    nightSpawned: false, dawnCounted: false,
    craftOpen: false, placeMode: null,
    message: '', messageT: 0, toast: '', toastT: 0,
    shake: 0, stats: { gathered: 0, built: 0, kills: 0 },
    score: 0,
  };
}

export function scoreOf(state) {
  const s = state.stats;
  return (state.day - 1) * 100 + s.kills * 20 + s.gathered + s.built * 15 + Math.floor(state.elapsed / 60);
}

function say(state, text, toast = false) {
  if (toast) { state.toast = text; state.toastT = 3; }
  else { state.message = text; state.messageT = 4; }
}

function burst(state, x, y, kind, n = 8) {
  for (let i = 0; i < n; i += 1) {
    state.particles.push({
      x, y, kind, life: 0.5 + state.rng.next() * 0.5, maxLife: 1,
      vx: (state.rng.next() - 0.5) * 90, vy: -20 - state.rng.next() * 60,
    });
  }
}

function floater(state, x, y, text, color = '#ffe9a8') {
  state.floaters.push({ x, y, text, color, life: 1.2 });
}

function nearFire(state, radius) {
  const { player, world } = state;
  for (const b of world.buildings) {
    if ((b.kind === 'campfire' || b.kind === 'torch') && Math.hypot(b.x - player.x, b.y - player.y) < radius) return b;
  }
  return null;
}

function swing(state) {
  const p = state.player;
  if (p.swingT > 0) return;
  p.swingT = SWING_TIME;
  p.swingKind = p.spear ? 'spear' : 'hatchet';
  const reach = p.spear ? SPEAR_REACH : HATCHET_REACH;
  const dmg = p.spear ? SPEAR_DAMAGE : HATCHET_DAMAGE;
  const ax = p.aimX - p.x;
  const ay = p.aimY - p.y;
  const len = Math.hypot(ax, ay) || 1;
  const ux = ax / len;
  const uy = ay / len;
  // Wolves first: a swing that can bite, bites.
  let hitWolf = false;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d > reach + 16) continue;
    const dot = ((w.x - p.x) * ux + (w.y - p.y) * uy) / d;
    if (dot < 0.1) continue;
    w.hp -= dmg;
    w.hitT = 0.3;
    burst(state, w.x, w.y, 'hit', 6);
    hitWolf = true;
    if (w.hp <= 0) {
      state.stats.kills += 1;
      p.kills += 1;
      addItem(p, 'rawMeat', 2);
      floater(state, w.x, w.y, '+2 raw meat', '#ff9d7a');
      burst(state, w.x, w.y, 'poof', 14);
      say(state, 'The gloomwolf falls. Its meat will roast well.', true);
    }
    break;
  }
  if (hitWolf) { state.events.push('swingHit'); return; }
  // Otherwise the swing works the nearest node.
  const found = nearestNode(state.world, p.x, p.y, GATHER_REACH, ux, uy);
  if (!found) return;
  const { kind, node } = found;
  if (kind === 'tree' || kind === 'rock') {
    node.hp -= 1;
    burst(state, node.x, node.y, kind === 'tree' ? 'leaf' : 'chip', 6);
    if (node.hp <= 0) {
      if (kind === 'tree') { addItem(p, 'wood', 3); floater(state, node.x, node.y, '+3 wood'); }
      else { addItem(p, 'stone', 2); floater(state, node.x, node.y, '+2 stone'); }
      p.gathered += 1;
      state.stats.gathered += 1;
    } else {
      if (kind === 'tree') { addItem(p, 'wood', 1); floater(state, node.x, node.y, '+1 wood'); }
      else { addItem(p, 'stone', 1); floater(state, node.x, node.y, '+1 stone'); }
      p.gathered += 1;
      state.stats.gathered += 1;
    }
    state.events.push(kind === 'tree' ? 'chop' : 'mine');
    return;
  }
  if (kind === 'bush') {
    node.hp = 0;
    node.regrow = 90;
    addItem(p, 'berry', 2);
    floater(state, node.x, node.y, '+2 emberberries');
    p.gathered += 1;
    state.stats.gathered += 1;
    state.events.push('pick');
    return;
  }
  if (kind === 'tuft') {
    node.hp = 0;
    addItem(p, 'fiber', 1);
    floater(state, node.x, node.y, '+1 fiber');
    p.gathered += 1;
    state.stats.gathered += 1;
    state.events.push('pick');
    return;
  }
  if (kind === 'shroom') {
    node.hp = 0;
    node.regrow = 120;
    addItem(p, 'shroom', 1);
    floater(state, node.x, node.y, '+1 glowshroom');
    p.gathered += 1;
    state.stats.gathered += 1;
    state.events.push('pick');
  }
}

function interact(state) {
  const p = state.player;
  // Cooking comes first: raw meat beside a campfire becomes roast meat.
  const fire = nearestBuilding(state.world, p.x, p.y, ['campfire'], 80);
  if (fire && p.inv.rawMeat > 0) {
    p.inv.rawMeat -= 1;
    addItem(p, 'cookedMeat', 1);
    floater(state, fire.x, fire.y - 30, 'Roasted! +1 roast meat', '#ffb35c');
    state.events.push('cook');
    say(state, 'The meat crackles over the fire. Supper is served.', true);
    return;
  }
  // Otherwise gather the nearest node without aiming.
  const found = nearestNode(state.world, p.x, p.y, GATHER_REACH + 6, 0, 0);
  if (found && (found.kind === 'bush' || found.kind === 'tuft' || found.kind === 'shroom')) {
    const keep = state.events;
    state.events = [];
    swing(state);
    state.events = keep.concat(state.events);
  }
}

// One fixed step. `input` carries the frame's intent; missing fields are idle.
export function stepGame(state, input, dt) {
  state.events = [];
  if (state.screen !== 'play') return state;
  const p = state.player;
  const w = state.world;

  // --- clock: a day rolls over at dawn, wolves arrive at dusk ---
  state.time += dt / DAY_LENGTH;
  state.elapsed += dt;
  if (state.time >= 1) {
    state.time -= 1;
    state.day += 1;
    state.nightSpawned = false;
    if (state.day >= WIN_DAY) {
      state.screen = 'win';
      state.score = scoreOf(state);
      state.events.push('win');
      return state;
    }
    say(state, `Day ${state.day} breaks over the vale.`, true);
  }
  if (isNight(state.time) && !state.nightSpawned) {
    state.nightSpawned = true;
    const { count, alpha } = wolvesForNight(state.day);
    for (let i = 0; i < count; i += 1) state.wolves.push(spawnWolf(state.rng, p, state.day, alpha && i === 0));
    say(state, `Night ${state.day} falls — howls rise beyond the trees. Stay by the fire.`, true);
    state.events.push('howl');
  }

  // --- weather: rain drifts in and out ---
  state.weather.timer -= dt;
  if (state.weather.timer <= 0) {
    state.weather.timer = 25 + state.rng.next() * 30;
    state.weather.target = state.rng.chance(0.3) ? 1 : 0;
  }
  state.weather.rain += Math.sign(state.weather.target - state.weather.rain) * dt * 0.2;
  state.weather.rain = Math.max(0, Math.min(1, state.weather.rain));

  // --- movement ---
  const mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mlen = Math.hypot(mx, my) || 1;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    const nx = p.x + (mx / mlen) * PLAYER_SPEED * dt;
    const ny = p.y + (my / mlen) * PLAYER_SPEED * dt;
    if (!blockedAt(w, nx, p.y, p.radius)) p.x = nx;
    if (!blockedAt(w, p.x, ny, p.radius)) p.y = ny;
    p.walkPhase += dt * 10;
    if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  }
  if (input.aimX !== undefined) { p.aimX = input.aimX; p.aimY = input.aimY; }
  p.swingT = Math.max(0, p.swingT - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.eatT = Math.max(0, p.eatT - dt);
  state.shake = Math.max(0, state.shake - dt * 3);

  // --- actions ---
  if (input.attack) swing(state);
  if (input.interact) interact(state);
  if (input.eat) {
    if (eatItem(p, input.eat)) { state.events.push('eat'); floater(state, p.x, p.y - 24, 'Ate ' + input.eat, '#b8ff9d'); }
  }
  if (input.craft) {
    const made = craft(p, input.craft);
    if (made.ok) {
      if (made.place) {
        state.placeMode = input.craft;
        say(state, `Place the ${input.craft} with a click — right-click to cancel.`, true);
      } else {
        state.events.push('craft');
        say(state, 'The ember spear is forged. It feels hungry for wolves.', true);
      }
    } else {
      say(state, `Cannot craft that: ${made.why}.`, true);
    }
  }
  if (input.place && state.placeMode) {
    const pd = Math.hypot(input.place.x - p.x, input.place.y - p.y);
    if (pd < 50) {
      say(state, 'Too close to your own feet — step back and place it further out.', true);
    } else if (placeBuilding(w, state.placeMode, input.place.x, input.place.y)) {
      state.events.push('build');
      p.built += 1;
      state.stats.built += 1;
      say(state, `Built: ${state.placeMode}. The vale feels a little safer.`, true);
      state.placeMode = null;
    } else {
      say(state, 'No room to build there.', true);
    }
  }
  if (input.cancelPlace) state.placeMode = null;

  // --- needs: hunger, warmth, health ---
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  const fire = nearFire(state, FIRE_WARMTH_RADIUS);
  const shelter = nearestBuilding(w, p.x, p.y, ['shelter'], SHELTER_RADIUS);
  if (isNight(state.time)) {
    p.warmth = Math.max(0, p.warmth - (fire ? 0 : WARMTH_NIGHT_DRAIN) * dt);
    if (fire) p.warmth = Math.min(100, p.warmth + FIRE_WARMTH_REGEN * dt);
  } else {
    p.warmth = Math.min(100, p.warmth + WARMTH_DAY_REGEN * dt);
    if (fire) p.warmth = Math.min(100, p.warmth + FIRE_WARMTH_REGEN * dt);
  }
  if (shelter) p.warmth = Math.min(100, p.warmth + 8 * dt);
  if (p.hunger <= 0) p.hp -= STARVE_DAMAGE * dt;
  if (p.warmth <= 0) p.hp -= FREEZE_DAMAGE * dt;
  if (p.hunger > 55 && p.warmth > 35 && p.hp > 0) {
    p.hp = Math.min(p.maxHp, p.hp + HEALTH_REGEN * dt + (shelter ? 1.7 * dt : 0));
  }
  if (p.hp <= 0) {
    p.hp = 0;
    state.screen = 'over';
    state.score = scoreOf(state);
    state.events.push('lose');
    return state;
  }

  // --- wolves: hunt, bite, die ---
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = state.wolves[i];
    const bite = stepWolf(wolf, state, dt);
    if (bite) {
      p.hp = Math.max(0, p.hp - bite.bite);
      p.hurtT = 0.6;
      state.shake = 0.6;
      state.events.push('hurt');
      burst(state, p.x, p.y, 'hit', 8);
    }
    if (wolf.hp <= 0) state.wolves.splice(i, 1);
  }
  for (let i = w.buildings.length - 1; i >= 0; i -= 1) {
    if (w.buildings[i].hp <= 0) {
      say(state, `The ${w.buildings[i].kind} is destroyed!`, true);
      burst(state, w.buildings[i].x, w.buildings[i].y, 'chip', 12);
      w.buildings.splice(i, 1);
    }
  }
  // Regrow: bushes and shrooms come back with the seasons.
  for (const list of [w.bushes, w.shrooms]) {
    for (const e of list) {
      if (e.hp <= 0 && e.regrow > 0) {
        e.regrow -= dt;
        if (e.regrow <= 0) e.hp = 3;
      }
    }
  }
  // Daylight thins the pack: wolves melt away at dawn.
  if (!isNight(state.time) && state.wolves.length > 0 && state.rng.chance(dt * 0.2)) {
    state.wolves.shift();
  }

  // --- ambience: embers always falling, fireflies by night ---
  if (state.rng.chance(dt * 6)) {
    state.particles.push({
      x: p.x + (state.rng.next() - 0.5) * 900, y: p.y - 380 + state.rng.next() * 60,
      kind: 'ember', life: 2 + state.rng.next() * 2, maxLife: 4,
      vx: (state.rng.next() - 0.5) * 14, vy: 22 + state.rng.next() * 22,
    });
  }
  if (isNight(state.time) && state.rng.chance(dt * 4)) {
    state.particles.push({
      x: p.x + (state.rng.next() - 0.5) * 700, y: p.y + (state.rng.next() - 0.5) * 460,
      kind: 'firefly', life: 3 + state.rng.next() * 2, maxLife: 5,
      vx: (state.rng.next() - 0.5) * 24, vy: (state.rng.next() - 0.5) * 24,
    });
  }
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.life -= dt;
    f.y -= 22 * dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  state.messageT = Math.max(0, state.messageT - dt);
  state.toastT = Math.max(0, state.toastT - dt);
  return state;
}

// Emberfall Vale — screenshot scenes behind ?shot=cover|night|gather|fight.
// One job: play the real game forward from a fresh world with a scripted
// autopilot, so each frame is what a short game really looks like and the
// same seed always gives the same frame.
import { DAY_LENGTH } from './config.js';
import { createGame, stepGame } from './sim.js';
import { blockedAt } from './world.js';

const STEP = 1 / 60;
const SEED = 7;

function idle() { return {}; }

function toward(state, tx, ty) {
  const p = state.player;
  return {
    up: ty < p.y - 6,
    down: ty > p.y + 6,
    left: tx < p.x - 6,
    right: tx > p.x + 6,
    aimX: tx, aimY: ty,
  };
}

// Run steps until `done(state)` or the budget runs out.
function runUntil(state, done, budget, inputFn) {
  let n = 0;
  while (!done(state) && n < budget) {
    stepGame(state, inputFn(state, n), STEP);
    n += 1;
  }
  return n;
}

// The nearest node the autopilot can actually walk to in a straight line:
// ponds and thickets strand a pilot that only steers at its target. Samples
// stop short of the target, so the node's own bulk never reads as blocked.
function segmentClear(state, tx, ty) {
  const p = state.player;
  const dist = Math.hypot(tx - p.x, ty - p.y);
  const ux = (tx - p.x) / dist;
  const uy = (ty - p.y) / dist;
  for (let d = 16; d < dist - 60; d += 16) {
    if (blockedAt(state.world, p.x + ux * d, p.y + uy * d, 14)) return false;
  }
  return true;
}

// Walk to the nearest reachable node of a kind and work it until `have(state)` is true.
// A node the pilot cannot close on for 3 seconds is banned for this call, so a
// pond or a thicket never strands the whole scene.
function nearestWanted(state, kinds, banned = new Set()) {
  const p = state.player;
  const lists = { tree: state.world.trees, rock: state.world.rocks, bush: state.world.bushes, tuft: state.world.tufts, shroom: state.world.shrooms };
  const found = [];
  for (const kind of kinds) {
    for (const e of lists[kind]) {
      if (e.hp <= 0 || banned.has(e)) continue;
      found.push({ kind, node: e, dist: Math.hypot(e.x - p.x, e.y - p.y) });
    }
  }
  found.sort((a, b) => a.dist - b.dist);
  for (const f of found) {
    if (segmentClear(state, f.node.x, f.node.y)) return f;
  }
  return found[0] ?? null;
}

function harvest(state, kinds, have) {
  const banned = new Set();
  let target = null;
  let lastDist = Infinity;
  let stall = 0;
  return runUntil(state, have, 60 * 60, (s) => {
    // A wolf at arm's length comes first.
    const { wolf, dist } = nearestWolf(s);
    if (wolf && dist < 60) return { attack: true, aimX: wolf.x, aimY: wolf.y };
    if (!target || target.node.hp <= 0) {
      target = nearestWanted(s, kinds, banned);
      lastDist = Infinity;
      stall = 0;
    }
    if (!target) return idle();
    const p = s.player;
    const d = Math.hypot(target.node.x - p.x, target.node.y - p.y);
    if (d > lastDist - 5) { stall += 1; } else { stall = 0; }
    lastDist = d;
    if (stall > 180) {
      banned.add(target.node);
      target = null;
      return idle();
    }
    if (d < 55) return { attack: true, aimX: target.node.x, aimY: target.node.y };
    return toward(s, target.node.x, target.node.y);
  });
}

function gatherBase(state) {
  const p = state.player;
  harvest(state, ['tree'], () => p.inv.wood >= 17);
  harvest(state, ['rock'], () => p.inv.stone >= 7);
  harvest(state, ['bush'], () => p.inv.berry >= 4);
  harvest(state, ['tuft'], () => p.inv.fiber >= 5);
  // Forge the spear, then raise the camp: fire, torch, wall, spikes.
  stepGame(state, { craft: 'spear' }, STEP);
  stepGame(state, { craft: 'campfire' }, STEP);
  stepGame(state, { place: { x: p.x + 60, y: p.y } }, STEP);
  stepGame(state, { craft: 'torch' }, STEP);
  stepGame(state, { place: { x: p.x - 70, y: p.y + 40 } }, STEP);
  stepGame(state, { craft: 'wall' }, STEP);
  stepGame(state, { place: { x: p.x + 110, y: p.y - 50 } }, STEP);
  stepGame(state, { craft: 'spikes' }, STEP);
  stepGame(state, { place: { x: p.x + 70, y: p.y + 70 } }, STEP);
}

// Step with no input until the clock reaches `target` (same day, else next).
function fastForward(state, target) {
  runUntil(state, (s) => s.time >= target && s.day === state.day, 60 * DAY_LENGTH, idle);
}

function nearestWolf(state) {
  let best = null;
  let bestD = Infinity;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - state.player.x, w.y - state.player.y);
    if (d < bestD) { bestD = d; best = w; }
  }
  return { wolf: best, dist: bestD };
}

export function stageShot(name, seed = SEED) {
  const state = createGame(seed);
  state.screen = 'play';
  gatherBase(state);
  if (name === 'night') {
    fastForward(state, 0.7);
    runUntil(state, () => state.elapsed > 0 && nearestWolf(state).dist < 220, 60 * 30, idle);
    clearNotices(state);
    return state;
  }
  if (name === 'gather') {
    fastForward(state, 0.12);
    state.craftOpen = true;
    // Mid-swing on the nearest tree, pack full of the morning's work.
    runUntil(state, (s) => s.player.swingT > 0.15, 60 * 30, (s) => {
      const found = nearestWanted(s, ['tree', 'rock', 'bush', 'tuft']);
      if (!found) return idle();
      const d = Math.hypot(found.node.x - s.player.x, found.node.y - s.player.y);
      if (d < 55) return { attack: true, aimX: found.node.x, aimY: found.node.y };
      return toward(s, found.node.x, found.node.y);
    });
    clearNotices(state);
    return state;
  }
  if (name === 'fight') {
    fastForward(state, 0.9);
    // Step out of the firelight and meet the nearest wolf while night still holds.
    runUntil(state, (s) => {
      const { wolf, dist } = nearestWolf(s);
      return wolf !== null && dist < 70 && s.player.swingT > 0.1;
    }, 60 * 30, (s) => {
      const { wolf } = nearestWolf(s);
      if (!wolf) return idle();
      const d = Math.hypot(wolf.x - s.player.x, wolf.y - s.player.y);
      if (d < 58) return { attack: true, aimX: wolf.x, aimY: wolf.y };
      return toward(s, wolf.x, wolf.y);
    });
    clearNotices(state);
    return state;
  }
  // Cover: a calm afternoon by the fire, the vale at its prettiest.
  fastForward(state, 0.3);
  state.coverTitle = true;
  clearNotices(state);
  return state;
}

// Staging chatter ("short of materials", "built: ...") is not part of the shot.
function clearNotices(state) {
  state.toast = '';
  state.toastT = 0;
  state.message = '';
  state.messageT = 0;
}

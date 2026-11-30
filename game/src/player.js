// Emberfall Vale — the player: Ash, the ember-keeper.
// One job: the survivor's body, needs and pack.
import { FOODS, PLAYER_RADIUS } from './config.js';

export function createPlayer(x, y) {
  return {
    x, y, radius: PLAYER_RADIUS,
    hp: 100, maxHp: 100,
    hunger: 100, warmth: 100,
    facing: 1, // -1 left, 1 right (drawn flip)
    aimX: x + 40, aimY: y,
    moving: false, walkPhase: 0,
    swingT: 0, swingKind: 'hatchet',
    hurtT: 0, eatT: 0,
    spear: false,
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0, shroom: 0, rawMeat: 0, cookedMeat: 0 },
    kills: 0, gathered: 0, built: 0, eaten: 0,
  };
}

export function addItem(player, item, n) {
  player.inv[item] = (player.inv[item] ?? 0) + n;
}

export function eatItem(player, item) {
  const food = FOODS[item];
  if (!food || (player.inv[item] ?? 0) <= 0) return false;
  player.inv[item] -= 1;
  player.hunger = Math.min(100, player.hunger + food.hunger);
  player.hp = Math.min(player.maxHp, Math.max(0, player.hp + food.health));
  player.eaten += 1;
  player.eatT = 0.5;
  return true;
}

// Spend a recipe's cost; false when the pack is short.
export function spendItems(player, cost) {
  for (const [item, n] of Object.entries(cost)) {
    if ((player.inv[item] ?? 0) < n) return false;
  }
  for (const [item, n] of Object.entries(cost)) player.inv[item] -= n;
  return true;
}

export function hasItems(player, cost) {
  return Object.entries(cost).every(([item, n]) => (player.inv[item] ?? 0) >= n);
}

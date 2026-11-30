// Emberfall Vale — crafting and building.
// One job: turn gathered goods into tools, fire and shelter.
import { RECIPES } from './config.js';
import { hasItems, spendItems } from './player.js';

export function canCraft(player, id) {
  const recipe = RECIPES[id];
  return recipe !== undefined && hasItems(player, recipe.cost);
}

export function craft(player, id) {
  const recipe = RECIPES[id];
  if (!recipe) return { ok: false, why: 'no such recipe' };
  if (id === 'spear' && player.spear) return { ok: false, why: 'already forged' };
  if (!spendItems(player, recipe.cost)) return { ok: false, why: 'short of materials' };
  if (id === 'spear') player.spear = true;
  return { ok: true, place: recipe.place, id };
}

// Drop a crafted building at (x, y); false when the spot is taken.
export function placeBuilding(world, kind, x, y) {
  for (const b of world.buildings) {
    if (Math.hypot(b.x - x, b.y - y) < 60) return false;
  }
  const hp = kind === 'wall' ? 50 : kind === 'shelter' ? 80 : 40;
  world.buildings.push({ kind, x, y, hp, maxHp: hp, lit: true, flicker: (((x * 31 + y * 17) % 100) + 100) % 100 / 100 });
  return true;
}

export function buildingLabel(kind) {
  return { campfire: 'Campfire', torch: 'Pitch torch', wall: 'Log wall', spikes: 'Spike trap', shelter: 'Lean-to shelter' }[kind] ?? kind;
}

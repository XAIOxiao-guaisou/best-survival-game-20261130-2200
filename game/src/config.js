// Emberfall Vale — tuning, recipes and world constants.
// One job: every number the rest of the game agrees on lives here.
export const GAME_NAME = 'Emberfall Vale';
export const TILE = 40;
export const WORLD_TILES = 64;
export const WORLD_SIZE = WORLD_TILES * TILE;
export const DAY_LENGTH = 240; // seconds of game time in one full day
export const WIN_DAY = 6; // dawn of day 6 means five nights survived
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const PLAYER_SPEED = 155;
export const PLAYER_RADIUS = 14;
export const GATHER_REACH = 62;
export const HATCHET_REACH = 40;
export const SPEAR_REACH = 58;
export const HATCHET_DAMAGE = 8;
export const SPEAR_DAMAGE = 20;
export const SWING_TIME = 0.28;

export const HUNGER_DRAIN = 100 / 300; // per second
export const WARMTH_NIGHT_DRAIN = 2.5; // per second, away from fire
export const WARMTH_DAY_REGEN = 4;
export const FIRE_WARMTH_REGEN = 12;
export const STARVE_DAMAGE = 2.5; // hp per second at 0 hunger
export const FREEZE_DAMAGE = 2; // hp per second at 0 warmth
export const HEALTH_REGEN = 0.8; // hp per second when fed and warm

export const WOLF_SPEED = 96;
export const WOLF_HP = 30;
export const WOLF_DAMAGE = 9;
export const WOLF_ATTACK_CD = 1.1;
export const ALPHA_HP = 60;
export const ALPHA_DAMAGE = 12;
export const WOLF_FIRE_KEEPOUT = 130; // wolves will not step inside a fire's light

export const FIRE_LIGHT = 200; // campfire light radius
export const FIRE_WARMTH_RADIUS = 175;
export const TORCH_LIGHT = 115;
export const SHELTER_RADIUS = 135;

// Eating: what each food gives back.
export const FOODS = {
  berry: { hunger: 22, health: 0, label: 'Emberberry' },
  cookedMeat: { hunger: 45, health: 6, label: 'Roast ember-meat' },
  rawMeat: { hunger: 12, health: -4, label: 'Raw wolf-meat' },
  shroom: { hunger: 0, health: 18, label: 'Glowshroom' },
};

export const ITEM_ORDER = ['wood', 'stone', 'fiber', 'berry', 'shroom', 'rawMeat', 'cookedMeat', 'spear'];
export const ITEM_LABELS = {
  wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berry: 'Emberberry',
  shroom: 'Glowshroom', rawMeat: 'Raw meat', cookedMeat: 'Roast meat', spear: 'Spear',
};

// Crafting recipes: cost, what they do, and whether they need a ground spot.
// Keep each blurb short: the crafting panel shows cost + blurb on one line.
export const RECIPES = {
  spear: { name: 'Ember Spear', cost: { wood: 2, stone: 1 }, place: false, blurb: 'Long reach, heavy bite.' },
  torch: { name: 'Pitch Torch', cost: { wood: 2, fiber: 1 }, place: true, blurb: 'A flame wolves will not cross.' },
  campfire: { name: 'Campfire', cost: { wood: 5, stone: 3 }, place: true, blurb: 'Warmth, light, roast meat.' },
  wall: { name: 'Log Wall', cost: { wood: 4 }, place: true, blurb: 'A wolf must chew through it.' },
  spikes: { name: 'Spike Trap', cost: { wood: 3, stone: 2 }, place: true, blurb: 'Wolves that cross it bleed.' },
  shelter: { name: 'Lean-to Shelter', cost: { wood: 8, fiber: 4 }, place: true, blurb: 'Rest inside to mend.' },
};
export const RECIPE_ORDER = ['spear', 'torch', 'campfire', 'wall', 'spikes', 'shelter'];

// Light level of the world through the day: 1 at noon, 0.22 at midnight.
export function daylightAt(time) {
  if (time < 0.02) return 0.55 + (time / 0.02) * 0.45; // dawn breaking
  if (time < 0.5) return 1;
  if (time < 0.58) return 1 - ((time - 0.5) / 0.08) * 0.78; // dusk
  if (time < 0.96) return 0.22;
  return 0.22 + ((time - 0.96) / 0.04) * 0.33; // first light
}
export function isNight(time) { return time >= 0.58 && time < 0.96; }
export function phaseName(time) {
  if (time < 0.02 || time >= 0.96) return 'Dawn';
  if (time < 0.5) return 'Day';
  if (time < 0.58) return 'Dusk';
  return 'Night';
}

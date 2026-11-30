// Emberfall Vale — tuning and shared constants.
// One clear job: every number the game balances on lives here, so a tweak
// never means hunting through the world, entity or render code.
export const TILE = 32;
export const WORLD_TILES = 64;
export const WORLD_PX = TILE * WORLD_TILES;

export const DAY_LENGTH_S = 240; // one full day/night cycle, in seconds
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 14;
export const SWING_RANGE = 56;
export const SWING_ARC = 1.9; // radians either side of the facing angle
export const SWING_COOLDOWN_S = 0.38;

export const WOLF_SPEED = 132;
export const WOLF_HP = 40;
export const WOLF_DAMAGE = 9;
export const WOLF_ATTACK_RANGE = 30;
export const WOLF_ATTACK_COOLDOWN_S = 1.1;

export const AXE_DAMAGE = 26;
export const HAND_DAMAGE = 10;

export const HUNGER_DRAIN_PER_S = 0.55;
export const HUNGER_DRAIN_NIGHT = 0.85;
export const STARVE_DAMAGE_PER_S = 2.5;
export const REGEN_PER_S = 3.0; // health regained while well fed
export const REGEN_HUNGER_FLOOR = 55;

export const TREE_HITS = 3;
export const ROCK_HITS = 4;
export const BUSH_BERRIES = 3;

export const START_HEALTH = 100;
export const START_HUNGER = 100;

// Crafting recipes: id -> { name, cost, needsFire? }
export const RECIPES = {
  axe: { name: 'Ember Axe', cost: { wood: 2, stone: 1 }, blurb: 'Chop twice as fast, hit twice as hard' },
  torch: { name: 'Pine Torch', cost: { wood: 1, fiber: 1 }, blurb: 'A small light you carry into the dark' },
  campfire: { name: 'Campfire', cost: { wood: 5, stone: 3 }, blurb: 'Light, warmth and a place to cook' },
  wall: { name: 'Palisade', cost: { wood: 3 }, blurb: 'A wooden wall that slows the wolves' },
  meal: { name: 'Roast Berries', cost: { berry: 2 }, needsFire: true, blurb: 'Cooked at a campfire: fills you right up' },
};

export const ITEM_INFO = {
  wood: { name: 'Wood', color: '#b07a3f' },
  stone: { name: 'Stone', color: '#9aa3ad' },
  berry: { name: 'Berries', color: '#d94f6a' },
  fiber: { name: 'Fiber', color: '#c9d66b' },
  axe: { name: 'Ember Axe', color: '#e8b34b' },
  torch: { name: 'Pine Torch', color: '#ff9d3c' },
  campfire: { name: 'Campfire', color: '#ff7a2f' },
  wall: { name: 'Palisade', color: '#8a6a45' },
  meal: { name: 'Roast Berries', color: '#ff8fb0' },
};

// Inventory slot order shown along the bottom of the screen.
export const INVENTORY_SLOTS = ['wood', 'stone', 'berry', 'fiber', 'axe', 'torch', 'campfire', 'wall', 'meal'];

export const EAT_BERRY_HUNGER = 14;
export const EAT_MEAL_HUNGER = 42;
export const EAT_MEAL_HEALTH = 8;

export const CAMPFIRE_LIGHT_RADIUS = 190;
export const TORCH_LIGHT_RADIUS = 120;
export const PLAYER_LIGHT_RADIUS = 110;

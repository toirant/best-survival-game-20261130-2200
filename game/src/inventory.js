// Emberfall Vale — pockets and crafting.
// One clear job: what the player carries, what a recipe costs, and what
// building a campfire, wall or torch puts into the world.
import { RECIPES, INVENTORY_SLOTS } from './config.js';

export function createInventory() {
  const counts = {};
  for (const slot of INVENTORY_SLOTS) counts[slot] = 0;
  return {
    counts,
    add(item, n) {
      counts[item] = Math.max(0, (counts[item] ?? 0) + n);
    },
    count(item) {
      return counts[item] ?? 0;
    },
    has(cost) {
      return Object.entries(cost).every(([item, n]) => (counts[item] ?? 0) >= n);
    },
    spend(cost) {
      if (!this.has(cost)) return false;
      for (const [item, n] of Object.entries(cost)) counts[item] -= n;
      return true;
    },
    total() {
      return Object.values(counts).reduce((a, b) => a + b, 0);
    },
  };
}

export function canCraft(inventory, recipeId, nearFire) {
  const recipe = RECIPES[recipeId];
  if (!recipe) return { ok: false, why: 'No such recipe' };
  if (recipe.needsFire && !nearFire) return { ok: false, why: 'Needs a campfire nearby' };
  if (!inventory.has(recipe.cost)) return { ok: false, why: 'Not enough gathered' };
  return { ok: true, why: '' };
}

// Craft into the pocket (axe, torch, meal) or place into the world (campfire, wall).
export function craft(inventory, recipeId, nearFire, world, player) {
  const check = canCraft(inventory, recipeId, nearFire);
  if (!check.ok) return check;
  const recipe = RECIPES[recipeId];
  if (recipeId === 'campfire' || recipeId === 'wall') {
    // Placed in front of the player, a short step away.
    const x = player.x + Math.cos(player.facing) * 44;
    const y = player.y + Math.sin(player.facing) * 44;
    if (world.isWaterAt(x, y)) return { ok: false, why: 'Too wet to build there' };
    inventory.spend(recipe.cost);
    world.structures.push({ kind: recipeId, x, y, hp: recipeId === 'wall' ? 60 : 999, flicker: 0, lit: true });
    player.built += 1;
    return { ok: true, why: `${recipe.name} built` };
  }
  inventory.spend(recipe.cost);
  inventory.add(recipeId, 1);
  if (recipeId === 'axe') player.hasAxe = true;
  if (recipeId === 'torch') player.hasTorch = true;
  return { ok: true, why: `${recipe.name} crafted` };
}

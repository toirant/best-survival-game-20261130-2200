// Emberfall Vale — the living things.
// One clear job: the player and the night wolves — how they move, fight,
// hunger and heal — plus the little particles that make a hit read.
import {
  PLAYER_SPEED, PLAYER_RADIUS, SWING_RANGE, SWING_ARC, SWING_COOLDOWN_S,
  WOLF_SPEED, WOLF_HP, WOLF_DAMAGE, WOLF_ATTACK_RANGE, WOLF_ATTACK_COOLDOWN_S,
  AXE_DAMAGE, HAND_DAMAGE, HUNGER_DRAIN_PER_S, HUNGER_DRAIN_NIGHT,
  STARVE_DAMAGE_PER_S, REGEN_PER_S, REGEN_HUNGER_FLOOR, START_HEALTH, START_HUNGER,
  WORLD_PX, EAT_BERRY_HUNGER, EAT_MEAL_HUNGER, EAT_MEAL_HEALTH,
} from './config.js';
import { clamp, distance, angleTo } from './random.js';
import { isNight } from './world.js';

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, facing: -Math.PI / 2, moving: false,
    health: START_HEALTH, hunger: START_HUNGER,
    swingTimer: 0, swingCooldown: 0, hurtTimer: 0, eatTimer: 0,
    hasAxe: false, hasTorch: false, torchLit: false,
    wolvesBeaten: 0, gathered: 0, built: 0,
  };
}

export function createWolf(x, y, day) {
  return {
    x, y, hp: WOLF_HP + (day - 1) * 8, maxHp: WOLF_HP + (day - 1) * 8,
    speed: WOLF_SPEED + Math.min(24, (day - 1) * 5),
    attackCooldown: 0, hurtTimer: 0, howlTimer: 0, state: 'hunt',
  };
}

export function createParticles() {
  return [];
}

export function spawnParticles(particles, x, y, color, count, speed = 90) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.5 + Math.random() * 0.4, maxLife: 0.9, color, size: 2 + Math.random() * 3 });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// Move the player with the keys held, blocked by solid ground.
export function movePlayer(player, input, world, dt) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  player.moving = dx !== 0 || dy !== 0;
  if (player.moving) {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
    player.facing = Math.atan2(dy, dx);
    const nx = player.x + dx * PLAYER_SPEED * dt;
    const ny = player.y + dy * PLAYER_SPEED * dt;
    if (!world.solidAt(nx, player.y)) player.x = nx;
    if (!world.solidAt(player.x, ny)) player.y = ny;
    player.x = clamp(player.x, 26, WORLD_PX - 26);
    player.y = clamp(player.y, 26, WORLD_PX - 26);
  }
  player.swingCooldown = Math.max(0, player.swingCooldown - dt);
  player.swingTimer = Math.max(0, player.swingTimer - dt);
  player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  player.eatTimer = Math.max(0, player.eatTimer - dt);
}

// Hunger drains faster at night and in the rain; starve, then heal when fed.
export function updateNeeds(player, world, dt) {
  const night = isNight(world);
  let drain = HUNGER_DRAIN_PER_S * (night ? HUNGER_DRAIN_NIGHT / HUNGER_DRAIN_PER_S : 1);
  if (world.raining) drain *= 1.15;
  const nearFire = world.structures.some((s) => s.kind === 'campfire' && distance(s.x, s.y, player.x, player.y) < 150);
  if (nearFire && night) drain *= 0.7; // warmth by the fire saves your strength
  player.hunger = clamp(player.hunger - drain * dt, 0, 100);
  if (player.hunger <= 0) {
    player.health = clamp(player.health - STARVE_DAMAGE_PER_S * dt, 0, 100);
  } else if (player.hunger > REGEN_HUNGER_FLOOR && player.health < 100) {
    player.health = clamp(player.health + REGEN_PER_S * dt, 0, 100);
  }
}

// The axe swing: whatever is inside the arc and range takes a hit.
export function swingAt(player, world, wolves, inventory, particles, sfx) {
  if (player.swingCooldown > 0) return;
  player.swingCooldown = SWING_COOLDOWN_S;
  player.swingTimer = 0.22;
  const damage = player.hasAxe ? AXE_DAMAGE : HAND_DAMAGE;
  const reach = SWING_RANGE + (player.hasAxe ? 8 : 0);
  const cx = player.x + Math.cos(player.facing) * reach * 0.6;
  const cy = player.y + Math.sin(player.facing) * reach * 0.6;
  let hitSomething = false;

  for (const wolf of wolves) {
    const d = distance(player.x, player.y, wolf.x, wolf.y);
    if (d < reach + 16) {
      const a = Math.abs(((angleTo(player.x, player.y, wolf.x, wolf.y) - player.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (a < SWING_ARC) {
        wolf.hp -= damage;
        wolf.hurtTimer = 0.25;
        const kb = 160;
        wolf.x += Math.cos(player.facing) * kb * 0.12;
        wolf.y += Math.sin(player.facing) * kb * 0.12;
        spawnParticles(particles, wolf.x, wolf.y, '#ff5a4e', 8);
        sfx('hit');
        hitSomething = true;
      }
    }
  }
  if (hitSomething) return;

  for (const node of world.nodes) {
    if (node.hp <= 0) continue;
    const d = distance(player.x, player.y, node.x, node.y);
    if (d > reach + 22) continue;
    const a = Math.abs(((angleTo(player.x, player.y, node.x, node.y) - player.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (a > SWING_ARC) continue;
    node.hp -= 1;
    hitSomething = true;
    if (node.kind === 'tree' || node.kind === 'pine') {
      inventory.add('wood', 1);
      spawnParticles(particles, node.x, node.y - 20, '#c98f4e', 7);
      sfx('chop');
    } else if (node.kind === 'rock') {
      inventory.add('stone', 1);
      spawnParticles(particles, node.x, node.y - 10, '#b9c2cc', 7);
      sfx('stone');
    } else if (node.kind === 'bush') {
      inventory.add('berry', 1);
      spawnParticles(particles, node.x, node.y - 8, '#d94f6a', 7);
      sfx('pickup');
    } else if (node.kind === 'fiber') {
      inventory.add('fiber', 1);
      spawnParticles(particles, node.x, node.y - 8, '#c9d66b', 6);
      sfx('pickup');
    } else if (node.kind === 'flower') {
      inventory.add('fiber', 1);
      spawnParticles(particles, node.x, node.y - 8, '#e8a7d8', 6);
      sfx('pickup');
    }
    if (node.hp <= 0) {
      if (node.kind === 'tree' || node.kind === 'pine') inventory.add('wood', 2);
      if (node.kind === 'rock') inventory.add('stone', 2);
      spawnParticles(particles, node.x, node.y - 14, '#ffffff', 12, 130);
      sfx('fell');
    }
    player.gathered += 1;
    break;
  }
  if (!hitSomething) sfx('swing');
}

// Wolves hunt the player at night and melt away at dawn.
export function updateWolves(wolves, player, world, dt, particles, sfx) {
  for (let i = wolves.length - 1; i >= 0; i--) {
    const w = wolves[i];
    w.attackCooldown = Math.max(0, w.attackCooldown - dt);
    w.hurtTimer = Math.max(0, w.hurtTimer - dt);
    w.howlTimer -= dt;
    if (w.hp <= 0) {
      spawnParticles(particles, w.x, w.y, '#7a6cff', 16, 140);
      wolves.splice(i, 1);
      player.wolvesBeaten += 1;
      sfx('wolfDown');
      continue;
    }
    if (!isNight(world)) {
      // Dawn breaks the hunt: the pack flees to the treeline.
      const away = angleTo(player.x, player.y, w.x, w.y);
      w.x += Math.cos(away) * w.speed * 1.4 * dt;
      w.y += Math.sin(away) * w.speed * 1.4 * dt;
      if (distance(w.x, w.y, player.x, player.y) > 620) wolves.splice(i, 1);
      continue;
    }
    const d = distance(w.x, w.y, player.x, player.y);
    const a = angleTo(w.x, w.y, player.x, player.y);
    if (d > WOLF_ATTACK_RANGE) {
      w.x += Math.cos(a) * w.speed * dt;
      w.y += Math.sin(a) * w.speed * dt;
    } else if (w.attackCooldown <= 0) {
      w.attackCooldown = WOLF_ATTACK_COOLDOWN_S;
      player.health = clamp(player.health - WOLF_DAMAGE, 0, 100);
      player.hurtTimer = 0.4;
      spawnParticles(particles, player.x, player.y, '#ff5a4e', 10);
      sfx('bite');
    }
    if (w.howlTimer <= 0 && d < 420 && Math.random() < dt * 0.25) {
      w.howlTimer = 6 + Math.random() * 8;
      sfx('howl');
    }
  }
}

// Decide how many wolves the night should hold, and trickle them in.
export function spawnWolvesForNight(wolves, player, world, dt, spawnAcc) {
  if (!isNight(world)) return spawnAcc;
  const want = Math.min(2 + world.day, 6);
  spawnAcc.value += dt;
  if (wolves.length < want && spawnAcc.value > 4) {
    spawnAcc.value = 0;
    const a = Math.random() * Math.PI * 2;
    const r = 420 + Math.random() * 120;
    const x = clamp(player.x + Math.cos(a) * r, 40, WORLD_PX - 40);
    const y = clamp(player.y + Math.sin(a) * r, 40, WORLD_PX - 40);
    wolves.push(createWolf(x, y, world.day));
  }
  return spawnAcc;
}

export function eatItem(player, inventory, item) {
  if (item === 'berry' && inventory.count('berry') > 0 && player.hunger < 100) {
    inventory.add('berry', -1);
    player.hunger = clamp(player.hunger + EAT_BERRY_HUNGER, 0, 100);
    player.eatTimer = 0.5;
    return 'ate';
  }
  if (item === 'meal' && inventory.count('meal') > 0 && player.hunger < 100) {
    inventory.add('meal', -1);
    player.hunger = clamp(player.hunger + EAT_MEAL_HUNGER, 0, 100);
    player.health = clamp(player.health + EAT_MEAL_HEALTH, 0, 100);
    player.eatTimer = 0.5;
    return 'ate';
  }
  return null;
}

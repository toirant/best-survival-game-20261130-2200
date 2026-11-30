// Emberfall Vale — the game loop and its rules.
// One clear job: own the state machine (title → playing → paused → over),
// run one tick (move, hunger, wolves, fire), and answer every key and
// click. The world, creatures, pockets and picture live in their own files.
import { VIEW_W, VIEW_H, WORLD_PX, RECIPES, DAY_LENGTH_S } from './config.js';
import { clamp, distance } from './random.js';
import { createWorld, updateWorld, isNight, daylight } from './world.js';
import { createPlayer, createParticles, updateParticles, movePlayer, updateNeeds, swingAt, updateWolves, spawnWolvesForNight, eatItem } from './entities.js';
import { createInventory, craft, canCraft } from './inventory.js';
import { createSound } from './audio.js';
import { createInput, consumePress, consumeClick } from './input.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const scene = params.get('scene'); // staging helper for screenshots: day | night | gather | craft
if (scene) {
  // A staged shot is the game alone, edge to edge.
  const note = document.getElementById('note');
  if (note) note.style.display = 'none';
}

const world = createWorld(20261130);
const player = createPlayer(world.spawn.x, world.spawn.y);
const inventory = createInventory();
const wolves = [];
const particles = createParticles();
const input = createInput(canvas);
const sound = createSound();

const state = {
  world, player, inventory, wolves, particles,
  camera: { x: 0, y: 0 },
  phase: 'title', // title | playing | paused | over
  time: 0,
  toast: null,
  objective: 'Gather wood and stone before dark',
  selectedSlot: 0,
  craftOpen: false,
  buildMode: false,
  buildChoice: 'campfire',
  nearFire: false,
  spawnAcc: { value: 0 },
  wasNight: false,
  muted: false,
};

function say(text, seconds = 3) {
  state.toast = { text, until: state.time + seconds };
}

function nearCampfire() {
  return world.structures.some((s) => s.kind === 'campfire' && distance(s.x, s.y, player.x, player.y) < 150);
}

// Staging for screenshots: put the real game into a real, playable state
// (a campfire already built, a pocket already half full, wolves already
// circling) so the picture shows the game at its most complete. The game
// itself is unchanged — it is still its own code rendering its own state.
function stageScene(name) {
  if (name === 'day') {
    world.time = 0.22;
    inventory.add('wood', 6);
    inventory.add('stone', 4);
    inventory.add('berry', 3);
    inventory.add('fiber', 2);
    world.structures.push({ kind: 'campfire', x: player.x + 70, y: player.y + 40, hp: 999, flicker: 0, lit: true });
    world.nodes.push({ kind: 'tree', x: player.x + 52, y: player.y - 42, hp: 3, maxHp: 3, variant: 0, sway: 1.5, berries: 0 });
    player.built = 1;
    wolves.push({ x: player.x + 260, y: player.y - 120, hp: 40, maxHp: 40, speed: 132, attackCooldown: 0, hurtTimer: 0, howlTimer: 3, state: 'hunt' });
    state.objective = 'Chop the pine — night comes at dusk';
  } else if (name === 'night') {
    world.time = 0.72;
    inventory.add('wood', 9);
    inventory.add('stone', 5);
    inventory.add('berry', 4);
    inventory.add('fiber', 3);
    inventory.add('axe', 1);
    player.hasAxe = true;
    inventory.add('torch', 1);
    player.hasTorch = true;
    world.structures.push({ kind: 'campfire', x: player.x + 60, y: player.y + 30, hp: 999, flicker: 0, lit: true });
    world.structures.push({ kind: 'wall', x: player.x - 90, y: player.y + 60, hp: 60, flicker: 0, lit: true });
    player.built = 2;
    wolves.push({ x: player.x + 210, y: player.y - 90, hp: 40, maxHp: 40, speed: 132, attackCooldown: 0, hurtTimer: 0, howlTimer: 2, state: 'hunt' });
    wolves.push({ x: player.x - 240, y: player.y + 40, hp: 40, maxHp: 40, speed: 132, attackCooldown: 0, hurtTimer: 0, howlTimer: 5, state: 'hunt' });
    wolves.push({ x: player.x + 120, y: player.y + 200, hp: 40, maxHp: 40, speed: 132, attackCooldown: 0, hurtTimer: 0, howlTimer: 8, state: 'hunt' });
    state.objective = 'Hold the fire — the wolves are circling';
  } else if (name === 'gather') {
    world.time = 0.16;
    inventory.add('wood', 3);
    inventory.add('berry', 2);
    player.x = world.spawn.x - 40;
    player.y = world.spawn.y - 30;
    world.nodes.push({ kind: 'bush', x: player.x + 90, y: player.y + 20, hp: 1, maxHp: 1, variant: 1, sway: 1, berries: 3 });
    world.nodes.push({ kind: 'bush', x: player.x + 130, y: player.y - 60, hp: 1, maxHp: 1, variant: 2, sway: 3, berries: 3 });
    world.nodes.push({ kind: 'tree', x: player.x + 60, y: player.y - 90, hp: 3, maxHp: 3, variant: 0, sway: 2, berries: 0 });
    state.objective = 'Pick the berries — eat with 3, cook by a fire';
  } else if (name === 'craft') {
    world.time = 0.47;
    inventory.add('wood', 8);
    inventory.add('stone', 6);
    inventory.add('berry', 5);
    inventory.add('fiber', 4);
    world.structures.push({ kind: 'campfire', x: player.x + 70, y: player.y + 50, hp: 999, flicker: 0, lit: true });
    player.built = 1;
    state.craftOpen = true;
    state.objective = 'Craft an axe — then a torch for the night';
  }
  state.phase = 'playing';
}

function startGame() {
  if (state.phase === 'title') {
    state.phase = 'playing';
    sound.play('dawn');
    say('Day 1 — gather before dark', 4);
  }
}

function restart() {
  const fresh = createWorld(20261130 + world.day * 7);
  Object.assign(world, fresh);
  Object.assign(player, createPlayer(world.spawn.x, world.spawn.y));
  for (const k of Object.keys(inventory.counts)) inventory.counts[k] = 0;
  wolves.length = 0;
  particles.length = 0;
  state.phase = 'playing';
  state.craftOpen = false;
  state.buildMode = false;
  state.objective = 'Gather wood and stone before dark';
  say('A new vale, a new dawn', 3);
}

function tryCraft(id) {
  const check = canCraft(inventory, id, state.nearFire);
  if (!check.ok) {
    say(check.why, 2);
    return;
  }
  const result = craft(inventory, id, state.nearFire, world, player);
  if (result.ok) {
    sound.play(id === 'campfire' || id === 'wall' ? 'build' : 'craft');
    say(result.why, 3);
    if (id === 'campfire') state.objective = 'Warmth by the fire — cook berries with F';
    if (id === 'axe') state.objective = 'Axe ready — chop trees twice as fast';
  } else {
    say(result.why, 2);
  }
}

function update(dt) {
  state.time += dt;
  if (state.phase !== 'playing') return;
  state.nearFire = nearCampfire();
  updateWorld(world, dt);
  const night = isNight(world);
  if (night && !state.wasNight) {
    sound.play('dusk');
    say('Night falls — the wolves are out', 4);
    state.objective = 'Stay by the fire — fight or hide till dawn';
  }
  if (!night && state.wasNight) {
    sound.play('dawn');
    say(`Dawn of day ${world.day} — you lived through the night`, 4);
    state.objective = 'Gather, craft, and ready the next night';
  }
  state.wasNight = night;
  movePlayer(player, input, world, dt);
  updateNeeds(player, world, dt);
  updateWolves(wolves, player, world, dt, particles, (n) => sound.play(n));
  spawnWolvesForNight(wolves, player, world, dt, state.spawnAcc);
  updateParticles(particles, dt);
  // The camera follows the player and never leaves the island.
  state.camera.x = clamp(player.x - VIEW_W / 2, 0, WORLD_PX - VIEW_W);
  state.camera.y = clamp(player.y - VIEW_H / 2, 0, WORLD_PX - VIEW_H);
  // The fire's warmth matters most when you are cold and hungry.
  if (player.hunger < 25 && !state.nearFire && Math.floor(state.time) % 20 === 0) {
    state.objective = 'You are hungry — eat berries (3) or cook a meal (F by a fire)';
  }
  if (player.health <= 0) {
    state.phase = 'over';
    sound.play('gameOver');
  }
}

function handleKeys() {
  if (consumePress(input, 'Enter') && state.phase === 'title') startGame();
  if (consumePress(input, 'KeyR') && state.phase === 'over') restart();
  if (consumePress(input, 'KeyP')) {
    if (state.phase === 'playing') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'playing';
  }
  if (consumePress(input, 'KeyM')) {
    state.muted = sound.toggleMute();
    say(state.muted ? 'Sound off' : 'Sound on', 1.5);
  }
  if (state.phase !== 'playing') return;
  if (consumePress(input, 'KeyC')) {
    state.craftOpen = !state.craftOpen;
    state.buildMode = false;
    sound.play('click');
  }
  if (consumePress(input, 'KeyB')) {
    state.buildMode = !state.buildMode;
    state.craftOpen = false;
    if (state.buildMode) {
      state.buildChoice = inventory.count('campfire') > 0 || inventory.has({ wood: 5, stone: 3 }) ? 'campfire' : 'wall';
      sound.play('click');
    }
  }
  if (consumePress(input, 'KeyE')) {
    // Gather what's close: berries off a bush, fiber off the grass.
    let best = null;
    let bestD = 70;
    for (const n of world.nodes) {
      if (n.hp <= 0) continue;
      if (n.kind !== 'bush' && n.kind !== 'fiber' && n.kind !== 'flower') continue;
      const d = distance(player.x, player.y, n.x, n.y);
      if (d < bestD) { best = n; bestD = d; }
    }
    if (best) {
      if (best.kind === 'bush') {
        inventory.add('berry', 1);
        best.berries = Math.max(0, best.berries - 1);
        if (best.berries === 0) best.hp = 0;
        say('Picked a berry', 1.5);
      } else {
        inventory.add('fiber', 1);
        best.hp = 0;
        say('Gathered fiber', 1.5);
      }
      player.gathered += 1;
      sound.play('pickup');
    }
  }
  if (consumePress(input, 'KeyF') && state.nearFire) {
    if (inventory.count('berry') >= 2) {
      inventory.add('berry', -2);
      inventory.add('meal', 1);
      sound.play('craft');
      say('Roast berries — cooked at the campfire', 3);
    } else {
      say('Cooking needs 2 berries', 2);
    }
  }
  const numberKeys = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'];
  numberKeys.forEach((code, i) => {
    if (consumePress(input, code)) {
      if (state.craftOpen) {
        const ids = Object.keys(RECIPES);
        if (ids[i]) tryCraft(ids[i]);
      } else {
        state.selectedSlot = i;
      }
    }
  });
  if (consumePress(input, 'Space')) {
    swingAt(player, world, wolves, inventory, particles, (n) => sound.play(n));
  }
  // Eating from the pocket: 3 is berries, 9 is a cooked meal (slot order).
  if (consumePress(input, 'Digit3') && !state.craftOpen) {
    if (eatItem(player, inventory, 'berry') === 'ate') { sound.play('eat'); say('Ate berries (+14 hunger)', 2); }
  }
}

function handleClick() {
  if (!consumeClick(input)) return;
  if (state.phase === 'title') { startGame(); return; }
  if (state.phase === 'over') return;
  if (state.phase !== 'playing') return;
  const mx = input.mouseX;
  const my = input.mouseY;
  if (state.craftOpen) {
    // Clicking a recipe row crafts it.
    const x = VIEW_W / 2 - 230;
    const y = VIEW_H / 2 - 125;
    const ids = Object.keys(RECIPES);
    ids.forEach((id, i) => {
      const ry = y + 66 + i * 34;
      if (mx >= x + 14 && mx <= x + 446 && my >= ry && my <= ry + 28) tryCraft(id);
    });
    return;
  }
  if (state.buildMode) {
    const wx = mx + state.camera.x;
    const wy = my + state.camera.y;
    const recipe = RECIPES[state.buildChoice];
    if (!inventory.has(recipe.cost)) { say('Not enough gathered to build that', 2); return; }
    if (world.isWaterAt(wx, wy) || world.solidAt(wx, wy)) { say('Cannot build there', 2); return; }
    inventory.spend(recipe.cost);
    world.structures.push({ kind: state.buildChoice, x: wx, y: wy, hp: state.buildChoice === 'wall' ? 60 : 999, flicker: 0, lit: true });
    player.built += 1;
    sound.play('build');
    say(`${recipe.name} built`, 2.5);
    state.buildMode = false;
    return;
  }
  // Otherwise the click is a swing toward the mouse.
  player.facing = Math.atan2(my - (player.y - state.camera.y), mx - (player.x - state.camera.x));
  swingAt(player, world, wolves, inventory, particles, (n) => sound.play(n));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  handleClick();
  update(dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}

if (scene) stageScene(scene);
requestAnimationFrame(frame);

// Emberfall Vale — the island itself.
// One clear job: generate the terrain and everything standing on it (trees,
// rocks, berry bushes, fiber tufts), and answer collision and daylight
// questions for the rest of the game.
import { TILE, WORLD_TILES, WORLD_PX, DAY_LENGTH_S } from './config.js';
import { mulberry32, makeNoise, pick, clamp } from './random.js';

export const TERRAIN = { GRASS: 0, MEADOW: 1, SAND: 2, WATER: 3, FOREST: 4 };

export function createWorld(seed = 20261130) {
  const rand = mulberry32(seed);
  const noise = makeNoise(seed ^ 0x9e3779b9);
  const moist = makeNoise(seed ^ 0x51ab);
  const tiles = new Uint8Array(WORLD_TILES * WORLD_TILES);
  const tileAt = (tx, ty) => tiles[clamp(ty, 0, WORLD_TILES - 1) * WORLD_TILES + clamp(tx, 0, WORLD_TILES - 1)];

  // A lake in the north-west, a pond in the south-east, sandy shores.
  const lakes = [
    { cx: 13, cy: 12, r: 8.5 },
    { cx: 52, cy: 50, r: 6.5 },
    { cx: 48, cy: 10, r: 4.0 },
  ];
  for (let ty = 0; ty < WORLD_TILES; ty++) {
    for (let tx = 0; tx < WORLD_TILES; tx++) {
      let t = TERRAIN.GRASS;
      const n = noise(tx * 0.09, ty * 0.09);
      const m = moist(tx * 0.07 + 40, ty * 0.07 + 40);
      for (const lake of lakes) {
        const d = Math.hypot(tx - lake.cx, ty - lake.cy) / lake.r;
        if (d < 1) t = TERRAIN.WATER;
        else if (d < 1.35 && t !== TERRAIN.WATER) t = TERRAIN.SAND;
      }
      if (t === TERRAIN.GRASS) {
        if (n > 0.62 && m > 0.45) t = TERRAIN.FOREST;
        else if (m < 0.32) t = TERRAIN.MEADOW;
      }
      tiles[ty * WORLD_TILES + tx] = t;
    }
  }

  // Scatter the things you gather from. Keep the spawn clearing empty.
  const nodes = [];
  const spawn = { x: WORLD_PX / 2, y: WORLD_PX / 2 };
  const farFromSpawn = (x, y) => Math.hypot(x - spawn.x, y - spawn.y) > 130;
  const place = (kind, count, terrainOk) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < count * 40) {
      const x = 60 + rand() * (WORLD_PX - 120);
      const y = 60 + rand() * (WORLD_PX - 120);
      const tx = Math.floor(x / TILE);
      const ty = Math.floor(y / TILE);
      if (!farFromSpawn(x, y) || !terrainOk(tileAt(tx, ty))) continue;
      if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 46)) continue;
      nodes.push({ kind, x, y, hp: kind === 'tree' ? 3 : kind === 'rock' ? 4 : 1, maxHp: kind === 'tree' ? 3 : kind === 'rock' ? 4 : 1, variant: Math.floor(rand() * 3), sway: rand() * Math.PI * 2, berries: kind === 'bush' ? 3 : 0 });
      placed++;
    }
  };
  place('tree', 150, (t) => t === TERRAIN.FOREST || t === TERRAIN.GRASS);
  place('pine', 70, (t) => t === TERRAIN.FOREST);
  place('rock', 46, (t) => t !== TERRAIN.WATER);
  place('bush', 42, (t) => t === TERRAIN.MEADOW || t === TERRAIN.GRASS);
  place('fiber', 60, (t) => t === TERRAIN.MEADOW || t === TERRAIN.GRASS);
  place('flower', 50, (t) => t === TERRAIN.MEADOW);

  const world = {
    seed,
    tiles,
    nodes,
    spawn,
    time: 0.06, // fraction of the day: 0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight
    day: 1,
    elapsed: 0,
    raining: false,
    rainTimer: 26 + rand() * 30,
    structures: [], // { kind: 'campfire'|'wall'|'torch', x, y, hp, lit }
    tileAt,
    isWaterAt(x, y) {
      return tileAt(Math.floor(x / TILE), Math.floor(y / TILE)) === TERRAIN.WATER;
    },
    // Solid things the player and wolves bump into.
    solidAt(x, y) {
      if (x < 24 || y < 24 || x > WORLD_PX - 24 || y > WORLD_PX - 24) return true;
      if (this.isWaterAt(x, y)) return true;
      for (const s of this.structures) {
        if (s.kind === 'wall' && Math.hypot(s.x - x, s.y - y) < 26) return true;
        if (s.kind === 'campfire' && Math.hypot(s.x - x, s.y - y) < 20) return true;
      }
      for (const n of this.nodes) {
        if ((n.kind === 'tree' || n.kind === 'pine' || n.kind === 'rock') && Math.hypot(n.x - x, n.y - y) < 20) return true;
      }
      return false;
    },
  };
  return world;
}

// Daylight: 1 at noon, 0 in the dead of night. Smooth through dawn/dusk.
export function daylight(world) {
  const t = world.time;
  const sun = Math.sin(t * Math.PI * 2); // 0 at sunrise, 1 at noon, 0 at sunset, -1 at midnight
  return clamp(sun * 1.35 + 0.12, 0, 1);
}

export function isNight(world) {
  return daylight(world) < 0.35;
}

export function clockLabel(world) {
  const hours = Math.floor(world.time * 24);
  const mins = Math.floor((world.time * 24 - hours) * 60);
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const phase = world.time < 0.2 ? 'Dawn' : world.time < 0.42 ? 'Day' : world.time < 0.55 ? 'Dusk' : world.time < 0.8 ? 'Night' : 'Deep night';
  return { text: `Day ${world.day} · ${hh}:${mm}`, phase };
}

// Advance the clock, weather and structure fires.
export function updateWorld(world, dt) {
  world.elapsed += dt;
  world.time += dt / DAY_LENGTH_S;
  if (world.time >= 1) {
    world.time -= 1;
    world.day += 1;
  }
  world.rainTimer -= dt;
  if (world.rainTimer <= 0) {
    world.raining = !world.raining;
    world.rainTimer = world.raining ? 14 + Math.random() * 18 : 30 + Math.random() * 60;
  }
  for (const s of world.structures) {
    if (s.kind === 'campfire') s.flicker = (s.flicker ?? 0) + dt;
  }
}

// Emberfall Vale — everything you see.
// One clear job: draw the island, its creatures and fires, the day/night
// light, the weather, and the HUD (health, hunger, clock, inventory) in the
// same hand-drawn art as the world.
import { TILE, WORLD_TILES, VIEW_W, VIEW_H, RECIPES, ITEM_INFO, INVENTORY_SLOTS, CAMPFIRE_LIGHT_RADIUS, TORCH_LIGHT_RADIUS, PLAYER_LIGHT_RADIUS } from './config.js';
import { clamp, lerp } from './random.js';
import { TERRAIN, daylight, clockLabel, isNight } from './world.js';

const TERRAIN_COLORS = {
  [TERRAIN.GRASS]: '#5d8a46',
  [TERRAIN.MEADOW]: '#7fae4e',
  [TERRAIN.SAND]: '#d9c27a',
  [TERRAIN.WATER]: '#3d7ea6',
  [TERRAIN.FOREST]: '#4a7a38',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#20261f';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(6, w * clamp(frac, 0, 1)), h, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${icon} ${label} ${Math.round(frac * 100)}`, x + 8, y + h / 2 + 0.5);
}

export function drawWorld(ctx, world, camera, time) {
  const x0 = Math.max(0, Math.floor(camera.x / TILE));
  const y0 = Math.max(0, Math.floor(camera.y / TILE));
  const x1 = Math.min(WORLD_TILES - 1, Math.ceil((camera.x + VIEW_W) / TILE));
  const y1 = Math.min(WORLD_TILES - 1, Math.ceil((camera.y + VIEW_H) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const t = world.tiles[ty * WORLD_TILES + tx];
      const px = tx * TILE - camera.x;
      const py = ty * TILE - camera.y;
      ctx.fillStyle = TERRAIN_COLORS[t];
      ctx.fillRect(px, py, TILE, TILE);
      // A whisper of variation so the ground is not a flat sheet.
      const v = ((tx * 73 + ty * 131) % 7) - 3;
      ctx.fillStyle = v > 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
      if (t === TERRAIN.WATER) {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 2;
        const wob = Math.sin(time * 1.4 + tx * 1.7 + ty) * 3;
        ctx.beginPath();
        ctx.moveTo(px + 6, py + 12 + wob);
        ctx.lineTo(px + TILE - 6, py + 12 + wob);
        ctx.moveTo(px + 8, py + 22 - wob);
        ctx.lineTo(px + TILE - 8, py + 22 - wob);
        ctx.stroke();
      }
      if (t === TERRAIN.MEADOW) {
        ctx.fillStyle = '#e8a7d8';
        ctx.beginPath();
        ctx.arc(px + 9 + ((tx * 17) % 14), py + 10 + ((ty * 23) % 12), 2.5, 0, Math.PI * 2);
        ctx.arc(px + 22, py + 20, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawTree(ctx, n, camera, time) {
  const x = n.x - camera.x;
  const y = n.y - camera.y;
  const sway = Math.sin(time * 1.1 + n.sway) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 8, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x, y + 8);
  ctx.lineTo(x, y - 8);
  ctx.stroke();
  const green = n.kind === 'pine' ? '#2f6b2a' : ['#3f7d33', '#4c8a3a', '#356b2c'][n.variant];
  ctx.fillStyle = green;
  if (n.kind === 'pine') {
    ctx.beginPath();
    ctx.moveTo(x - 18 + sway, y - 6);
    ctx.lineTo(x + sway, y - 42);
    ctx.lineTo(x + 18 + sway, y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 13 + sway, y - 22);
    ctx.lineTo(x + sway, y - 50);
    ctx.lineTo(x + 13 + sway, y - 22);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x - 10 + sway, y - 16, 13, 0, Math.PI * 2);
    ctx.arc(x + 10 + sway, y - 16, 13, 0, Math.PI * 2);
    ctx.arc(x + sway, y - 28, 15, 0, Math.PI * 2);
    ctx.fill();
  }
  if (n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 12, y - 52, 24, 4);
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(x - 12, y - 52, 24 * (n.hp / n.maxHp), 4);
  }
}

function drawNode(ctx, n, camera, time) {
  const x = n.x - camera.x;
  const y = n.y - camera.y;
  if (n.kind === 'tree' || n.kind === 'pine') { drawTree(ctx, n, camera, time); return; }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 6, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (n.kind === 'rock') {
    ctx.fillStyle = '#8b939e';
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 6);
    ctx.lineTo(x - 8, y - 12);
    ctx.lineTo(x + 6, y - 16);
    ctx.lineTo(x + 15, y + 2);
    ctx.lineTo(x + 10, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aab3bd';
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 12);
    ctx.lineTo(x + 6, y - 16);
    ctx.lineTo(x + 2, y - 4);
    ctx.closePath();
    ctx.fill();
  } else if (n.kind === 'bush') {
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath();
    ctx.arc(x - 8, y - 2, 10, 0, Math.PI * 2);
    ctx.arc(x + 8, y - 2, 10, 0, Math.PI * 2);
    ctx.arc(x, y - 10, 11, 0, Math.PI * 2);
    ctx.fill();
    if (n.berries > 0) {
      ctx.fillStyle = '#d94f6a';
      for (let i = 0; i < n.berries; i++) {
        ctx.beginPath();
        ctx.arc(x - 8 + i * 8, y - 6 + (i % 2) * 5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (n.kind === 'fiber') {
    ctx.strokeStyle = '#c9d66b';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 4, y + 6);
      ctx.quadraticCurveTo(x + i * 5, y - 8, x + i * 7, y - 12 - Math.abs(i));
      ctx.stroke();
    }
  } else if (n.kind === 'flower') {
    ctx.strokeStyle = '#4c8a3a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x, y - 8);
    ctx.stroke();
    ctx.fillStyle = '#e8a7d8';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 5, y - 10 + Math.sin(a) * 5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.arc(x, y - 10, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStructure(ctx, s, camera, time) {
  const x = s.x - camera.x;
  const y = s.y - camera.y;
  if (s.kind === 'wall') {
    ctx.fillStyle = '#8a6a45';
    ctx.fillRect(x - 18, y - 26, 36, 26);
    ctx.fillStyle = '#6b4a2b';
    for (let i = 0; i < 3; i++) ctx.fillRect(x - 18 + i * 12, y - 26, 2, 26);
    ctx.fillStyle = '#a07d52';
    ctx.fillRect(x - 18, y - 28, 36, 4);
    if (s.hp < 60) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 14, y - 34, 28, 4);
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(x - 14, y - 34, 28 * (s.hp / 60), 4);
    }
    return;
  }
  if (s.kind === 'torch') {
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x, y - 10);
    ctx.stroke();
    const f = 1 + Math.sin(time * 9 + s.flicker * 3) * 0.15;
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath();
    ctx.ellipse(x, y - 16, 5 * f, 8 * f, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.ellipse(x, y - 14, 2.5 * f, 4.5 * f, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Campfire: stones, logs, a living flame.
  ctx.fillStyle = '#7d838c';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 14, y + Math.sin(a) * 9, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 9, y + 4);
  ctx.lineTo(x + 9, y - 2);
  ctx.moveTo(x + 9, y + 4);
  ctx.lineTo(x - 9, y - 2);
  ctx.stroke();
  const fl = 1 + Math.sin(time * 11 + s.flicker * 5) * 0.18 + Math.sin(time * 23) * 0.07;
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.ellipse(x, y - 8, 9 * fl, 14 * fl, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.ellipse(x, y - 6, 5 * fl, 8 * fl, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.ellipse(x, y - 4, 2.5 * fl, 4 * fl, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, player, camera, time) {
  const x = player.x - camera.x;
  const y = player.y - camera.y;
  const bob = player.moving ? Math.sin(time * 10) * 2 : 0;
  const flash = player.hurtTimer > 0 && Math.floor(time * 16) % 2 === 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak and hood, ember-trimmed.
  ctx.fillStyle = flash ? '#ff8a7a' : '#3d5a80';
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 10 + bob * 0.3);
  ctx.quadraticCurveTo(x - 13, y - 8, x, y - 12 + bob);
  ctx.quadraticCurveTo(x + 13, y - 8, x + 11, y + 10 + bob * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e8b34b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 8);
  ctx.quadraticCurveTo(x, y + 12, x + 10, y + 8);
  ctx.stroke();
  // Hooded head.
  ctx.fillStyle = flash ? '#ff8a7a' : '#2e4a6b';
  ctx.beginPath();
  ctx.arc(x, y - 14 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x + Math.cos(player.facing) * 2, y - 13 + bob + Math.sin(player.facing) * 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // The tool in hand: axe when owned, else a stick.
  const hx = x + Math.cos(player.facing) * 16;
  const hy = y + Math.sin(player.facing) * 12 + bob * 0.5;
  const swing = player.swingTimer > 0 ? Math.sin((0.22 - player.swingTimer) / 0.22 * Math.PI) * -0.9 : 0;
  const a = player.facing + swing;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(a + Math.PI / 2);
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, 8);
  ctx.stroke();
  if (player.hasAxe) {
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(9, -6);
    ctx.lineTo(0, -2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (player.hasTorch) {
    const tx = x - Math.cos(player.facing) * 14;
    const ty = y - Math.sin(player.facing) * 10;
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 6);
    ctx.lineTo(tx, ty - 6);
    ctx.stroke();
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath();
    ctx.ellipse(tx, ty - 10, 3.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, w, camera, time) {
  const x = w.x - camera.x;
  const y = w.y - camera.y;
  const run = Math.sin(time * 12 + w.x) * 2;
  const dir = w.state === 'hunt' ? 1 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const flash = w.hurtTimer > 0;
  ctx.fillStyle = flash ? '#8a7a9e' : '#2c2a3d';
  ctx.beginPath();
  ctx.ellipse(x, y, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, snout — facing the player is implied by the glow of the eyes.
  ctx.beginPath();
  ctx.arc(x + 15 * dir, y - 6, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 10 * dir, y - 12);
  ctx.lineTo(x + 12 * dir, y - 19);
  ctx.lineTo(x + 16 * dir, y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c1a2e';
  ctx.beginPath();
  ctx.ellipse(x + 22 * dir, y - 4, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Glowing eyes: the threat reads even in the dark.
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.arc(x + 14 * dir, y - 8, 1.8, 0, Math.PI * 2);
  ctx.arc(x + 18 * dir, y - 8, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = flash ? '#8a7a9e' : '#2c2a3d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 17, y - 2);
  ctx.quadraticCurveTo(x - 26, y - 6 + run, x - 24, y + 2);
  ctx.stroke();
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 16, y - 26, 32, 4);
    ctx.fillStyle = '#ff5a4e';
    ctx.fillRect(x - 16, y - 26, 32 * (w.hp / w.maxHp), 4);
  }
}

function drawParticles(ctx, particles, camera) {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - camera.x - p.size / 2, p.y - camera.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, world, player, camera, wolves) {
  const light = daylight(world);
  const darkness = clamp(1 - light, 0, 1);
  if (darkness <= 0.02) return;
  // The dark is painted on its own layer and the light holes are punched
  // out of THAT layer: cutting on the main canvas would erase the world too.
  if (!drawLighting.layer) {
    drawLighting.layer = document.createElement('canvas');
    drawLighting.layer.width = VIEW_W;
    drawLighting.layer.height = VIEW_H;
  }
  const layer = drawLighting.layer;
  const lctx = layer.getContext('2d');
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(8,12,34,${(darkness * 0.78).toFixed(3)})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const cut = (x, y, r) => {
    const g = lctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  };
  cut(player.x - camera.x, player.y - camera.y, PLAYER_LIGHT_RADIUS + (player.hasTorch ? 60 : 0));
  for (const s of world.structures) {
    if (s.kind === 'campfire') cut(s.x - camera.x, s.y - camera.y, CAMPFIRE_LIGHT_RADIUS);
    if (s.kind === 'torch') cut(s.x - camera.x, s.y - camera.y, TORCH_LIGHT_RADIUS);
  }
  // A small hole around each wolf so the threat reads in the dark.
  for (const w of wolves) cut(w.x - camera.x, w.y - camera.y, 55);
  ctx.drawImage(layer, 0, 0);
  // Moon glow at the top of the screen in the deep night.
  if (darkness > 0.6) {
    ctx.save();
    ctx.globalAlpha = (darkness - 0.6) * 1.6;
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.arc(VIEW_W - 90, 70, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8d3b8';
    ctx.beginPath();
    ctx.arc(VIEW_W - 98, 64, 5, 0, Math.PI * 2);
    ctx.arc(VIEW_W - 82, 76, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawRain(ctx, world, time) {
  if (!world.raining) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(180,200,230,0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i++) {
    const x = (i * 137.5 + time * 340) % (VIEW_W + 40) - 20;
    const y = (i * 89.3 + time * 620) % (VIEW_H + 40) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHUD(ctx, state) {
  const { player, world, inventory, wolves, toast, objective } = state;
  ctx.textBaseline = 'alphabetic';
  // Top-left vitals.
  bar(ctx, 16, 16, 220, 20, player.health / 100, '#e14b4b', 'Health', '♥');
  bar(ctx, 16, 42, 220, 20, player.hunger / 100, '#e8a13c', 'Hunger', '🍖');
  // Top-centre clock.
  const clock = clockLabel(world);
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  const cw = 210;
  roundRect(ctx, VIEW_W / 2 - cw / 2, 12, cw, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(clock.text, VIEW_W / 2, 34);
  ctx.fillStyle = '#cfe3b0';
  ctx.font = '12px Georgia, serif';
  ctx.fillText(isNight(world) ? '🌙 ' + clock.phase + ' — the wolves are out' : '☀ ' + clock.phase, VIEW_W / 2, 62);
  // Top-right score.
  ctx.fillStyle = 'rgba(12,18,12,0.72)';
  roundRect(ctx, VIEW_W - 216, 12, 200, 52, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`🐺 Wolves beaten: ${player.wolvesBeaten}`, VIEW_W - 204, 30);
  ctx.fillText(`🌲 Gathered: ${player.gathered}  🔨 Built: ${player.built}`, VIEW_W - 204, 50);
  // Objective + toast.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(12,18,12,0.66)';
  const ow = ctx.measureText(objective).width + 28;
  roundRect(ctx, VIEW_W / 2 - ow / 2, 72, ow, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#eaf3d8';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(objective, VIEW_W / 2, 90);
  if (toast && toast.until > state.time) {
    ctx.globalAlpha = clamp((toast.until - state.time) / 0.5, 0, 1);
    ctx.fillStyle = 'rgba(20,26,16,0.85)';
    const tw = ctx.measureText(toast.text).width + 30;
    roundRect(ctx, VIEW_W / 2 - tw / 2, 106, tw, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(toast.text, VIEW_W / 2, 125);
    ctx.globalAlpha = 1;
  }
  // Bottom inventory bar.
  const slot = 62;
  const gap = 6;
  const totalW = INVENTORY_SLOTS.length * slot + (INVENTORY_SLOTS.length - 1) * gap;
  const startX = VIEW_W / 2 - totalW / 2;
  const y = VIEW_H - 96;
  ctx.textAlign = 'center';
  for (let i = 0; i < INVENTORY_SLOTS.length; i++) {
    const id = INVENTORY_SLOTS[i];
    const x = startX + i * (slot + gap);
    const selected = state.selectedSlot === i;
    ctx.fillStyle = selected ? 'rgba(232,179,75,0.9)' : 'rgba(12,18,12,0.78)';
    roundRect(ctx, x - 2, y - 2, slot + 4, slot + 4, 8);
    ctx.fill();
    ctx.fillStyle = '#1d2419';
    roundRect(ctx, x, y, slot, slot, 6);
    ctx.fill();
    // Little drawn icon per item.
    drawItemIcon(ctx, id, x + slot / 2, y + 24);
    const n = inventory.count(id);
    ctx.fillStyle = n > 0 ? '#fff' : '#7a8a72';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(n > 0 ? String(n) : '·', x + slot / 2, y + slot - 8);
    ctx.fillStyle = '#cfe3b0';
    ctx.font = '10px Georgia, serif';
    ctx.fillText(ITEM_INFO[id].name, x + slot / 2, y + slot + 12);
    ctx.fillStyle = '#8fa383';
    ctx.font = '10px Georgia, serif';
    ctx.fillText(String(i + 1), x + 8, y + 12);
  }
  // Controls hint, tucked under the score box so it never crowds the inventory.
  ctx.fillStyle = 'rgba(12,18,12,0.6)';
  roundRect(ctx, VIEW_W - 342, 70, 328, 36, 8);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px Georgia, serif';
  ctx.fillText('WASD move · Click / Space chop & fight', VIEW_W - 14, 84);
  ctx.fillText('E gather · C craft · B build · F cook · M mute · P pause', VIEW_W - 14, 100);
  ctx.textAlign = 'left';
  ctx.fillText(wolves.length > 0 ? `⚠ ${wolves.length} ${wolves.length === 1 ? 'wolf' : 'wolves'} near` : 'The vale is quiet… for now', 14, VIEW_H - 10);
}

function drawItemIcon(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (id === 'wood') {
    ctx.fillStyle = '#b07a3f';
    ctx.fillRect(-9, -3, 18, 6);
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-9, -3, 18, 2);
  } else if (id === 'stone') {
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.lineTo(-4, -6);
    ctx.lineTo(6, -6);
    ctx.lineTo(9, 4);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'berry') {
    ctx.fillStyle = '#d94f6a';
    ctx.beginPath();
    ctx.arc(-4, 0, 4.5, 0, Math.PI * 2);
    ctx.arc(5, 2, 4.5, 0, Math.PI * 2);
    ctx.arc(0, -5, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'fiber') {
    ctx.strokeStyle = '#c9d66b';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 5, 6);
      ctx.quadraticCurveTo(i * 6, -4, i * 8, -8);
      ctx.stroke();
    }
  } else if (id === 'axe') {
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, 8);
    ctx.lineTo(6, -8);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(6, -8);
    ctx.lineTo(12, -2);
    ctx.lineTo(6, 0);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'torch') {
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -4);
    ctx.stroke();
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath();
    ctx.ellipse(0, -8, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'campfire') {
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath();
    ctx.ellipse(0, -2, 6, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'wall') {
    ctx.fillStyle = '#8a6a45';
    ctx.fillRect(-9, -8, 18, 14);
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(-3, -8, 2, 14);
    ctx.fillRect(3, -8, 2, 14);
  } else if (id === 'meal') {
    ctx.fillStyle = '#ff8fb0';
    ctx.beginPath();
    ctx.arc(-3, -2, 4, 0, Math.PI * 2);
    ctx.arc(4, 1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.arc(0, -6, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCraftPanel(ctx, state) {
  const { inventory, nearFire } = state;
  const w = 460;
  const h = 250;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  ctx.fillStyle = 'rgba(10,14,10,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#e8b34b';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Craft & Build — Emberfall Vale', VIEW_W / 2, y + 30);
  ctx.fillStyle = '#cfe3b0';
  ctx.font = '13px Georgia, serif';
  ctx.fillText(nearFire ? '🔥 You are by a campfire — cooking is open' : 'Gather wood, stone, berries and fiber to craft', VIEW_W / 2, y + 52);
  const ids = Object.keys(RECIPES);
  ids.forEach((id, i) => {
    const ry = y + 66 + i * 34;
    const recipe = RECIPES[id];
    const ok = inventory.has(recipe.cost) && (!recipe.needsFire || nearFire);
    ctx.fillStyle = ok ? 'rgba(232,179,75,0.18)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, x + 14, ry, w - 28, 28, 6);
    ctx.fill();
    drawItemIcon(ctx, id, x + 34, ry + 14);
    ctx.fillStyle = ok ? '#fff' : '#9aa78f';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1} · ${recipe.name}`, x + 52, ry + 18);
    ctx.fillStyle = '#cfe3b0';
    ctx.font = '12px Georgia, serif';
    const cost = Object.entries(recipe.cost).map(([k, n]) => `${n} ${ITEM_INFO[k].name}`).join(' + ');
    ctx.fillText(cost + (recipe.needsFire ? ' · at campfire' : ''), x + 210, ry + 18);
    ctx.fillStyle = ok ? '#8fe08a' : '#7a8a72';
    ctx.textAlign = 'right';
    ctx.fillText(ok ? 'READY' : '—', x + w - 26, ry + 18);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#8fa383';
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press 1–5 to craft, or click a row · C closes', VIEW_W / 2, y + h - 12);
}

function drawBuildHint(ctx, state) {
  const { buildChoice } = state;
  const recipe = RECIPES[buildChoice];
  ctx.fillStyle = 'rgba(12,18,12,0.8)';
  const text = `Build mode: ${recipe.name} — click the ground to place it · B or right-click cancels`;
  const w = ctx.measureText(text).width + 28;
  roundRect(ctx, VIEW_W / 2 - w / 2, VIEW_H - 118, w, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW_W / 2, VIEW_H - 100);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL VALE', VIEW_W / 2, 220);
  ctx.fillStyle = '#e8b34b';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('A little survival game about fire, hunger and the dark', VIEW_W / 2, 258);
  ctx.fillStyle = '#fff';
  ctx.font = '16px Georgia, serif';
  const lines = [
    'Gather wood, stone, berries and fiber by day.',
    'Craft an axe, raise a campfire, cook what you pick.',
    'When night falls the wolves come out of the treeline.',
    'Survive as many days as you can.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 320 + i * 26));
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(state.time > 0.5 && Math.floor(state.time * 2) % 2 === 0 ? '' : 'Click anywhere or press Enter to begin', VIEW_W / 2, 470);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('WASD move · Click / Space chop & fight · E gather · C craft · B build · F cook by a fire', VIEW_W / 2, 510);
  ctx.fillText('An original game — its art, names and sounds were made for this vale alone.', VIEW_W / 2, 536);
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(10,6,6,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText('THE VALE CLAIMS YOU', VIEW_W / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = '18px Georgia, serif';
  ctx.fillText(`You survived ${state.world.day} ${state.world.day === 1 ? 'day' : 'days'} · beat ${state.player.wolvesBeaten} ${state.player.wolvesBeaten === 1 ? 'wolf' : 'wolves'} · gathered ${state.player.gathered} things · built ${state.player.built}`, VIEW_W / 2, 300);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('Press R to try the vale again', VIEW_W / 2, 360);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,20,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Press P to carry on', VIEW_W / 2, VIEW_H / 2 + 34);
}

// The one call the loop makes each frame.
export function render(ctx, state) {
  const { world, player, wolves, particles, camera, phase, time } = state;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#24351f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, world, camera, time);
  const drawables = [];
  for (const n of world.nodes) if (n.hp > 0) drawables.push({ y: n.y, draw: () => drawNode(ctx, n, camera, time) });
  for (const s of world.structures) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, camera, time) });
  for (const w of wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, camera, time) });
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, camera, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  drawParticles(ctx, particles, camera);
  drawLighting(ctx, world, player, camera, wolves);
  drawRain(ctx, world, time);
  // A soft vignette so the frame feels like a painting, not a grid.
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHUD(ctx, state);
  if (state.craftOpen) drawCraftPanel(ctx, state);
  if (state.buildMode) drawBuildHint(ctx, state);
  if (phase === 'title') drawTitle(ctx, state);
  if (phase === 'over') drawGameOver(ctx, state);
  if (phase === 'paused') drawPaused(ctx);
}

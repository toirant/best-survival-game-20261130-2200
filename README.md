# Emberfall Vale — a survival game

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/toirant/best-survival-game-20261130-2200/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200/leaderboard)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/toirant/best-survival-game-20261130-2200/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

A complete, original 2D survival game that runs offline in a desktop browser
from static files — no build step, no network requests, no libraries.

## The game

You are a hooded wanderer in **Emberfall Vale**, a little island valley where
the days are for gathering and the nights belong to the wolves.

- **Day and night**: a full day/night cycle with dawn, dusk and deep night.
  Daylight fades, the moon comes up, and the dark is only broken by your
  torch and your campfire.
- **Health and hunger**: hunger drains all day and faster at night; starve
  and your health follows. Eat berries, or cook roast berries at a campfire
  to fill up properly. A full belly slowly heals you.
- **Gathering**: chop pines and oaks for wood, crack rocks for stone, pick
  berries off bushes and pull fiber from the meadow grass.
- **Building and crafting**: craft an Ember Axe, a Pine Torch, a Campfire and
  a Palisade wall; raise the campfire and walls on the ground with the mouse.
  Firelight keeps you warm and slows the night's hunger.
- **The threat**: gloom wolves with glowing eyes hunt you every night, in
  greater numbers each day. Fight them off with your axe, or hold the fire
  until dawn sends them fleeing to the treeline.
- **Weather**: rain drifts across the vale and makes the cold bite harder.
- **Synthesised sound**: chops, pickups, wolf howls, fire crackle and
  dawn/dusk chimes — all generated with Web Audio, no audio files.

## Play it

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No network request is made.

- **WASD / arrows** — move
- **Click / Space** — swing your axe: chop trees and rocks, fight wolves
- **E** — gather berries and fiber from what's close
- **C** — craft panel (press 1–5 or click a row)
- **B** — build mode: click the ground to place a campfire or wall
- **F** — cook roast berries beside a campfire (needs 2 berries)
- **P** — pause · **M** — mute · **R** — restart after the vale claims you

## How it is built

Plain ES modules under `game/src/`, one file per job:

| File | Job |
| --- | --- |
| `config.js` | every tuning number the game balances on |
| `random.js` | seeded RNG and value noise, so the island is the same every run |
| `world.js` | terrain, lakes, trees/rocks/bushes, the clock and weather |
| `entities.js` | the player, the wolves, hunger, combat and particles |
| `inventory.js` | pockets, recipes and building |
| `audio.js` | all sound, synthesised with Web Audio |
| `input.js` | keyboard and mouse state |
| `render.js` | the island, the creatures, the firelight and the HUD |
| `main.js` | the loop, the state machine and every key and click |

`main.ts` at the root hands the game in: it copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored make.fun library.

## Entry

- Bounty: [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) ($100, free entry)
- Deadline: Tue Dec 1 22:00 UTC / 23:00 WAT
- License: MIT

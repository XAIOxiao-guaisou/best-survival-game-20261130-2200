[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/XAIOxiao-guaisou/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/XAIOxiao-guaisou/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Emberfall Vale

A complete, original survival game for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200). It runs in a desktop browser from static files, with no network request.

You are Ash, the ember-keeper of a small vale where embers drift down from the sky. Gather wood, stone, fiber and emberberries by day. Raise a campfire before dusk, cook wolf-meat over it, and keep the gloomwolves out of its light. Watch your health, hunger and warmth — and survive five nights.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **WASD / arrows** — move
- **Click** — chop, mine, pick, fight
- **E** — gather nearby / cook meat beside a campfire
- **C** — crafting (spear, torch, campfire, log wall, spike trap, shelter)
- **1–8** — eat from the pack
- **P** — pause · **M** — mute · **R** — restart after the end

## What's inside

- `game/` — the playable game, plain static files (open `game/index.html`)
- `game/src/sim.js` — the whole simulation: day/night, hunger, warmth, gathering, building, wolves
- `game/src/render.js` — canvas drawing, night lighting, HUD
- `game/src/world.js` — seeded terrain and resource nodes
- `game/src/enemies.js` — gloomwolf spawning and hunting
- `game/src/crafting.js` — recipes and placement
- `game/src/audio.js` — synthesized sounds, no audio files
- `game/src/shots.js` — the four staged screenshot scenes, played from the real rules
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code

## License

MIT — see [LICENSE](LICENSE).

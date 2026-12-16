# when-mountain-calls-ascii-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/encoderrrr/when-mountain-calls-ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/encoderrrr/when-mountain-calls-ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

Entry for the [make.fun "When the Mountain Calls: The ASCII Roguelike" bounty](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

## The game

**When the Mountain Calls** is an original desktop-browser roguelike
drawn entirely in ASCII. One adventurer, `@`, crosses a seeded
mountain pass of **nine connected regions** — Trailhead Pines,
Meltwater Steps, Wind Shoulder, Pine Hollow, The Narrows, Black Ice
Shelf, Goat Ledges, Bell Hollow and the Summit Shrine — one keyboard
turn at a time. The whole pass is on screen at once, each region
framed and numbered, so the map and the quest read at a glance.

Each seed sets exactly one quest — recover the Sun Bell, break the
Hollow Curse, or drive out the Pale Beast — and a **true clue**,
built from the real layout, names where the quest waits and where the
gear that answers it lies. Four gear pieces are cached in the pass
(Iron Pitons for black ice `%`, Rope & Hook for chasms `:`, Storm
Cloak for wind ridges `"`, Salt Bell against wolves, beast and
curse), but **your pack holds only two**: the gear you carry gates
the danger you can pass and chooses your road. The Summit Shrine has
two doors, ice and chasm; whichever gear you left behind, the other
door is your way in.

Ordinary encounters are tactical: a wolf in line with you
**telegraphs its lunge** along lit red tiles, and you may step aside,
brace (`.` — only 1 damage), throw a ration (`F`) so it stops to eat,
or strike first from scree `^` high ground for +1. Pines block a
lunge, meltwater `~` costs stamina but wolves will not enter it, and
eating (`E`) heals while the mountain still moves. When the quest is
done, **the pass changes for the way back**: meltwater rises and
washes the bridge away, a rockfall closes a side pass, the wind
turns across Bell Hollow, and fresh wolves come down toward the
trailhead. **Death ends the run**, and the run reports its outcome —
seed, quest, turns, regions visited, gear carried and cause.

Keys: arrows/WASD/HJKL move and bump-attack, `.` brace/wait, `E`
eat, `F` throw ration, `G` take/swap gear, `X` look, `?` help, `N`
new seed, `R` restart seed, `M` mute. Sound is synthesized WebAudio;
there are no network requests and no external assets — all ASCII art
and code are original to this entry, credited in the game panel.

## Layout

- `game/` — the static game (open `game/index.html` in desktop Chrome)
  - `game/src/config.js` — regions, quests, gear, creatures
  - `game/src/world.js` — seeded nine-region pass, shrine, return change
  - `game/src/creatures.js` — wolf lunges and animal turns
  - `game/src/render.js` — ASCII map, quest/clue/gear panel, end report
  - `game/src/main.js` — the turn engine and keyboard input
  - `game/src/audio.js`, `game/src/random.js`, `game/src/shots.js`
- `screenshots/` — four real renders (`?shot=` frozen states)
- `main.ts` — hand-in program; copies `game/` + `screenshots/` to the
  output folder and writes `dossier.json` via `vendor/makefun-game.ts`
- `shot.mjs` — headless-Chromium screenshot driver and playtest

## License

MIT — see `LICENSE` (SPDX-License-Identifier: MIT).

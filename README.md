# Neon Strikers

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/jiankunwang570-eng/soccer-game-makefun/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/jiankunwang570-eng/soccer-game-makefun/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Neon Strikers** is a fast 5-a-side arcade soccer game for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). It runs offline in a desktop browser from its own static files — no network, no build step.

## The match

Crimson Comets vs Azure Arrows, two minutes on the clock. You drive the
red player nearest the ball (a yellow ring marks them); the rest of your
team and the whole blue side are AI: teammates make support runs, the
opposition presses your carrier, and both keepers track the ball and dive
at shots. Win the ball back by crowding the carrier, pass into space,
and shoot when you are close.

- **Move:** WASD or arrow keys
- **Pass:** Space (to the best teammate upfield)
- **Shoot:** K, X, or click where you want the shot to go
- **Sprint:** Shift (drains stamina, shown in the scoreboard)
- **Pause:** P · **Mute:** M

Goals bring a crowd surge, a banner and a cheer; the full-time screen
shows the score, the shot count and the result. Your best goal
difference is remembered in the browser.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` through any static file server. Everything
the page loads lives under `game/`; sounds are synthesised with WebAudio,
so there are no audio files to fetch.

## How it is built

Plain JavaScript ES modules on a 2D canvas, split by job:

- `game/src/world.js` — players, ball physics, team AI, match state
- `game/src/render.js` — pitch, stands and crowd, players, scoreboard
- `game/src/input.js` — keyboard, pointer and the scripted pilot
- `game/src/audio.js` — synthesised kick, whistle and crowd sounds
- `game/src/shots.js` — the deterministic screenshot scenes
- `game/src/config.js`, `game/src/random.js` — tuning and seeded RNG

Screenshots in `screenshots/` are real renders of this code, staged
with `?shot=start|play|goal|end&seed=1`.

## Entry

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and
writes `dossier.json` with the kit's vendored library. Licensed MIT.

# makefun-soccer-game-20261208

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/milesafield/makefun-soccer-game-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/milesafield/makefun-soccer-game-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Street Kickoff: a fast 5 v 5 street soccer game. You play the red EMBER side against the blue AZURE AI in two-minute matches — pass, sprint and shoot, mind your stamina, and beat the keeper before the clock runs out. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: the game is plain static files under `game/`.

## How to play

- **WASD / arrow keys** — move (the game auto-switches to the red player nearest the ball)
- **SHIFT** — sprint (drains stamina; rest to recover)
- **SPACE** — pass to the best-placed teammate
- **K or mouse click** — shoot at the goal (click to aim your shot)
- **P** — pause, **M** — mute, **R** — play again after full time

## What's inside

- `game/index.html` — the page; `game/src/` holds the game, one file per job: `config.js` (tuning), `world.js` (match setup), `physics.js` (movement, ball, tackles), `ai.js` (teammates, opponents, keeper), `render.js` (all the paint), `audio.js` (synthesized sounds), `input.js` (keys and mouse), `shots.js` (screenshot scenes), `main.js` (the loop).
- `main.ts` — the hand-in program: it copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game running in a browser: title, live play, goal celebration, full time.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Dikac17/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Dikac17/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Sunset League Soccer

A complete, original six-a-side soccer game that runs offline in a desktop
browser from static files. Azure Coast (blue) take on Ember Ridge (red) in a
90-minute match: pass, press, shoot, manage stamina, and hear the crowd rise
when the ball crosses the line.

## The game

- **A real match:** kick-off, two halves, goals with a celebration, full
  time with the result and a rematch — the scoreboard and clock are always
  on screen.
- **Play it:** move the active player with **WASD / arrow keys**, **SPACE**
  to shoot, **click** to pass (or shoot toward the cursor near the goal),
  **Q** to switch player, **SHIFT** to sprint (stamina drains and recovers),
  **P** to pause, **R** to restart, **M** to mute.
- **Team AI:** team-mates hold shape, offer passing lanes and press the ball;
  opponents chase, tackle and shoot; both keepers hold their line, rush
  loose balls and parry fast shots.
- **Ball physics:** friction, bounces off the touchlines, dribbling at a
  carrier's feet, and shots that rise toward the far corner.
- **Original sound:** whistle, boot, bounce and crowd cheer, all synthesised
  live with WebAudio — no audio files, no licensed music.
- **Deterministic:** a seeded RNG drives every decision, so
  `?shot=start|play|goal|end&seed=1` always renders the same frame. The four
  screenshots in `screenshots/` are real renders of this code.

Everything is original: the clubs, the players, the art (canvas 2D, no
images) and the sounds. No real club, player, artwork or music is used.

## Run it

Serve `game/` with any static server and open it in a desktop browser:

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

or with Python:

```sh
cd game && python3 -m http.server 8080
```

No build step, no network requests, no dependencies.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the vendored
`vendor/makefun-game.ts` library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Run it twice: the output bytes must match.

## Layout

- `game/index.html` — the page; `game/src/` holds one file per job:
  `config.js` (numbers), `random.js` (seeded RNG), `audio.js` (WebAudio
  sounds), `teams.js` (squads and formations), `physics.js` (ball and
  players), `ai.js` (positioning, pressing, passing, shooting, keeping),
  `world.js` (match state, clock, goals, kick-offs), `render.js` (canvas
  drawing), `shots.js` (deterministic screenshot scenes), `input.js`
  (keyboard and mouse), `main.js` (bootstrap and game loop).
- `screenshots/` — 1-start, 2-play, 3-goal and 4-end, taken from this code.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `main.ts` — the entry program.

## License

MIT — see `LICENSE`.

---

Built for the [make.fun](https://make.fun) bounty
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600).
Want to build your own entries? Sign up with my referral link:
https://make.fun/r/1xzg4p72

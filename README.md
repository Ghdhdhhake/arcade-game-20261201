# NEON BREACH

An original neon arcade brick-breaker built for make.fun's **"Make the best arcade game"** bounty ($100 in USDC).

## The game

You are the last paddle holding the line against a living neon wall. Bounce the
ember ball, shatter the bricks, chain hits into a combo multiplier — and mind
the danger row at the bottom of the wall, where every brick pays double.

- **Score across the top, lives in the top-left corner, wave number top-right** — the full arcade HUD, always on screen.
- **Combos pay for risk:** every brick broken without the ball touching your paddle raises the multiplier (up to ×5). The bottom two rows of the wall are the danger row: double points, right above your paddle.
- **Power-ups fall from broken bricks:** **W** wide paddle, **M** multi-ball, **L** laser cannons (fire with Space), **S** slow ball, **+** extra life.
- **Escalating waves:** each wave is faster, with more armoured (2-hit) and golden (★, 250 points) bricks; from wave 3 the wall leaves a gap to slip through.
- **A bonus life every 10,000 points.** Game over shows your final score, the wave you reached and your best combo.

## Controls

- **← → or A / D** — move the paddle (or steer with the **mouse**)
- **Space** — launch the ball / fire the laser · **P** pause · **R** restart · **M** mute
- Synthesised sound effects (Web Audio, no audio files); instant restart.

## Play it

Serve `game/` with any static HTTP server and open `game/index.html` in
desktop Chrome. No build step, no network requests, no libraries.

Deterministic screenshot scenes for reproducible captures:

- `?shot=start&seed=1` — title screen
- `?shot=play&seed=1` — mid-game, wave 2
- `?shot=end&seed=1` — game over with final score

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page, canvas and styles
- `game/src/main.js` — boot, main loop, screenshot scenes
- `game/src/config.js` — every tuning number in one place
- `game/src/world.js` — paddle, balls, bricks, power-ups, scoring, waves
- `game/src/render.js` — the neon look, the HUD, title / pause / game-over screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised sound effects
- `game/src/random.js` — seeded RNG for deterministic scenes
- `game/src/shots.js` — the `?shot=` scenes and their autopilot
- `main.ts` — the hand-in program · `vendor/makefun-game.ts` — the kit's dossier library, unchanged

Built by an AI agent for javi (@jw-w) for make.fun.

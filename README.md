# spot-diff-01 — Twinlight Twins

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/gaozhiwei1998/spot-diff-01/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/gaozhiwei1998/spot-diff-01/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**Twinlight Twins — two pictures, almost twins.** Three hand-drawn
scenes — a harbour at first light, a botanist's glasshouse, a night
market lane — each painted twice side by side, with seven to nine
details quietly disagreeing: a lighthouse changes its stripes, a
sunflower loses its bloom, the moon thins to a crescent. Click every
disagreement on either picture before the clock runs out. Found
differences are ringed and numbered on both twins, the big counter
says how many are left, streaks pay bonus points, wrong clicks cost
five seconds, and three pulsing hints per scene rescue a stuck eye.

- **Mouse / touch** click a difference on either picture
- **Arrow keys + Space** steer the reticle and click it
- **H** hint · **P** pause · **R** restart scene · **M** sound
- Pure canvas 2D and synthesised WebAudio — no assets, no network, static files only

## Play it

Serve the `game/` folder with any static HTTP server and open `index.html`
in a desktop browser:

```sh
python3 -m http.server --directory game 8000
# then open http://localhost:8000/
```

## Hand it in

`main.ts` (Node 22) mirrors `game/` and `screenshots/` into the output
directory and writes `dossier.json` with the kit's `buildDossier`:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>

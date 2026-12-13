# HEXBOUND — Keeper of the Honey Maze

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/banken07/hexbound-honey-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/banken07/hexbound-honey-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A hexagonal honeycomb maze. You are the keeper bee: chart the comb on your
parchment as you walk, find the honey keys that open the wax gates, mind your
nectar, dodge the wasps that sting you back to your last lit flower, and reach
the Hive Gate, whose golden glow marks the way out from anywhere in the comb.
Every run is timed, counted in moves, and scored against par.

Built for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

## Play

Open `game/index.html` in a desktop browser, or serve it:

```
node serve.ts        # http://localhost:8080
```

- **Q W E / A S D** — walk the six hex directions (NW NE E / W SW SE)
- **Click a cell** — the keeper pathfinds there
- **H** — scent-trail hint toward the next key or the Hive Gate (costs 8 nectar)
- **R** — restart the comb · **Space** — pause · **M** — mute · **N** — next comb

## The combs

| Comb | Hex grid | Wax gates | Wasps | Twist |
|---|---|---|---|---|
| I · First Honey | 13×8 | 1 | 0 | learn the chart, keys and nectar |
| II · Wax Hollow | 15×9 | 1 | 1 | first wasp patrol |
| III · The Amber Court | 17×10 | 2 | 2 | two keys, chained gates |
| IV · Wasp Reach | 19×11 | 2 | 3 | wasps hunt when close |
| V · The Deep Hive | 21×12 | 3 | 4 | three gates, no mercy |

Pollen flowers hide in the dead ends (+100), nectar flasks refill your wings
(+40), checkpoint flowers become respawn points (+50), honey keys score +150
and opened wax gates +200 — the run panel breaks the HUD score down live so
the total always adds up. Every comb is proven solvable by a state-space
search over keys and gates before it ships.

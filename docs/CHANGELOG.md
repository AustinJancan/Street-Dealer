# Changelog

## Canopy Run geometry fix

**Problem.** Canopy Run's route crossed itself: the minimap showed a figure-eight
and the road doubled back through the racing line, which players saw as a divider
across the track at the start.

**Fix.** The circuit shape lives in `app/src/route.js` as a corner polygon
(`ROUTES[8]`), not in the theme parameters in `client-entry.js`. That polygon was
short and wiggly: measured lap length **826 units** against **1179-1193** for every
other circuit, so it also ran a third short on the pace budget. The polygon is
scaled 1.43x about the origin, which restores the lap to parity with the rest of
the grid without reintroducing a crossing (sampled intersection test: 0 crossings).

**Files.** `app/src/route.js` (ROUTES[8]). The earlier `rx`/`rz`/`wob`/`freq` edit
in `client-entry.js` was a no-op — those fields are not read by the route builder.

**Verification.** 62 tests pass (7 files). Build `a35a302be7` shipped the shape
change; the length correction follows in the next build. Sampled lap length for
route 8 measured with the project's own `routePoint()` at 1200 samples.

## Build f4d3d3f541 · commit 2ec6ee6 — Downtown Drop (level 16)

- **Kerb cross-slope clamp.** The road bank was clamped in radians at 1.35 (77°),
  so in the tight Chinatown switchback the red-and-white kerb ribbons tipped up
  and read as vertical walls standing in the track. Clamp is now 0.18 rad (~10°),
  and the gain dropped from 5.2 to 2.2.
- **DESCENT elevation ticker removed.** The old corner card was hidden and then
  re-shown by the same function each frame, and was re-created whenever it could
  not be found. The mount is now disabled outright; the top progress bar is the
  only descent readout, in the garage and on track.
- **Starting grid.** Rivals were seeded `[12, 23, 34, 44, 56]` against the
  player's `0`, putting the whole field up the road at the lights on every
  circuit. The grid now starts `player 50`, rivals `40/30/20/10/0`.

## Build f2e915fc22 — matte tarmac on the descent

- Harbour lighting made every ribbon glossy (`roughness .38`, `metalness .22`),
  which turned this circuit's dark slate road into a pale teal mirror under the
  sky. Added a per-track `gloss` override; the descent now runs `roughness .93`,
  `metalness .02` while keeping its bay.

## 20261210c — Dynamite round 3
- Dynamite is now thrown forward with F (rolls to a stop, explodes on the first kart it touches or when the 1.5 s fuse ends). Brake held while firing drops it behind instead (touch pull-back brake; there is no keyboard brake).
- Rivals pick up, throw and drop dynamite. A rival's charge spins the player out (60 ticks, speed x0.4, sideways kick). Shield absorbs it, Overdrive ignores it, the thrower is never hurt.
- Dynamite item entry added to strings.json (the pickup banner used to say LEAF CANISTER READY), throw/boom sounds, tumbling arc while in flight.
- QA: `?item=dynamite` (any item name) hands you that item at the start and swaps every crate for it. Lap and daily submits are skipped while it is on. `window.__qa.snap()` and `__qa.charge(n)` for automated checks.
- Tests: weapons.test.ts +7, scripts/sim-dynamite.mjs (headless rules sim), scripts/browser-dynamite.mjs (real browser).

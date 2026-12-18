# Live seat tuning in the garage

How we place a driver on a vehicle that has no cockpit for them to sit in, without
guessing numbers in the dark.

## Why this exists

Drivers are single-mesh captures: no bones, no re-posable legs. Karts have a seat
well, so a fraction of the kart's bounding box puts a driver roughly right. Open
bodies — the hover bike, the buggy, the thrusters — have no well. Fractions of a
box land the rider inside the bodywork, or half-size, or facing sideways, and each
vehicle's mesh has a different origin, scale and facing, so a correction for one
is wrong for the next.

Tuning blind costs a build and a deploy per guess, and the person doing the
guessing cannot see the model. The fit panel closes that loop: it puts the values
under the cursor of the person who can see the result, and records exactly what
they chose.

## Enable the panel

Add `fit=1` to the URL. Nothing else changes, and the flag ships nothing to normal
players:

```
https://weedcommerce-kart.higgsfield.app/?unlock=1&fit=1
```

The **SEAT FIT** panel appears bottom-left. It follows the current selection: the
vehicle name sits top-right, so you always know which row you are editing.

## One row per vehicle

Every kart owns its own row, keyed by its index, and nothing is shared. The panel
header shows which row is live (`ROW 12 · HOVER BIKE`), and the small map under it
lists all thirteen: the current row is bracketed, and an asterisk marks a row that
has been tuned. A change made on one row cannot leak into another — switching
vehicles reloads that vehicle's row.

Constants that are *not* part of a row, and are therefore shared on purpose:

- `DRIVER_SEAT_BY_KART` — the coarse seat per body, written before the panel
  existed. Treat it as a starting pose, then correct with the row.
- `DRIVER_NUDGE` — the per-driver lift/back used for Sky and Freddy across the
  wheeled karts. It is keyed by driver, not kart, so it follows the person.

If a shared constant is fighting a per-kart row, move the correction into the row
and reset the constant for that kart.

## Tune

1. Pick a driver, then a kart.
2. Drag the four sliders. The rider moves live on the turntable.
   - **SCALE** – overall size. Start here: a rider reads right at roughly the
     vehicle's own height (a little over for a bike, a little under for a coupe).
   - **BACK** – fore/aft in vehicle space. Negative walks him toward the nose.
   - **UP** – height. Use this to clear the bodywork or settle him onto it.
   - **TURN** – facing, in radians. `1.57` is a quarter turn, `-1.57` the other way.
3. Switch driver and kart and the sliders reload that vehicle's saved row, so you
   can tune a whole grid in one sitting.
4. Press **RESET THIS ROW** at any time to put one vehicle back to neutral
   (scale 1, no offset) without touching the others.
5. Press **COPY VALUES**. The panel prints a JSON object of every row you have
   touched and copies it to the clipboard.

Values are saved per kart in `localStorage` under `sd-seat-fit`, so a reload during
tuning does not lose them.

## Bake the values

1. Take the JSON from **COPY VALUES**, e.g.:

```json
{"12":{"scale":1.35,"back":-0.12,"up":0.22,"turn":0}}
```

2. Paste it into `SEAT_FIT_DEFAULT` in `app/src/client-entry.js`:

```js
const SEAT_FIT_DEFAULT = {"12":{"scale":1.35,"back":-0.12,"up":0.22,"turn":0}};
```

3. Build, test, commit, deploy:

```
cd app && bun install --silent && bun run build && bun run test
```

Once baked, the values apply with no URL flag. Local values still layer on top
while the panel is open, so a baked row can be refined later without touching the
file first — press COPY and paste again.

## How it reaches the race

`SEAT_FIT_DEFAULT` is merged into `SEAT_FIT` at load. Two consumers read the same
table:

- **Race rig** — `addDriver(..., applyFit = true)` applies scale, up, back and turn
  once, at build time.
- **Garage turntable** — `addDriver(..., false)` skips it, and `applyBikeFit()` applies
  the same row live each frame, which is what lets the sliders move the model
  immediately.

Same numbers, both views, so the garage preview cannot drift from the track.

## Verify without eyes

Console probes are exposed for checking a fit numerically:

```js
__game.bikeFit()      // kart and driver boxes in the preview, plus rotY
__dv.driver           // the driver node in the turntable rig
```

A good fit reads roughly: rider height ≈ 1.0–1.25 × vehicle height, feet within
the vehicle's vertical span, head at or just above its top line. Numbers far
outside that mean the row is wrong, not that the model is.

## Pitfalls we already hit

- **String vs number kart index.** The garage reads the pick out of
  `localStorage`, so it arrives as `'12'`. Table lookups accept that; every
  `modelIndex === 12` comparison silently failed, which is why several rounds of
  bike corrections never reached the preview. `addDriver` now normalises the index
  at the door.
- **Double application.** If the fit is applied in `addDriver` *and* live in the
  turntable, it lands twice and the rider halves. The preview therefore opts out
  of the build-time application.
- **Centred source meshes.** Thruster bodies arrive centred on their own origin, so
  half the model sits under the floor. Ground the body before measuring the box
  you seat against, or every fraction is off by half a vehicle.

# Bug: stale per-device seat rows overrode the baked table

**Component:** garage / grid seating (`SEAT_FIT`, `SEAT_FIT_DEFAULT`, `SEAT_FIT_KEY`)
**Symptom:** a character sat correctly for one person and wrongly for another on the
same build; a kart could look right in one session and wrong in the next.
**Status:** fixed — seat store version bumped to `sd-seat-fit-v3`
**Related:** `tests/grid-seat.test.ts`, `docs/driver-fit-audit.md`

## How seating is stored

Two layers, deliberately:

1. **`SEAT_FIT_DEFAULT`** — the baked table shipped in the build. One row per
   `driver:kart` pair (`"14:14"`, `"13:13"`, …) holding `scale`, `back`, `side`,
   `up`, `turn`. This is the source of truth and is what gets reviewed.
2. **`localStorage[SEAT_FIT_KEY]`** — rows written by the `?fit=1` tuning panel on
   that device, merged **over** the baked table at boot:

   ```js
   SEAT_FIT = Object.assign({}, SEAT_FIT_DEFAULT, JSON.parse(localStorage.getItem(SEAT_FIT_KEY) || '{}'));
   ```

The second layer exists so a person can tune without a rebuild. That is the whole
bug surface: **the device layer wins, silently, forever.**

## Root cause

The key was versioned once (`sd-seat-fit-v2`), but the **seating model changed
afterwards** — drivers were rescaled, hulls were normalised, the `side` axis was
added, and the grid was made to copy the garage rig. Rows written under v2 were
recorded against a rig that no longer existed.

Because the merge is `Object.assign(baked, stored)`, a stored row replaces the
baked row **wholesale**. A stored `"14:14": {scale: 1, back: 0, side: 0, up: 0,
turn: 0}` — the panel's neutral default, written the first time a row was touched —
is indistinguishable from a deliberate choice, and it silently pins the driver to
the fallback seat on that device while the build ships something completely
different.

Consequences seen in practice:

- The garage preview on a phone disagreed with the same build measured anywhere else.
- Dr. Bong and Cloudy — the two characters with no grip anchor, which therefore
  fall to `DRIVER_SEAT_ONLY` before the row is applied — showed at
  `scale 1, local 0 / 0.13 / 1.27` on a device that had ever had its row touched.
- Fixes shipped and appeared not to take effect, because the device kept
  re-applying the old numbers over them.

## Resolution

**Bump the store version.** The key is now `sd-seat-fit-v3`, so any row written by
an older rig is ignored and the baked table runs:

```js
/* v3: the baked table is the source of truth. v2 rows were written by tuning
   sessions against older rigs and silently overrode the build on that device —
   which is why a kart could look right on one phone and wrong on another. */
const SEAT_FIT_KEY = 'sd-seat-fit-v3';
```

The panel writes to the same constant, so new tuning persists under the new key
and nothing else had to change.

## Two related faults fixed in the same pass

Both made the device problem harder to see:

1. **A duplicate driver.** The kart build added the seated driver, then hid it and
   added a second copy lifted from a fresh garage rig. Two drivers, one invisible:
   any measurement could read the hidden one while the screen showed the other.
   Removed — each kart carries exactly one driver.
2. **The row applied too early.** It was written before the fallback branch placed
   the driver, so for a driver with no grip anchor the row was applied and then
   overwritten. It is now applied once, at the **end** of `addDriver`, after every
   placement branch.

## Rules for future seating work

- **Changing the seating model invalidates stored rows.** Bump `SEAT_FIT_KEY` in
  the same commit: v3 → v4. The version is the contract, not the schema.
- **Never trust a "neutral" stored row.** `scale 1, back 0, side 0, up 0, turn 0`
  may be a deliberate choice or the panel's default — the data cannot tell you.
- **A seating discrepancy must be reproduced twice**: once on a clean profile and
  once on a device that has been tuned. If they differ, the bug is the store, not
  the numbers.
- **Verify from both sides.** `?fit=1` prints the current row and its `GRID`
  counterpart on screen; `window.__raceSeat()` measures the racing driver against
  the kart. A row that is correct in the panel but not on the kart means an
  override or a late reposition, not a bad number.
- **`tests/grid-seat.test.ts`** proves the grid copies the garage's driver
  position, rotation and scale exactly for fifteen synthetic pairs. It does not
  cover `localStorage`; that failure mode is caught only by the version bump and
  by comparing two profiles.

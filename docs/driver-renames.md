# Renaming a driver: the display-name-keyed lookup bug class

**Status:** nudge lookup fixed and unit tested; remaining name-keyed surfaces listed below
**Related:** `tests/driver-nudge.test.ts`, `src/driver-nudge.js`, `docs/kart-facing.md`,
`docs/seat-storage-stale-rows.md`

## The bug class

A driver slot is identified three different ways in this codebase:

| Identity | Example | Stable across a rename? |
| --- | --- | --- |
| **Index** — position in `racers[]` | `9` | yes |
| **Body file** — the model the slot loads | `mole` | yes |
| **Display name** — `racers[i].name` | `Foreign` | **no** |

Anything keyed by the third kind breaks the moment two slots trade names. It does not
throw: the lookup simply misses, a `undefined` falls through a `||` chain, and the body
ends up in its default state. That is what happened here — the character at slot 10
dropped **0.32 units** in his kart, while his `SEAT_FIT` row (`9:9`) was never touched,
because the vertical nudge was stored under the *name* `Freddy`.

The tell: **the preview is right, the kart is right, and only the vertical placement
moves.** A seat row problem moves the character in the panel; a lookup miss moves him
only where the missing table is read.

## The fix (done)

`src/driver-nudge.js` resolves a nudge by name **and then by body**:

```js
export function nudgeFor(name, bodyFile, buggy = false) {
  const suffix = buggy ? 'Buggy' : '';
  const byName = NUDGE_BY_NAME[name + suffix] || NUDGE_BY_NAME[name];
  if (byName) return byName;
  if (buggy) return null;                 // the buggy has its own, longer cockpit
  return NUDGE_BY_BODY[bodyFile] || null; // survives a rename
}
```

`NUDGE_BY_BODY` mirrors the name-keyed entries (`mole` → Freddy's lift, `tusk` → Sky's),
and a test asserts the two tables stay in step so a renamed slot and an original one
cannot sit differently.

**Rule:** a nudge, a lift or a pose belongs to the **body**. A label may change freely;
a body may not move because of it.

## Checklist after ANY driver rename

1. **`DRIVER_MODEL_FOR_NAME`** — the name→model map. Decide which body the renamed slot
   should load, and update the entry for the *new* name (and the old one if it still exists).
2. **Reverse lookup in `loadDriverModels`** — `racers.findIndex(r => DRIVER_MODEL_FOR_NAME[r.name] === name)`
   assigns a model to a slot by name. Duplicate or missing names silently resolve to the
   wrong slot; check that every racer name still maps to a distinct file.
3. **Body-keyed tables** — `NUDGE_BY_BODY` in `driver-nudge.js`. A newly renamed slot
   whose body needs a lift must be present here.
4. **`strings.json`** — the rename itself, plus any copy that names a driver
   (`racers[].bio`, career text, patch notes).
5. **Run the suite** — `bun run test`. `driver-nudge` and `grid-seat` tests must pass.
6. **Measure both views** — open the garage, select the renamed slot, and read
   `HEAD`/`FEET` (with `?fit=1&dev=1`); then race one lap and confirm the same numbers.
   A rename should change the label and nothing else.

## Remaining display-name-keyed surfaces (audited)

Search run across `app/src` for lookups, comparisons and maps keyed by `racers[].name`:

| Location | What it does | Risk on rename | Status |
| --- | --- | --- | --- |
| `DRIVER_MODEL_FOR_NAME` (3 call sites: `driverModel()`, `loadDriverModels`, `__drvMap`) | name → model file | **High** — a missing entry means the slot loads no model; a stale one loads the wrong body | by design, must be updated with the rename (step 1) |
| `loadDriverModels` reverse `findIndex` | model file → slot | **High** — duplicate names collapse two slots onto one model | by design, verify uniqueness (step 2) |
| `NUDGE_BY_NAME` (`driver-nudge.js`) | name → vertical/depth lift | **High** — missing entry drops the body | **fixed**: body fallback |
| `DRIVER_SEAT_BY_KART` | kart index → seat pose | none | keyed by index |
| `SEAT_FIT` / `SEAT_FIT_DEFAULT` | `driver:kart` index → row | none | keyed by index |
| `DRIVER_GRIP`, `DRIVER_NUDGE` removals | index / body | none | index and body |
| `racers[].card`, `racers[].image` | art paths | none — they travel with the slot | keyed by slot |

**Conclusion of the audit:** no name-keyed lookup remains in the seating path. The two
remaining name-keyed surfaces are the model map and its reverse lookup, and both are
*meant* to be name-keyed — they are the definition of "which body is this character".
The nudge table was the only one that silently lost behaviour, and it now falls back to
the body.

## Test coverage

`tests/driver-nudge.test.ts` (6 tests):

- the lift is found for a slot with its original name;
- **the lift survives a rename** — `nudgeFor('Foreign', 'mole')` still returns `0.32`
  (the exact failure that shipped);
- a body that has never needed a lift gets `null`;
- the buggy keeps its own, longer-cockpit value and is excluded from the body fallback;
- the name-keyed and body-keyed tables mirror each other;
- the build still uses the shared lookup and keeps no inline nudge table.

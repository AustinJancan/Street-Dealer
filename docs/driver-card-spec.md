# Driver card render spec

Quick reference for the garage driver row. The kart row has its own companion
file, `docs/card-render-spec.md`.

## Resolution

- **720×405 JPEG** (16:9), no exceptions. The capture pins the renderer to
  `setPixelRatio(1)`; without it the export comes back 900×506 and the row drifts
  out of uniform.

## Settle times

- **450 ms** after selecting the kart, then **1200 ms** after selecting the driver.
- The turntable rebuilds the rig on every selection. Rendering early captures the
  previous driver or an empty cockpit.
- **2600 ms** when re-shooting a single card that previously came out flat
  (`drv_12`, Zed, was 8,600 B → 10,498 B with the longer settle).

## Size threshold

- **Hard floor: 9 KB.** Below this the frame is flat — the rig had not settled.
  Re-shoot with the longer settle rather than shipping it.
- Typical healthy range: **10–19 KB**. Content shifts it: a dark character on a
  dark backdrop compresses toward 10 KB, a bright one toward 19 KB.
- `drv_10` at 20.2 KB is the current high outlier and is fine — it is detail, not
  a defect.

## File naming and wiring

- Files live at `app/public/assets/cards/drv_<i>.jpg`, `i` = driver index 0–12.
- `renderDrivers` sets the card background to `/assets/cards/drv_${i}.jpg`.
  The old `r.image` field is design art and is no longer read by the row.
- **Kart mapping:** driver `i` is shot in kart `i mod 12`, so each character sits
  in a different machine and the row reads as a sibling of the kart row.

## Validation (current build, 13/13 passing)

Every card: 720×405, served HTTP 200, live byte count identical to disk, and
above the 9 KB floor. Lowest is `drv_0` at 9,671 B; highest `drv_10` at 20,173 B.

## Batch procedure

Three calls, never one: `renderRange(0,3,'drv')`, `(4,7,'drv')`, `(8,12,'drv')`.
All thirteen in a single call exceeds the capture timeout. Uploads go through
`POST /api/cards/put` while the batch is running; that relay is temporary build
scaffolding and is deleted once the final card is written into the repo.

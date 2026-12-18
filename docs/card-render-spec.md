# Card render standard

Every garage card image is a render of the game's own turntable rig — never design
art, never a product shot. This file is the contract for any future batch.

## Kart cards

- **Source:** `window.__game.cardShot(kartIndex, 0, 720, 405, "image/jpeg", 0.86)`
- **Resolution:** exactly **720×405** (16:9). The renderer pins `setPixelRatio(1)` for
  the capture; without it the backing store comes back 1.25× large (900×506) and the
  set drifts out of uniform.
- **Settle:** **1.5 s minimum** after selecting a kart, 1.8 s on a cold page. The
  turntable rebuilds the rig on selection; rendering early captures the previous kart
  or an empty floor, which shows up as a card a third the size of its neighbours.
- **Driver:** driver 0 (Vex) in every kart card; the kart is the subject.
- **Expected size:** **10–19 KB**. Measured across the twelve kart renders, seven
  landed in 14–18 KB and three fell outside it purely by content: the charcoal kart on
  a dark backdrop compresses to 10.3 KB and the roadster's open cockpit to 13.6 KB,
  both with correct framing. File size tracks how much of the frame is detailed
  geometry, not whether the render is right, so the band is a smoke alarm, not a gate.
- **Flat-frame test (the real check):** a flat frame is an order of magnitude low —
  the mint card came back at **7.2 KB** against 14–16 KB neighbours, because the
  turntable was rendered before the rig rebuilt. Treat **< 9 KB on a 720×405 card** as
  a failed render regardless of what else looks fine, and re-shoot with a longer settle.
- **Filenames:** `assets/cards/<KART_KEYS[i]>.jpg`, in key order
  (vex, trip, braidz, static, nova, chrome, carbon, mint, thrust, apex, buggy, saucer).

## Driver cards

- **Mapping rule:** **driver `i` is shot in kart `i mod 12`.** One character per machine,
  so the driver row reads as a sibling of the kart row rather than thirteen shots of the
  same car.
- **Source:** `cardShot(i % 12, i, 720, 405, "image/jpeg", 0.86)`
- **Settle:** 0.45 s after the kart click, then **1.2 s** after the driver click.
- **Filenames:** `assets/cards/drv_<i>.jpg`; `renderDrivers` reads
  `--art:url('/assets/cards/drv_${i}.jpg')`.

## Capture pipeline

`POST /api/cards/put?k=<IDENTITY_SECRET>` with `{key, b64}` parks the JPEG in the
`cards` table; `GET /api/cards/get?k=<SECRET>&key=<key>` reads it back. Both routes are
**build scaffolding** — delete them and `DROP TABLE cards` once the last batch lands.

## Invariants to check after any batch

1. Every file reports 720×405.
2. At least 90% of files fall inside **10–19 KB**, and **none** is below 9 KB.
3. Three cards per row (first, middle, last) show the subject filling the frame with
   consistent lighting; no card shows the previous driver.
4. The deployed URL answers 200 with the byte count that was written.

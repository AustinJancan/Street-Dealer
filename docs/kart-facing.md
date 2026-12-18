# Kart facing and driver facing on the grid

**Component:** kart build (`makeKart`), seat application (`forceSeatRow`, `seatMeasured`), `KART_FACE`
**Status:** Cloud Nine fixed and signed off; Mad Science fixed in build `c0c13e6232`
**Related:** `docs/seat-storage-stale-rows.md`, `docs/driver-fit-audit.md`

## The problem

Two of the fifteen kart bodies — **Mad Science** (Dr. Bong) and **Cloud Nine** (Cloudy) — were
modelled with their nose along **+X**, while every other kart is modelled nose along **+Z**.
On the grid a kart's heading is applied to the group, so a nose-along-X body drives
**sideways**: the character faces down the track and the kart points across it.

The driver is a separate child of the kart, so the two can be wrong independently, which is why
the reports needed to name them separately ("Bong faces 9, kart faces 6").

## The rule

Facing is a small explicit table, not something inferred at runtime:

```js
const KART_FACE = {
  13: {bodyYaw: Math.PI * 2.5, driverYaw: Math.PI},      /* Mad Science */
  14: {bodyYaw: Math.PI / 2,   driverYaw: Math.PI / 2}   /* Cloud Nine */
};
/* A small per-kart vertical trim on the measured seat; Bong sits a hair low. */
const SEAT_LIFT = {13: 0.06};
```

`faceKartForward()` applies `bodyYaw` to the **kart body** and `driverYaw` to the **driver**, both
relative to their authored orientation, and only for karts listed here. Everything else is
untouched, which is why the other thirteen cannot be affected by a change in this table.

## Two mistakes worth remembering

1. **The body is not the first child.** The first mesh child of a kart is the **contact shadow**.
   An early version rotated that, so the shadow turned while the kart stayed sideways — and it
   looked as though nothing happened at all. `faceKartForward` now picks the non-driver child
   with the **largest bounding volume**, which is the body.
2. **Sign is not guessable — measure it.** Yaw direction was wrong twice. Clock positions from the
   chase cam resolved it immediately: a body at 3 o'clock needs **+90°**, and a body that ends up
   at 6 o'clock needs a further **180°**.

## How to diagnose a facing problem

Ask for **two readings per kart**, body and driver separately, as clock positions in the chase
cam: 12 = down the track, 3 = to the right, 6 = backwards, 9 = to the left. Then convert:

| Reading | Correction |
| --- | --- |
| 3 o'clock | +90° (`Math.PI / 2`) |
| 9 o'clock | −90° (`-Math.PI / 2`) |
| 6 o'clock | 180° (`Math.PI`) |
| 12 o'clock | 0 — leave it alone |

Apply the delta to the existing value in `KART_FACE`, not to zero: the table holds the total turn
relative to the authored model, and Cloudy's row proves a correct value can look "wrong" if you
reset it.

## What must not change

- **Cloud Nine's row** (`14: bodyYaw π/2, driverYaw π/2`) is signed off. Changing `13:` must not
  touch it.
- **The other thirteen karts** have no entry and must stay that way; they are modelled nose-along-Z.
- **Seat placement and facing are independent.** `seatMeasured` decides *where* the driver sits;
  `KART_FACE` decides *which way* the kart and driver look. A report about position is not a
  facing bug, and vice versa.

# UFO kart driver offset — root cause and fix

## Symptom
In a race, Zed sat left of the saucer's cockpit while the garage preview looked
correct. Increasing the lateral offset changed almost nothing, and sometimes
appeared to move him the wrong way.

## Root cause: local units are scaled
The race driver is cloned from the preview rig and parented to the kart. Its
node carries the hover-fit scale, which is small. `RACE_DRIVER_OFF` was applied
straight to `position`, so every unit of offset was multiplied by that scale
before it reached the screen.

Measured on `8a46d63257` (offset `x = 0`) and the build before it (`x = -1.05`):

| offset x | driverX |
|---|---|
| -1.05 | 0.483 |
|  0    | 0.479 |

A change of 1.05 units moved the projected position by 0.004 — about 0.004 of
screen per unit, and in the opposite direction to the increment. Closing the
0.125 screen gap would have needed roughly 30 units.

The same fault had already appeared on the hull, where `KART_BODY_SHIFT` was
inert for exactly this reason.

## Fix
Divide the offset by the node's own scale before applying it, so the value is
expressed in screen-relevant distance:

```js
const dsc = Math.max(0.0001, Math.abs(drv.scale.x || 1));
drv.position.set(
  base.x + off.x / dsc,
  base.y + off.y,
  base.z + off.z / dsc
);
```

Reverified on `f08fc8de5e` with `x = -0.35`: `driverX` moved from 0.479 to
0.513 — a gain of about -0.097 of screen per unit, two orders of magnitude more
responsive than before.

## Solving for centre
Target: driver `0.600`, measured `0.513`, so +0.087 of screen is needed.

```
Δx = 0.087 / 0.097 ≈ 0.90
x  = -0.35 - 0.90 = -1.25
```

Applied as `{x: -1.25, y: 0, z: 0.35}`. Race only: the garage preview reads none
of this table, and no other kart is affected.

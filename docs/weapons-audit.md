# Weapon audit — build 20261209o

Every item the crate loot can hand out, what it does, and whether it actually
works. Two of these were dead in play before this pass, and one bug affected all
area weapons.

## Audit table

| Item | Fired as | Effect | State |
|---|---|---|---|
| `canister` | projectile, spd 170 | slows the first rival it reaches | working |
| `shell` | projectile, spd 235 | fastest shot, stun 90 | working |
| `banana` | dropped, spd 0, 24-tick settle | spins whoever runs over it for 34 ticks | working |
| `nitro` | no projectile | engine lit for `circuitTune.nitroTicks` | working |
| `shield` | no projectile | 6 s protection, eats one hit, counts down in the HUD | working (20261209m) |
| `oil` | dropped behind | stuns a following rival 130 ticks, −7 distance | working |
| `star` | no projectile | `STAR_TICKS` invincibility + pace | working |
| `barry` | no projectile | hands over the wheel, `BARRY_TICKS` at 122 speed | working |
| `homing` | projectile, spd 205 | bends a step in lane toward the nearest rival each tick | **was dead — fixed** |
| `shock` | no projectile | every rival −5 distance, stun 45 | **was partially dead — fixed** |
| `smoke` | no projectile | 1.7× nitro boost plus a 90-tick cloud | working |
| `dynamite` | dropped behind, fused | blast after 1.5 s | **new** |

## Bugs this audit found

1. **`homing` and `shock` could not be fired at all.** `validateAction` refuses an
   item with no `ITEM_NAME` entry, and both were missing from it. Their tick logic
   was fully implemented — unreachable only because of a missing label. Names added.

2. **`rivalStun` and `rivalSpin` were three entries long while the grid is five
   rivals.** Everything that stuns rivals — shock, oil, shells, bananas, dynamite —
   silently skipped rivals 3 and 4. Both arrays are now `Array(5)`.

3. **`setup()` had no `shieldTicks`**, so an unarmed race carried `undefined` for
   it. Added in the same pass as the shield timer.

## Dynamite

Dropped, not thrown: it lands 20 units behind the kart and sits there with a
blinking cap. The blink rate doubles when the fuse drops below 30 ticks, which is
the only warning a chasing player gets.

| Constant | Value | Meaning |
|---|---|---|
| `DYNAMITE_FUSE` | 90 ticks (~1.5 s) | time from drop to bang |
| `DYNAMITE_RADIUS` | 55 track units | reach either side of the charge |
| `DYNAMITE_LANE_REACH` | 6 lane units | nearly the full track width |
| `DYNAMITE_STUN` | 70 ticks | how long a caught rival is slowed |
| `DYNAMITE_BLAST_TICKS` | 26 | how long the fireball is drawn |

On detonation, each rival inside the radius takes `rivalStun = 70`,
`rivalSpin = 40` and loses 6 units of distance. A rival shield absorbs the blast
(`rivalShield − 40`) instead of being stunned. Score is `60 × rivals caught ×
combo`, and the combo ticks up once per detonation.

Visuals: a bundle of three red sticks with a black band and a yellow cap, and an
expanding additive sphere that fades white → orange → deep red over 26 ticks.
The fireball has `depthTest: false` and `renderOrder: 1001`, so it is never hidden
by the road or a kart.

## Tests

`app/tests/weapons.test.ts` — 28 tests, part of a 127-test suite.

- One test per item asserting that firing it consumes the crate **and** changes
  something observable. This is the guard against a weapon that is implemented in
  the tick loop but unreachable because it has no name.
- Specifics: shell faster than homing faster than canister; banana stationary; oil
  dropped behind; nitro/star/smoke/barry arm their timers; shock hits all rivals
  without a projectile.
- Dynamite: dropped on a fuse rather than thrown; does not fire early; explodes on
  the fuse; catches rivals inside the radius and spins them; leaves rivals outside
  it untouched; absorbed by a shielded rival; re-armable after it goes off.

Note on testing blasts: rivals keep moving every tick, so a rival placed 10 units
from the charge is a hundred units away by detonation. The blast tests therefore
place the charge one tick from firing and resolve at detonation time, rather than
waiting out a full fuse.

# The invisible shield ring and the vanishing driver

One mistake caused both bugs: **world-space numbers were written into local-space
fields.**

## What happened

`THREE.Box3.expandByObject()` and `Box3.setFromObject()` return boxes in **world
coordinates**. The values they produce were then assigned straight to objects
that live **inside the kart group**, whose `position` is **local to that kart**:

```js
const kc = new THREE.Vector3(); kb.getCenter(kc);   // world
const dc = new THREE.Vector3(); db.getCenter(dc);   // world
drv.position.x += kc.x - dc.x;                      // local field
```

At the start line the kart sits at the origin with no rotation, so world and
local agree and everything looks correct. As soon as the kart moves:

- the ring's stored "centre" became a point on the track dozens of units away,
  so the ring was drawn off-screen and never appeared — while the HUD correctly
  reported `DEFLECTOR SHIELD · ACTIVE`;
- the driver's correction offset grew with the kart's distance from the origin,
  which is why he sometimes disappeared entirely instead of moving a few
  centimetres.

Because the failure depended on kart position, it read as intermittent: fine in
the garage, fine in the first frame of a race, gone a second later.

## The three fix locations

All in `app/src/client-entry.js`, each converting before use:

1. **Ring position at creation** — `forceSeatRow`'s sibling block that builds
   `k.userData.bubble`:
   ```js
   const hc = new THREE.Vector3(); hb.getCenter(hc);
   kart.worldToLocal(hc);
   bubble.position.set(hc.x, .34, hc.z);
   ```
2. **Ring position every frame** — the per-frame recentre, so the ring tracks the
   hull even if the hull is rebuilt or shifted after the ring was created:
   ```js
   const hc2 = new THREE.Vector3(); hb2.getCenter(hc2);
   k.worldToLocal(hc2);
   k.userData.bubble.position.set(hc2.x, .34, hc2.z);
   ```
3. **Driver centring** — the measured alignment that puts the driver's own centre
   on the hull's centre:
   ```js
   const kc = new THREE.Vector3(); kb.getCenter(kc);
   const dc = new THREE.Vector3(); db.getCenter(dc);
   kart.worldToLocal(kc);
   kart.worldToLocal(dc);
   drv.position.x += kc.x - dc.x;
   drv.position.z += kc.z - dc.z;
   ```

`Object3D.worldToLocal` mutates the vector in place and respects the parent's
full transform, so the kart's rotation and translation are both accounted for.

## Secondary fixes on the same ring

- **Radius follows the hull**: `max(hull width, hull depth) / 2 + 0.8`. A fixed
  radius of 2.9 vanished completely under the wide saucer, so an armed shield
  looked like it had never fired.
- **`renderOrder = 6`** so it draws after the road, and **`frustumCulled = false`**
  because a ring that hugs the hull can have its bounding sphere slip outside the
  frustum on a tight camera and drop out for a frame.
- Ring y raised to `0.34` so it is not buried under bodywork.

## Test status on build 20261209e / 20261209f

**The full-lap drive test could not be run in the agent environment.** The
managed headless browser loads the menu but never completes the game's `init()`:
the load banner sticks at "Lining up the grid…", `__game.debugKarts()` returns
`[]`, `getState().phase` stays `"ready"`, and no console error is raised. With no
world built there is nothing to drive and no ring to observe. A GPU-backed
browser (the setup that produced the 4K captures) would render it, but that
rental was declined for this run.

**Therefore, on 20261209e: NOT VERIFIED.** The world→local fix and the
render-order/culling settings are in the shipped bundle and were confirmed by
static inspection of that same bundle, but no one has watched an active ring
since the change.

### What is confirmed

| Claim | Evidence |
|---|---|
| Shield arms when fired | in-page probe: `item: null, shield: 1, fireCd: 12` |
| HUD reports it | slot renders `DEFLECTOR SHIELD · ACTIVE` |
| `#fire` no longer hidden | served `career.css` has no `#fire { display: none }` |
| Item box is tappable | computed `pointer-events: auto` on `#slot0` |
| Bundle served = bundle built | live `/client.js` md5 equals local build |
| `worldToLocal` present | 3 call sites in the shipped bundle |

### Added for the next attempt — `?ringlog=1`

Every frame while a ring exists, the console prints:

```json
[ring] {"kartWorld":[x,z],"ringWorld":[x,y,z],"gap":n,"visible":true,
        "radius":n,"ndc":[x,y,z],"onScreen":true}
```

`gap` is the distance between the ring's world position and the kart's — it
should stay near zero. `ndc` is the ring in the camera's clip space; if
`onScreen` is false while `visible` is true, the ring is being drawn off-screen
and no amount of render-order tuning will fix it. The same reading is available
on demand as `window.__ringInfo()` with `renderOrder` and `frustumCulled`
included.

## Remaining open issues

- Ring visibility after the world/local fix: unverified visually.
- Zed's `+0.06` Z / `+0.05` Y race-only nudge: unverified visually.
- The saucer's back lights: one lamp glows, the other does not. Believed to be a
  model material asymmetry (one lamp mesh lacks the emissive material), not
  something the paint pass sets. Needs the mesh names from a live race.
- Whether `renderOrder = 6` is sufficient against the track's own render order,
  or whether `depthTest: false` is needed, is untested.

## Build 20261209g — draws on top, unconditionally

Because no `[ring]` reading was available, the fix covers both branches at once:

```js
new THREE.MeshBasicMaterial({ ..., depthWrite: false, depthTest: false, ... })
bubble.renderOrder = 999;
bubble.frustumCulled = false;
```

`depthTest: false` means the ring is no longer hidden **inside** the saucer's
bodywork or behind the road, which was the outstanding occlusion suspect. With
`renderOrder = 999` it is drawn last. `worldToLocal` keeps the gap near zero, so
it is at the kart and drawn over everything.

Consequence worth knowing: an active ring will also draw over the saucer's own
hull, because it no longer respects depth. For a shield indicator that is the
intended trade — visible over the vehicle rather than hidden by it.

If the ring is invisible **even now**, then placement, ordering and occlusion are
all excluded, and the remaining candidates are: the ring not being created for
that kart, or `visible` being cleared again before the frame draws. `__ringInfo()`
distinguishes those: `ring: 'not created'` versus `visible: false`.

## Correction: build 20261209g changed nothing on the ring

The `depthTest: false` edit in g matched the wrong occurrence in the file and
applied to the **seagull** mesh, not the shield ring. The ring kept its original
`depthTest: true`, opacity `.45` material. So for g, the only effective change was
`renderOrder = 999`. Any conclusion drawn from g about the ring's appearance
would have been about an unchanged material. The gull edit has been reverted;
birds keep their depth test.

Lesson worth keeping: a string-replace needs a unique anchor. `depthWrite: false,
side: THREE.DoubleSide, fog: false` appears in several materials; matching it
blindly retargeted the edit.

## Build 20261209h — two rings instead of one

Rather than choose between "respects depth" (natural, can hide inside the hull)
and "ignores depth" (always visible, looks painted on), the shield is now drawn
twice:

| Ring | Geometry | depthTest | renderOrder | opacity |
|---|---|---|---|---|
| core | torus r=1, tube .05, 8×64 seg | **true** | 999 | .5 |
| ghost | torus r=1.04, tube .11, 8×64 seg | **false** | 1000 | .14 |

The core ring is a child of the kart, so it is occluded by the saucer's bodywork
naturally — the overlap reads as the ring passing behind the hull. The ghost is a
child of the core ring, slightly larger and much fainter, and ignores depth, so a
shield is never invisible even when the bodywork swallows the core. Both are
`frustumCulled = false` and their visibility is driven by the same `armed || flash`
condition.

Segment counts were raised (6×44 → 8×64) so the edge is round rather than faceted
at close camera distance.

## `?ringdebug=1` — on-screen diagnostics

Adds a fixed panel (`#ringHud`, bottom-left, pointer-events none) refreshed every
frame while a ring exists:

```
RING DEBUG  (20261209h)
gap      0.03
onScreen YES   ndc 0.02, -0.41
radius   2.85
visible  YES
bbox     5.70 x 5.70
```

How to read it:

- `gap` ≫ 0 → the ring's world position has drifted from the kart: a placement
  bug, and `worldToLocal` is not covering the case.
- `onScreen NO` while `visible YES` → drawn outside the camera: placement again,
  never ordering.
- `gap` ≈ 0, `onScreen YES`, `visible YES`, yet nothing on screen → material or
  render-order: the fault is in how it is drawn, not where.
- `bbox` near zero → the scale collapsed; the ring is a speck.

`?ringlog=1` still prints the same numbers as a `[ring]` console line, and
`window.__ringInfo()` returns them on demand.

## Build 20261209i — soft gradient annulus

The hard silhouette of a torus is what made the overlap jarring: a constant-width
tube crosses the hull as a stripe with crisp edges. Both rings are now **flat
planes using one shared radial-gradient texture**, drawn as an annulus whose inner
and outer edges fade to black. Under additive blending a black edge contributes
nothing, so the ring has no visible outline at all — it fades in and out like
light.

The gradient stops, in texture space (centre → edge):

| Stop | Colour | Role |
|---|---|---|
| 0.00 | `#000000` | hollow centre, adds nothing |
| 0.42 | `#0a1418` | near-black, keeps the middle clear |
| 0.62 | `#7fd8ef` | inner falloff |
| 0.78 | `#ffffff` | bright band |
| 0.90 | `#2f6d80` | outer falloff |
| 1.00 | `#000000` | outer edge, adds nothing |

Retuned values:

| Property | Core | Ghost |
|---|---|---|
| Geometry | plane 2.2×2.2 | plane 2.33×2.33 (6% wider) |
| Colour | `#9fe6ff` cool cyan | `#d8f6ff` near-white |
| Opacity | **.42** (was .5) | **.11** (was .14) |
| `depthTest` | true — hull occludes it | false — always on top |
| `renderOrder` | 999 | 1000 |
| `toneMapped` | false | false |

Why these numbers: the core sits below the tone-mapping curve and at .42 so that
where it crosses the saucer's pale bodywork it **tints** rather than glares. The
ghost is a 6% wider copy at .11 — low enough to read as glow from the hull's edges,
high enough that the shield is never invisible. The two together give a soft
double-ring with one bright band, not two competing edges.

Radius mapping: the texture's bright band sits at ~0.9 of the plane's half-extent,
so the scale is `ringR / 1.1` where `ringR = max(hull width, hull depth) / 2 + 0.85`.

### `?ringtune=1` — live sliders

Bottom-right panel with three controls, applied to the materials immediately:

- **CORE OP** — core opacity, 0–1
- **GHOST OP** — ghost opacity, 0–0.4
- **GHOST SZ** — ghost radius offset, 1.0–1.25

`window.__ringTune()` returns the current triple, e.g.
`{coreOpacity: 0.42, ghostOpacity: 0.11, ghostSize: 1.06}`. Dial them on the live
site and report the triple; it can then be baked as the new defaults without
another round of guessing.

Combined with `?ringdebug=1` (position readout) this makes the ring fully
observable without a rebuild: `?unlock=1&ringdebug=1&ringtune=1`.

## Build 20261209j — the ring stopped blinking

Field report on i: *"the ring was kinda in and out."* That is the signature of a
depth-tested overlay. The core ring sat at `y = 0.34`, close to both the road and
the underside of the hull, and the kart pitches and bobs every frame — so on some
frames the hull was in front of the ring and on others it was not. Two causes,
both removed:

1. **`depthTest: false` on the core too.** Depth-testing it is what made it blink.
   The soft gradient texture is what makes that acceptable: where the ring now
   draws over the bodywork it fades through its own edges instead of cutting a
   hard line, so "on top" reads as light rather than paint. This is the change
   that build i's texture work unlocked.
2. **Ring raised to `y = 0.52`.** At 0.34 it skimmed the road surface and z-fought
   it as the suspension moved.

Values for j:

| Property | Core | Ghost |
|---|---|---|
| opacity | **.38** (was .42) | **.16** (was .11) |
| depthTest | **false** | false |
| y | **0.52** | inherits |

The ghost was raised from .11 to .16 because, once the core stopped being occluded,
the halo was the part that thinned out between frames — a low-opacity additive
layer on a dark track can drop below visibility for a frame at a time.

Trade-off accepted: neither ring respects depth, so both draw over the saucer. The
gradient edges keep that from looking like a decal; if it still reads too strong
over the hull, `?ringtune=1` lowers **CORE OP** live without a rebuild.

## Rules this established

- Never mix a `Box3` result with a child object's transform. Convert first.
- A shield effect that "does not work" may be arming correctly: check
  `state.shield` before changing the weapon logic. Verified in-page: a shield in
  hand plus a fire press yields `item: null, shield: 1, fireCd: 12`.
- Two HUD traps found while chasing this: `career.css` hid `#fire` outright, and
  the HUD's `pointer-events: none` made the item box a dead target. Both fixed in
  `hud-chunky.css`, which is the stylesheet the page actually loads —
  `hud64.css` is not referenced by `index.html` at all.
- `/client.js` is now requested with a version query (`?v=…`) and the footer shows
  `BUILD …` so it is possible to tell which build is on screen.

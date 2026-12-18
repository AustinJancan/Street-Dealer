# Shield ring — tuning reference

Every value below is what the shipped build uses. When the look changes, update
this table in the same commit as the code; it is the single place to read the ring
without opening `client-entry.js`.

## Variants

The shield is drawn as **two flat planes sharing one radial-gradient texture**
(`shieldRingTexture()`), not as torus geometry. A torus has a constant-width tube
with a hard silhouette, which reads as a stripe painted over the vehicle; the
gradient annulus fades to black at both edges and under additive blending adds
nothing there, so it has no visible outline.

The gradient stops, in texture space from centre (0) to edge (1):

| Stop | Colour | Role |
|---|---|---|
| 0.00 | `#000000` | hollow centre |
| 0.42 | `#0a1418` | keeps the middle clear |
| 0.62 | `#7fd8ef` | inner falloff |
| 0.78 | `#ffffff` | bright band |
| 0.90 | `#2f6d80` | outer falloff |
| 1.00 | `#000000` | edge, adds nothing |

The texture's bright band sits at ~0.9 of the plane's half-extent, so the ring's
scale is `ringR / 1.1` where `ringR = max(hull width, hull depth) / 2 + 0.85`.
Ring centre is the hull's own centre, converted to kart-local space with
`worldToLocal`.

## Build 20261209j — property values

| Property | Core ring | Ghost ring |
|---|---|---|
| Mesh | `PlaneGeometry(2.2, 2.2)` | `PlaneGeometry(2.2 × 1.06)` |
| Material | `MeshBasicMaterial` | `MeshBasicMaterial` |
| Texture | `shieldRingTexture()` | `shieldRingTexture()` |
| Colour | `#9fe6ff` | `#d8f6ff` |
| Opacity | **0.38** | **0.16** |
| Blending | additive | additive |
| `depthWrite` | false | false |
| `depthTest` | **false** | **false** |
| `frustumCulled` | false | false |
| `renderOrder` | 999 | 1000 |
| `toneMapped` | false | false |
| Position y | **0.52** | inherits parent |
| Scale | `ringR / 1.1` | `1.06` × parent |
| Visible when | `shield > 0 \|\| shieldFlash > 0` | same as core |

Build j removed the depth test from the **core** as well: with it on, the hull and
the road crossed the ring as the kart pitched, and the ring blinked in and out.
`y` was raised from 0.34 to 0.52 at the same time to stop it skimming the road
surface. The soft gradient is what makes on-top rendering acceptable — without it
the overlap would cut a hard line across the bodywork.

## Build 20261209k — deltas from j

| Property | Core ring | Ghost ring |
|---|---|---|
| Opacity | **0.30** (was 0.38) | 0.16 |
| Colour, block burst | **`#ffffff` at 0.85** | `0.30` |
| Colour, armed | `#9fe6ff` at 0.30 | `#d8f6ff` at 0.16 |

Two states share the ring, and they now look different:

- **armed** — `shield > 0`: steady cyan core at 0.30, faint halo at 0.16.
- **burst** — `shieldFlash > 0 && shield === 0`: white core at 0.85 and a stronger
  halo at 0.30, for 22 ticks (~0.37 s). This is the moment a shield ate a hit.
  The item box also flashes (`#slot0.blocked`, white ring and glow) and the HUD
  message reads `SHIELD TOOK THE HIT`.

Before k both states drew identically, so a ring on the ground while the slot
showed the next item (e.g. `RED SHELL`) looked like the HUD was lying. It was not:
the shield had already been consumed and the ring was the block burst.

## Final default triple

As set in build k, and as returned by `window.__ringTune()`:

```json
{ "coreOpacity": 0.30, "ghostOpacity": 0.16, "ghostSize": 1.06 }
```

## Live controls

| URL | What it does |
|---|---|
| `?ringdebug=1` | HUD panel: gap, onScreen, ndc, radius, visible, bbox |
| `?ringtune=1` | bottom-right sliders: CORE OP, GHOST OP, GHOST SZ |
| `?ringlog=1` | the same numbers as a `[ring]` console line each frame |
| `window.__ringInfo()` | current geometry and visibility, on demand |
| `window.__ringTune()` | current material triple, on demand |

## Rules for changing these numbers

- Core opacity above ~0.45 reads as a solid band over pale bodywork; below ~0.22 it
  disappears against bright snow. Stay in 0.22–0.42.
- The ghost exists so an armed shield can never be invisible; keep it at or above
  0.12 or the halo drops out between frames on dark tracks.
- `depthTest` must stay false on both. Re-enabling it brings back the in-and-out
  blink, which is the bug this whole document exists to prevent.
- Ring y must stay above the road surface with margin; 0.34 z-fought the track.

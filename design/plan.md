# Weedcommerce Kart — Sunset Dispatch
## Profile (S)
Realtime continuous 3D, one embodied kart, solo versus 3 AI drivers and personal record. Authored closed circuit, finite three-lap race, 2–3 minute session. Engagement: dexterity and route choice. Desktop + mobile web, keyboard physical codes and a drag-to-drive touch pad (steer left/right, slide up to surge, slide down to brake). English strings in external JSON. No multiplayer claim. Offline deterministic local race; six pure logic exports reused by browser. Server room contract retained for optional state service.
## Experience
The player feels like a nimble express courier, because the game constantly trades safe delivery lines against faster drift exits and risky boost lanes.
## Laws / patterns
Learn steering and road edges, then drift charging, then delivery gate alignment. Short loop: steer, collect, boost. Medium loop: overtake and deliver each lap. Long loop: retry for personal best. Uncertainty: execution at turns, competing AI pace, anticipation of pickups. No progression grind.
## Concept
Mechanics load-bearing: steering affects pickups/hazards/road edge; drift charges turbo but widens line; boost consumes resource for overtaking. Story: fictional closed-course courier championship, not real driving advice. Aesthetics: supplied stylized 3D mascots and lime karts, sunset boulevard. Technology: fixed 60Hz simulation and WebGL chase camera. All pillars support readable high-speed delivery.
Players: 1 + 3 AI. Goal: finish first and collect deliveries. Actions: accelerate, brake, steer, drift, boost, pause, restart. Rules: road edges slow; boost capped; only forward completed distance earns lap. Resources: time and turbo. Conflict: rival progress and hazards. Boundary: 3 laps of 1200 units. Outcome: placement, time, delivery count, local best.
Session intensity: menu 5, launch 7, first straight 3, first turns 6, delivery 7, lap 2 reset 4, lap 2 turns 8, final lap 9, results 4. Whole game is one race, same curve.
## Verbs and feedback
Steer (strong): road edge slows, pickup grants turbo, delivery gate awards package, cone slows. Development: safe start, combinations on later circuit sectors. Accelerate/brake: velocity changes, future corner approach affected. Drift: visible yaw/sparks, accumulated turbo. Boost: visible trail/FOV, resource spent, placement changes. Pause/restart: modal state, deterministic reset. Positive loop: clean driving yields turbo; negative loop: trailing rivals slow modestly, no hard catch-up teleport. All race state public; no hidden information.
## Thresholds fixed before build
60Hz simulation; pixel ratio <=1.5; mobile draw calls <=80; target 60 FPS, smoke floor 45 FPS when WebGL hardware measurable. <=2 clicks to race. Maximum 4 visible karts; scenery instanced. Worst case: full city, all karts, all gates/pickups. Default cruise 88, full drag 108, turbo 130 track units per second; offroad capped at 42. At least 10% reference/contrast finish-time difference. Two viable lanes. Comeback via conserved boost and clean line; cannot guarantee recovery from an arbitrary late-race deficit. No rendering-performance claim without measurement.
## Prototype question
Does choosing clean/boost lines change finish time without making an alternate safe line unviable? Disposable scalar fixed-step motion model; three variants change one boost parameter, compare reference, contrast and alternate paths. Production starts independently after prototype results.
## Frozen art direction
Glossy stylized 3D arcade racing with rounded toy-like silhouettes and clean sculpted details. Environment uses deep teal asphalt, warm coral coastal buildings and violet distant towers; the hero wears vivid tie-dye above a lime-green kart, while rivals use purple, orange and charcoal liveries. Cyan delivery gates and amber obstacles provide distinct signals. Warm sunset key light and cool ambient shadows create a playful modern city atmosphere. Strong foreground contrast and clean readable silhouettes, three-quarter isometric view for asset references.
STYLE TOKEN: Glossy rounded 3D arcade toys, teal roads, coral city, lime hero, cyan pickups, warm sunset.
## Asset manifest and scale
Supplied isolated kart references become 3D meshes, not image billboards. One main mesh and one rival mesh shared across AI, each kart carrying its own livery tint and coloured underglow so all four karts read differently. Two supplied driver characters in the menu. Code geometry for road/city/boost pads/gates with instancing. No smoke or consumption mechanic. Original kart-racing game; no Nintendo characters or logos.
## Circuits and weapons
Three circuits share one 1200-unit lap: Sunset Coast (palms, pier, bunting), Neon Harbor (night neon, containers, wet asphalt) and Canyon Run (mesas, cacti, dusk dust). Each race is three laps. Weapon crates fill a single item slot with a leaf canister, red shell or banana peel; FIRE launches it forward and stuns the first rival it reaches.

## Soundtrack
N64-era sample-based music: a funk-jazz menu loop and a driving chiptune race loop, switched on race start and back on results, with a persisted sound toggle and pause ducking.

## Verification
Pure-logic tests: deterministic replay, input rejection, immutable updates, lap completion, boost resource, restart, reference versus contrast. Browser checks: menu/start/pause/results, mobile touch, loading failures, WebGL status. Save only local best time; no collection of driver personal data.

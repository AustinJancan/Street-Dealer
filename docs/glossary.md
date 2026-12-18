# Gameplay glossary

One meaning per word, everywhere: code, data, UI, docs. If a term is not on
this page, it does not go on screen.

| Term | Means | Not to be confused with |
|---|---|---|
| **Gate** (pl. gates) | A checkpoint arch across the road. Passing one advances the lap and increments the gate counter. Objective id: `gates`. HUD label: **GATES**. | A finish line, or a start light gantry. |
| **Crate** (pl. crates) | An item box floating on the track. Driving through one grants a random weapon. Also the objective id `crates`: collect N crates in one race. | A gate. Crates are pickups, gates are progress. |
| **Pickup** | Internal word for the act of taking a crate. Appears only as a state key (`pickups`), never on screen. | "Pickup truck", or the act of collecting a gate. |
| **Delivery** | Career flavour text only — the fiction that the player is a courier finishing a shift. Never an objective id, never a HUD label. The race-state key `deliveries` is a historical name for the gate count and maps to `gates` through `goalStateKey()`. | The gate objective, which is called `gates`. |
| **Lap** | One complete circuit of the track, three per race. | A gate, of which there are three per lap. |
| **Shift** | A completed career, restarted with the garage kept and clocks 5% tighter. | A race, or a lap. |
| **Paint job** | An unlockable colourway for the kart body. Was called a "livery" in older code. | A tune, which changes stats, not looks. |
| **Tune** | Points spent on the two trade-off axes (speed/handling, boost/endurance). | A paint job. |

## Rules
1. **Objective ids** are `gates` and `crates` only. Any other id is a bug.
2. **State keys** are `deliveries` (gate count) and `pickups` (crate count). They
   are historical and are only reached through `goalStateKey()`.
3. **UI copy** shows GATES and CRATES. "Deliveries" and "pickups" never appear
   on screen.
4. Add a term here *before* using it in new code.

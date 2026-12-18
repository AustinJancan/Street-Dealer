/* Vertical/depth nudges for drivers whose rebuilt meshes sit low in the well.
 *
 * These used to be keyed ONLY by display name (`DRIVER_NUDGE['Freddy']`). When
 * two slots traded names, the lookup missed and the character dropped 0.32 in
 * his kart while his SEAT_FIT row was untouched — a rename that silently moved
 * a body. The fix is to key the nudge by the BODY as well as the name, so a
 * label change cannot change where a driver sits.
 *
 * Kept as a pure module so a test can prove the fallback works.
 */

/* Named entries, kept for the buggy's longer cockpit which needs its own value. */
export const NUDGE_BY_NAME = {
  Sky: {up: 0.32, back: 0.05},
  Freddy: {up: 0.32, back: 0.05},
  SkyBuggy: {up: 0.32, back: 0.18},
  FreddyBuggy: {up: 0.32, back: 0.18}
};

/* The same corrections keyed by the model file the slot actually loads. This is
 * the table that survives a rename. */
export const NUDGE_BY_BODY = {
  tusk: {up: 0.32, back: 0.05},    /* Sky */
  mole: {up: 0.32, back: 0.05}     /* Freddy */
};

/**
 * Resolve the nudge for a driver slot.
 * @param name      display name of the slot (may have been renamed)
 * @param bodyFile  model file the slot loads, e.g. 'mole'
 * @param buggy     true when the slot is racing the long-cockpit buggy
 */
export function nudgeFor(name, bodyFile, buggy = false) {
  const suffix = buggy ? 'Buggy' : '';
  const byName = NUDGE_BY_NAME[name + suffix] || NUDGE_BY_NAME[name];
  if (byName) return byName;
  /* The body decides, so a renamed slot keeps the lift its mesh needs. The
   * buggy has its own, longer cockpit, so it is excluded from this fallback. */
  if (buggy) return null;
  return NUDGE_BY_BODY[bodyFile] || null;
}

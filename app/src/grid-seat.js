/* The grid must seat a driver exactly as the garage does.
 *
 * Both rigs are built from the same kart model and the same seat numbers, but
 * they were computing them separately — and when the two disagreed, a character
 * sat correctly in the preview and stood on top of, or beside, the same kart on
 * the track. The fix is to stop computing twice: the grid copies the garage's
 * local transforms for the kart body AND the driver.
 *
 * Kept as a pure function so a test can prove the copy is exact.
 */

function firstDriver(root) {
  let found = null;
  root.traverse(o => { if (!found && o.userData && o.userData.isDriver) found = o; });
  return found;
}

function firstBody(root) {
  let found = null;
  for (const c of root.children) {
    if (!found && !(c.userData && c.userData.isDriver)) found = c;
  }
  if (!found) root.traverse(o => { if (!found && o.isMesh && !(o.userData && o.userData.isDriver)) found = o; });
  return found;
}

export function copySeatFromRig(refRig, raceKart) {
  const result = {driver: false, body: false};
  if (!refRig || !raceKart) return result;
  const refDrv = firstDriver(refRig);
  const raceDrv = firstDriver(raceKart);
  if (refDrv && raceDrv) {
    /* A single non-finite component makes the mesh vanish rather than misplace
       it, which is how a driver can be "missing" from his kart with no error.
       Only finite values are ever copied. */
    const p = refDrv.position;
    if (Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)) {
      raceDrv.position.set(p.x, p.y, p.z);
    }
    raceDrv.quaternion.copy(refDrv.quaternion);
    if (Number.isFinite(refDrv.scale.x) && refDrv.scale.x > 0) raceDrv.scale.copy(refDrv.scale);
    raceDrv.visible = true;
    result.driver = true;
  }
  const refBody = firstBody(refRig);
  const raceBody = firstBody(raceKart);
  if (refBody && raceBody) {
    /* Position and scale only. The garage turns the body to face its preview
       camera, so copying its rotation left karts driving sideways; the grid must
       keep the body's own heading. */
    raceBody.position.copy(refBody.position);
    raceBody.scale.copy(refBody.scale);
    result.body = true;
  }
  return result;
}

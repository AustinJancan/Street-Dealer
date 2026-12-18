// @ts-nocheck
/* Regression: a driver's position, rotation and scale on the GRID must be
 * identical to the garage rig's.
 *
 * The bug this guards: the garage and the grid each computed the seat, and when
 * they disagreed a character sat correctly in the preview but stood on top of,
 * or beside, the same kart on track. The grid now copies the garage's local
 * transforms for the kart body and the driver; these tests prove the copy is
 * exact for every kart, and that a mismatch cannot pass unnoticed.
 */
import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {copySeatFromRig} from '../src/grid-seat.js';
import clientSrc from '../src/client-entry.js?raw';

/* Build a rig that looks like the garage one: a body and a tagged driver, each
 * with its own transform. */
function buildRig(seed = 1) {
  const rig = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  body.scale.setScalar(1.85);
  body.position.set(0, -0.2 * seed, 0.03 * seed);
  body.rotation.y = 0.01 * seed;
  rig.add(body);
  const driver = new THREE.Group();
  driver.userData.isDriver = true;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 0.5), new THREE.MeshStandardMaterial());
  mesh.position.y = 0.8;
  driver.add(mesh);
  driver.position.set(0.07 * seed, 0.17 * seed, 0.08 * seed);
  driver.scale.setScalar(0.9 + 0.02 * seed);
  driver.rotation.y = 0.3 * seed;
  rig.add(driver);
  return {rig, body, driver};
}

const eq = (a, b) => a.toArray().every((v, i) => Math.abs(v - b.toArray()[i]) < 1e-9);

describe('the grid seats a driver exactly as the garage rig does', () => {
  it('copies position, rotation and scale for all fifteen karts', () => {
    for (let kart = 0; kart < 15; kart++) {
      const ref = buildRig(kart + 1);
      const race = buildRig(99);           /* deliberately wrong values */
      const copied = copySeatFromRig(ref.rig, race.rig);
      expect(copied.driver).toBe(true);
      expect(copied.body).toBe(true);
      expect(eq(race.driver.position, ref.driver.position)).toBe(true);
      expect(eq(race.driver.scale, ref.driver.scale)).toBe(true);
      const dot = Math.abs(race.driver.quaternion.dot(ref.driver.quaternion));
      expect(dot).toBeGreaterThan(1 - 1e-9);
    }
  });

  it('copies the kart body too, so the pair cannot disagree', () => {
    const ref = buildRig(3);
    const race = buildRig(7);
    copySeatFromRig(ref.rig, race.rig);
    expect(eq(race.body.position, ref.body.position)).toBe(true);
    expect(eq(race.body.scale, ref.body.scale)).toBe(true);
    /* Rotation is deliberately NOT copied: the garage turns the body to face
       its preview camera, and copying that left karts driving sideways. */
    expect(Math.abs(race.body.quaternion.dot(ref.body.quaternion))).toBeLessThan(1 - 1e-9);
  });

  it('leaves no measurable drift between the two rigs', () => {
    const ref = buildRig(5);
    const race = buildRig(11);
    copySeatFromRig(ref.rig, race.rig);
    const d = new THREE.Vector3().subVectors(race.driver.position, ref.driver.position);
    expect(d.length()).toBeLessThan(1e-9);
    expect(Math.abs(race.driver.scale.x - ref.driver.scale.x)).toBeLessThan(1e-9);
  });

  it('makes the driver visible even if the destination started hidden', () => {
    const ref = buildRig(2);
    const race = buildRig(4);
    race.driver.visible = false;
    copySeatFromRig(ref.rig, race.rig);
    expect(race.driver.visible).toBe(true);
  });

  it('survives a rig with no driver or no body', () => {
    const empty = new THREE.Group();
    const ref = buildRig(1);
    expect(() => copySeatFromRig(empty, ref.rig)).not.toThrow();
    expect(() => copySeatFromRig(ref.rig, empty)).not.toThrow();
    expect(copySeatFromRig(null, null)).toEqual({driver: false, body: false});
  });
});

describe('the build actually uses the shared copy', () => {
  it('imports and calls copySeatFromRig in the grid path', () => {
    expect(clientSrc).toContain("from './grid-seat.js'");
    expect(clientSrc).toContain('copySeatFromRig(ref, kart)');
  });

  it('no longer nudges the grid driver with the old RACE_DRIVER_OFF map', () => {
    /* The per-kart offset table was another way for the two views to diverge. */
    const grid = clientSrc.slice(clientSrc.indexOf('copySeatFromRig(ref, kart)'), clientSrc.indexOf('kart.userData.spec = spec'));
    expect(grid).not.toContain('raceDrv.position.x +=');
  });
});

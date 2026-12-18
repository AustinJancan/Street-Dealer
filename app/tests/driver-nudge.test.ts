// @ts-nocheck
/* Regression: a vertical nudge belongs to the BODY, not to the display name.
 *
 * The bug this guards: nudges were keyed only by name, so when two slots traded
 * names the lookup missed and the character sat 0.32 lower in the kart while his
 * SEAT_FIT row was untouched. Renaming a driver must never move a body.
 */
import {describe, expect, it} from 'vitest';
import {nudgeFor, NUDGE_BY_BODY, NUDGE_BY_NAME} from '../src/driver-nudge.js';
import clientSrc from '../src/client-entry.js?raw';

describe('driver vertical nudge lookup', () => {
  it('finds the lift for a slot that still has its original name', () => {
    expect(nudgeFor('Freddy', 'mole')).toEqual({up: 0.32, back: 0.05});
    expect(nudgeFor('Sky', 'tusk')).toEqual({up: 0.32, back: 0.05});
  });

  it('keeps the lift after the slot is renamed — the body still decides', () => {
    /* This is the exact failure that shipped: Freddy's slot became Foreign. */
    expect(nudgeFor('Foreign', 'mole')).toEqual({up: 0.32, back: 0.05});
    expect(nudgeFor('Renamed', 'tusk')).toEqual({up: 0.32, back: 0.05});
  });

  it('does not hand a lift to a body that has never needed one', () => {
    expect(nudgeFor('Vex', 'vex')).toBeNull();
    expect(nudgeFor('Cloudy', 'cloudy')).toBeNull();
    expect(nudgeFor('Unknown', 'braidz')).toBeNull();
  });

  it('keeps the buggy its own, different nudge', () => {
    expect(nudgeFor('Sky', 'tusk', true)).toEqual({up: 0.32, back: 0.18});
    /* The buggy has a longer cockpit, so the body fallback must not apply. */
    expect(nudgeFor('Renamed', 'tusk', true)).toBeNull();
  });

  it('every body-keyed entry mirrors a name-keyed entry', () => {
    /* If these drift, a renamed slot and an original one would sit differently. */
    expect(NUDGE_BY_BODY.mole).toEqual(NUDGE_BY_NAME.Freddy);
    expect(NUDGE_BY_BODY.tusk).toEqual(NUDGE_BY_NAME.Sky);
  });
});

describe('the build uses the shared lookup', () => {
  it('imports nudgeFor and keeps no inline nudge table', () => {
    expect(clientSrc).toContain("from './driver-nudge.js'");
    expect(clientSrc).toContain('nudgeFor(nm, DRIVER_MODEL_FOR_NAME[nm], buggy)');
    expect(clientSrc).not.toContain('const DRIVER_NUDGE = {');
  });
});

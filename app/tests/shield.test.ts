/**
 * The Deflector Shield has exactly three jobs, and each has failed at some point:
 *
 *  1. ARM when fired from a crate in hand.
 *  2. BURN DOWN and expire on its own — for a long time it had no duration at
 *     all, so it stayed "ACTIVE" for the rest of the race and could never be
 *     used again.
 *  3. EAT one incoming hit, then be pickable and usable again.
 *
 * The countdown is decremented inside the same tick that resolves incoming fire,
 * so these tests also pin the ORDER: shield tick first, hit resolution second.
 */

import { describe, expect, it } from "vitest";

import { setup, applyAction } from "../src/logic.js";

const ID = "you";   /* the single-player id the room uses */

/** Mirrors SHIELD_TICKS in src/logic.js. Kept local so this test does not widen
 *  the platform's logic.d.ts contract just to import a constant. */
const SHIELD_TICKS = 360;

/** A race in progress: `drive` and `fire` are only legal while racing. */
function racing(extra: Record<string, unknown> = {}): any {
  const base: any = setup([ID] as any);
  return {
    ...base,
    phase: "racing",
    distance: 50,
    rivals: [40, 30, 20, 10, 0],
    ...extra
  };
}

/** One simulation tick, driven with neutral input. */
function tick(s: any): any {
  return applyAction(s, ID, {
    type: "drive",
    steer: 0,
    brake: false,
    boost: false,
    drift: false,
    throttle: 1
  });
}

function ticks(s: any, n: number): any {
  let out = s;
  for (let i = 0; i < n; i++) out = tick(out);
  return out;
}

function fire(s: any): any {
  return applyAction(s, ID, { type: "fire" });
}

function armed(): any {
  return fire(racing({ item: "shield", fireCd: 0 }));
}

describe("shield arming", () => {
  it("consumes the crate and starts the timer", () => {
    const s = armed();
    expect(s.item).toBe(null);
    expect(s.shield).toBe(1);
    expect(s.shieldTicks).toBe(SHIELD_TICKS);
  });

  it("refuses to arm with an empty slot", () => {
    const s = fire(racing({ item: null, fireCd: 0 }));
    expect(s.shield).toBe(0);
    expect(s.shieldTicks).toBe(0);
  });

  it("refuses to arm while cooling down", () => {
    const s = fire(racing({ item: "shield", fireCd: 5 }));
    expect(s.shield).toBe(0);
  });
});

describe("shield countdown", () => {
  it("stays up for the whole duration", () => {
    const s = ticks(armed(), SHIELD_TICKS - 1);
    expect(s.shield).toBe(1);
    expect(s.shieldTicks).toBe(1);
  });

  it("expires on the last tick and clears itself", () => {
    const s = ticks(armed(), SHIELD_TICKS);
    expect(s.shield).toBe(0);
    expect(s.shieldTicks).toBe(0);
  });

  it("does not leave a stale timer behind once expired", () => {
    const s = ticks(armed(), SHIELD_TICKS + 30);
    expect(s.shield).toBe(0);
    expect(s.shieldTicks).toBe(0);
  });

  it("leaves an unarmed race with no timer", () => {
    const s = ticks(racing(), 10);
    expect(s.shield).toBe(0);
    expect(s.shieldTicks).toBe(0);
  });
});

describe("shield on hit", () => {
  it("eats an incoming shot instead of the kart taking it", () => {
    const s = tick({ ...armed(), incoming: 1, hit: 0 });
    expect(s.shield).toBe(0);
    expect(s.shieldFlash).toBeGreaterThan(0);
    expect(s.hit).toBe(0);
  });

  it("lands the hit on the kart when there is no shield", () => {
    const s = tick(racing({ incoming: 1, hit: 0 }));
    expect(s.hit).toBeGreaterThan(0);
  });

  it("does not protect once the timer has run out", () => {
    const expired = ticks(armed(), SHIELD_TICKS);
    const s = tick({ ...expired, incoming: 1, hit: 0 });
    expect(s.shield).toBe(0);
    expect(s.hit).toBeGreaterThan(0);
  });
});

describe("shield reusability", () => {
  it("can be picked up and fired again after it was spent on a hit", () => {
    const spent = tick({ ...armed(), incoming: 1, hit: 0 });
    expect(spent.shield).toBe(0);
    // The crate that follows is free to take, and the cooldown has run out.
    const again = fire({ ...spent, item: "shield", fireCd: 0 });
    expect(again.shield).toBe(1);
    expect(again.shieldTicks).toBe(SHIELD_TICKS);
  });

  it("can be fired again after it expired without being hit", () => {
    const expired = ticks(armed(), SHIELD_TICKS);
    const again = fire({ ...expired, item: "shield", fireCd: 0 });
    expect(again.shield).toBe(1);
    expect(again.shieldTicks).toBe(SHIELD_TICKS);
  });

  it("restarts the timer at full length, not the remainder", () => {
    const partial = ticks(armed(), 200);
    expect(partial.shieldTicks).toBe(SHIELD_TICKS - 200);
    const again = fire({ ...partial, item: "shield", fireCd: 0 });
    expect(again.shieldTicks).toBe(SHIELD_TICKS);
  });
});

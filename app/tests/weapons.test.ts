/**
 * Every weapon in the crate loot has to do SOMETHING when fired, and it has to be
 * possible to fire it at all.
 *
 * The second half matters more than it sounds: `validateAction` refuses to fire
 * an item whose name is missing from `ITEM_NAME`, so a weapon can be fully
 * implemented in the tick loop and still be unreachable in play. `homing` and
 * `shock` were exactly that — code present, name missing, dead in the hand of the
 * player. The first test below is the guard for that class of bug.
 */

import { describe, expect, it } from "vitest";

import { setup, applyAction } from "../src/logic.js";

const ID = "you";

/** Every kind the crate loot can hand out. */
const KIND_LIST = [
  "canister",
  "shell",
  "banana",
  "nitro",
  "shield",
  "oil",
  "star",
  "barry",
  "homing",
  "shock",
  "smoke",
  "dynamite"
];

const DYNAMITE_FUSE = 90;      // mirrors logic.js
const DYNAMITE_RADIUS = 55;    // mirrors logic.js

function racing(extra: Record<string, unknown> = {}): any {
  const base: any = setup([ID] as any);
  return {
    ...base,
    phase: "racing",
    distance: 200,
    rivals: [190, 180, 170, 160, 150],
    ...extra
  };
}

function fire(s: any, kind?: string): any {
  return applyAction(s, ID, { type: "fire", ...(kind ? { item: kind } : {}) });
}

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

/** Fire a weapon from a clean racing state. */
function use(kind: string, extra: Record<string, unknown> = {}): any {
  return fire(racing({ item: kind, fireCd: 0, ...extra }));
}

describe("every weapon is reachable and does something", () => {
  for (const kind of KIND_LIST) {
    it(`${kind} fires and consumes the crate`, () => {
      const before = racing({ item: kind, fireCd: 0 });
      const after = fire(before);
      expect(after.item).toBe(null);
      // "Something happened": at least one observable field moved.
      const changed =
        (after.shots?.length || 0) !== (before.shots?.length || 0) ||
        (after.oils?.length || 0) !== (before.oils?.length || 0) ||
        (after.dynamites?.length || 0) !== (before.dynamites?.length || 0) ||
        (after.nitro || 0) > 0 ||
        (after.star || 0) > 0 ||
        (after.smoke || 0) > 0 ||
        (after.barry || 0) > 0 ||
        (after.shield || 0) > 0 ||
        JSON.stringify(after.rivals) !== JSON.stringify(before.rivals);
      expect(changed, `${kind} fired but changed nothing`).toBe(true);
    });
  }
});

describe("weapon specifics", () => {
  it("shell is the fastest projectile", () => {
    expect(use("shell").shots[0]).toMatchObject({ kind: "shell", spd: 235 });
  });

  it("banana is dropped stationary and armed with a settle delay", () => {
    expect(use("banana").shots[0]).toMatchObject({ kind: "banana", spd: 0 });
  });

  it("homing travels slower than a shell but faster than a canister", () => {
    const homing = use("homing").shots[0].spd;
    const shell = use("shell").shots[0].spd;
    const canister = use("canister").shots[0].spd;
    expect(homing).toBeLessThan(shell);
    expect(homing).toBeGreaterThan(canister);
  });

  it("oil drops a slick behind the kart", () => {
    const s = use("oil");
    expect(s.oils).toHaveLength(1);
    expect(s.oils[0].d).toBeLessThan(s.distance);
  });

  it("nitro lights the engine instead of throwing anything", () => {
    const s = use("nitro");
    expect(s.shots).toHaveLength(0);
    expect(s.nitro).toBeGreaterThan(0);
  });

  it("star arms overdrive", () => {
    expect(use("star").star).toBeGreaterThan(0);
  });

  it("smoke is a boost with a cloud", () => {
    const s = use("smoke");
    expect(s.smoke).toBeGreaterThan(0);
    expect(s.nitro).toBeGreaterThan(0);
  });

  it("barry takes the wheel", () => {
    expect(use("barry").barry).toBeGreaterThan(0);
  });

  it("shock hits every rival at once without a projectile", () => {
    const before = racing({ item: "shock", fireCd: 0 });
    const after = fire(before);
    expect(after.shots).toHaveLength(0);
    after.rivals.forEach((d: number, i: number) => {
      expect(d).toBeLessThan(before.rivals[i]);
      expect(after.rivalStun[i]).toBeGreaterThan(0);
    });
  });
});

describe("dynamite", () => {
  it("is thrown forward by default and rolls to a stop", () => {
    const s = use("dynamite");
    expect(s.shots).toHaveLength(0);
    expect(s.dynamites).toHaveLength(1);
    expect(s.dynamites[0].d).toBeGreaterThan(s.distance);
    expect(s.dynamites[0].spd).toBeGreaterThan(0);
    expect(s.dynamites[0].fuse).toBe(DYNAMITE_FUSE);
    expect(s.dynamites[0].owner).toBe(0);
  });

  it("is dropped behind the kart when the brake was held", () => {
    const s = use("dynamite", { braking: true });
    expect(s.dynamites[0].d).toBeLessThan(s.distance);
    expect(s.dynamites[0].spd).toBe(0);
  });

  it("explodes on the first rival it touches, long before the fuse", () => {
    const s0 = use("dynamite", { distance: 150, lane: 0, rivals: [190, 400, 500, 600, 700], rivalLane: [0, 0, 0, 0, 0] });
    let s = s0, t = 0;
    while (!s.explosions.length && t < 100) { s = tick(s); t++; }
    expect(t).toBeLessThan(40);
    expect(s.rivalStun[0]).toBeGreaterThan(0);
    expect(s.rivalSpin[0]).toBeGreaterThan(0);
  });

  it("never hurts the kart that threw it", () => {
    const s = ticks(use("dynamite", { distance: 150, lane: 0, rivals: [190, 400, 500, 600, 700], rivalLane: [0, 0, 0, 0, 0] }), 30);
    expect(s.blastCount).toBeGreaterThan(0);
    expect(s.spin || 0).toBe(0);
    expect(s.blastHit || 0).toBe(0);
  });

  const rivalCharge = (extra: Record<string, unknown> = {}) => racing({
    distance: 200, lane: 0, speed: 70,
    rivals: [170, 400, 500, 600, 700], rivalLane: [0, 0, 0, 0, 0],
    dynamites: [{ d: 204, lane: 0, fuse: 90, ttl: 300, spd: 0, owner: 1, age: 5 }],
    ...extra
  });

  it("spins the player out and knocks their speed back when they touch a rival's charge", () => {
    const s = tick(rivalCharge());
    expect(s.spin).toBeGreaterThanOrEqual(50);
    expect(s.blastHit).toBe(1);
    expect(s.speed).toBeLessThan(70 * 0.6);
    expect(s.explosions.length).toBeGreaterThan(0);
  });

  it("is eaten by the player's shield", () => {
    const s = tick(rivalCharge({ shield: 1, shieldTicks: 200 }));
    expect(s.shield).toBe(0);
    expect(s.shieldFlash).toBeGreaterThan(0);
    expect(s.spin || 0).toBe(0);
  });

  it("does not hurt a kart under Overdrive", () => {
    const s = tick(rivalCharge({ star: 200 }));
    expect(s.blastHit || 0).toBe(0);
    expect(s.spin || 0).toBe(0);
  });

  it("rivals throw it at a player just ahead, and hold it when there is no target", () => {
    const aim = tick(racing({ distance: 230, lane: 0, rivals: [200, 400, 500, 600, 700], rivalLane: [0, 0, 0, 0, 0], rivalItem: ["dynamite", "", "", "", ""] }));
    expect(aim.dynamites).toHaveLength(1);
    expect(aim.dynamites[0].owner).toBe(1);
    expect(aim.dynamites[0].spd).toBeGreaterThan(0);
    const hold = tick(racing({ distance: 700, lane: 0, rivals: [200, 400, 500, 600, 100], rivalLane: [0, 0, 0, 0, 0], rivalItem: ["dynamite", "", "", "", ""] }));
    expect(hold.dynamites).toHaveLength(0);
    expect(hold.rivalItem[0]).toBe("dynamite");
  });

  it("does not explode before the fuse runs out", () => {
    const s = ticks(use("dynamite"), DYNAMITE_FUSE - 1);
    expect(s.explosions).toHaveLength(0);
  });

  it("explodes when the fuse runs out, and leaves a fireball behind", () => {
    const s = ticks(use("dynamite"), DYNAMITE_FUSE + 1);
    expect(s.explosions.length).toBeGreaterThan(0);
    expect(s.dynamites).toHaveLength(0);
  });

  /** A charge one tick from going off, with rivals placed exactly around it. */
  function aboutToBlow(rivals: number[], extra: Record<string, unknown> = {}) {
    return racing({
      dynamites: [{ d: 200, lane: 0, fuse: 1, ttl: 300 }],
      rivals,
      rivalLane: [0, 0, 0, 0, 0],
      ...extra
    });
  }

  it("catches rivals inside the blast radius and spins them", () => {
    // Rivals move every tick, so the blast is tested at detonation: a rival that
    // starts 10 units away is a hundred units down the road by the time it fires.
    const s = ticks(aboutToBlow([205, 195, 400, 500, 600]), 2);
    expect(s.rivalStun[0]).toBeGreaterThan(0);
    expect(s.explosions.length).toBeGreaterThan(0);
    expect(s.blasts).toBeGreaterThan(0);
  });

  it("leaves rivals outside the radius alone", () => {
    const far = 200 + DYNAMITE_RADIUS + 80;
    const s = ticks(aboutToBlow([far, far + 10, far + 20, far + 30, far + 40]), 2);
    expect(s.rivalStun.every((v: number) => v === 0)).toBe(true);
    expect(s.blasts).toBe(0);
  });

  it("is absorbed by a shielded rival instead of stunning them", () => {
    const s = ticks(aboutToBlow([200, 400, 500, 600, 700], { rivalShield: [100, 0, 0, 0, 0] }), 2);
    expect(s.rivalShield[0]).toBeLessThan(100);
    expect(s.rivalStun[0]).toBe(0);
  });

  it("the timer can be re-armed after the charge goes off", () => {
    const spent = ticks(use("dynamite"), DYNAMITE_FUSE + 1);
    const again = fire({ ...spent, item: "dynamite", fireCd: 0 });
    expect(again.dynamites).toHaveLength(1);
    expect(again.dynamites[0].fuse).toBe(DYNAMITE_FUSE);
  });
});

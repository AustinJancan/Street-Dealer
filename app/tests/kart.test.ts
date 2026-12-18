import { describe, expect, it } from "vitest";

import { applyAction, isGameOver, setup, tunePaceFactor, validateAction, zoneAt } from "../src/logic.js";

/* The rules module is plain JS; keep the test loose on purpose. */
const started = (): any => applyAction(setup(["you"]), "you", { type: "start" });
const drive = (s: any, extra: Record<string, unknown> = {}): any =>
  applyAction(s, "you", { type: "drive", steer: 0, brake: false, drift: false, boost: false, ...extra });

describe("kart speed model", () => {
  it("tops out at a controllable speed, with boost as the way past it", () => {
    let s = started();
    for (let i = 0; i < 220; i++) s = drive(s, { throttle: 1 });
    /* Pace trimmed by the global 0.90 factor: same shape, lower ceiling. */
    expect(s.speed).toBeGreaterThan(66);
    expect(s.speed).toBeLessThan(76);
  });

  it("pushing the pad forward is clearly faster than idling", () => {
    let idle = started();
    let full = started();
    for (let i = 0; i < 600; i++) {
      idle = drive(idle, { throttle: 0.55 });
      full = drive(full, { throttle: 1 });
    }
    expect(full.distance).toBeGreaterThan(idle.distance * 1.12);
  });

  it("turbo adds speed on top of full throttle", () => {
    let s = started();
    for (let i = 0; i < 220; i++) s = drive(s, { throttle: 1 });
    const cruise = s.speed;
    let boost = { ...s, turbo: 100, hit: 0, tick: 0 };
    const from = boost.speed;
    for (let i = 0; i < 40; i++) boost = drive({ ...boost, turbo: 100, hit: 0 }, { throttle: 1, boost: true });
    expect(boost.speed).toBeGreaterThan(from + 5);
    expect(boost.speed).toBeGreaterThan(cruise);
  });

  it("rejects a throttle outside 0..1", () => {
    expect(validateAction(started(), "you", { type: "drive", steer: 0, brake: false, drift: false, boost: false, throttle: 1.4 }).ok).toBe(false);
    expect(validateAction(started(), "you", { type: "drive", steer: 0, brake: false, drift: false, boost: false, throttle: -0.1 }).ok).toBe(false);
  });

  it("crates grant a weapon, firing spends it and stuns a rival", () => {
    let s = started();
    let guard = 0;
    while (!s.item && guard < 2000) { s = drive(s, { throttle: 1 }); guard++; }
    expect(s.item).toBeTruthy();
    const fired = applyAction(s, "you", { type: "fire" }) as any;
    expect(fired.item).toBeNull();
    expect(fired.shots.length).toBeGreaterThan(0);
    let t = fired;
    for (let i = 0; i < 140; i++) t = drive(t, { throttle: 1 });
    expect(t.hits).toBeGreaterThan(0);
  });

  it("refuses to fire without a crate", () => {
    const s = started();
    expect(s.item).toBeNull();
    expect(validateAction(s, "you", { type: "fire" } as any).ok).toBe(false);
  });

  it("karts bump apart instead of passing through each other", () => {
    /* Player square behind the middle rival (index 1 runs lane 1), same lane. */
    let s: any = { ...started(), distance: 8, lane: 1, speed: 60, rivals: [60, 12, 120], rivalLane: [-4, 1, 5] };
    const rivalBefore = s.rivals[1];
    s = drive(s, { throttle: 1 });
    expect(s.bumps).toBe(1);
    /* The hit knocks the rival off its line and cost the player a little pace,
       but neither kart is stopped dead. */
    expect(Math.abs(s.rivalLane[1] - s.lane)).toBeGreaterThan(3.5);
    expect(s.rivals[1]).toBeGreaterThan(rivalBefore);
    expect(s.distance).toBeGreaterThan(8);
    expect(s.speed).toBeGreaterThan(55);
  });

  it("pays turbo for crossing a speed pad, and nothing for missing it", () => {
    /* Pad 1 is painted from 300 to 307, on the +5.5 side of the road. */
    const onPad: any = { ...started(), distance: 301.5, lane: 5.5, speed: 60, turbo: 40 };
    const crossed = drive(onPad, { throttle: 1 });
    expect(crossed.padHits).toBe(1);
    expect(crossed.turbo).toBeGreaterThan(40);
    expect(crossed.speed).toBeGreaterThan(60);

    const missed: any = { ...started(), distance: 301.5, lane: -5.5, speed: 60, turbo: 40 };
    const bad = drive(missed, { throttle: 1 });
    expect(bad.padHits || 0).toBe(0);
    expect(bad.turbo).toBeLessThanOrEqual(41);
  });

  it("a fired nitro tank lights the engine instead of throwing anything", () => {
    const armed: any = { ...started(), item: 'nitro', nitro: 0 };
    const lit = applyAction(armed, "you", { type: "fire" }) as any;
    expect(lit.item).toBeNull();
    expect(lit.nitro).toBeGreaterThan(60);
    expect(lit.shots.length).toBe(0);
    let s = lit;
    for (let i = 0; i < 20; i++) s = drive(s, { throttle: 1 });
    expect(s.speed).toBeGreaterThan(60);
    expect(s.nitro).toBeLessThan(lit.nitro);
  });

  it("the shield eats one incoming shot, then is spent", () => {
    let s: any = { ...started(), item: 'shield', shield: 0, hit: 0 };
    s = applyAction(s, "you", { type: "fire" }) as any;
    expect(s.shield).toBe(1);
    expect(s.item).toBeNull();
    expect(s.shots.length).toBe(0);

    /* Line up a rival shot: it telegraphs, then lands. */
    let armed = { ...s, rivals: [40, 60, 120], incoming: 2, hit: 0 };
    armed = drive(armed, { throttle: 1 });
    expect(armed.incoming).toBe(1);
    armed = drive(armed, { throttle: 1 });
    expect(armed.hit).toBe(0);          // the bubble took it
    expect(armed.shield).toBe(0);
    expect(armed.shieldFlash).toBeGreaterThan(0);

    /* A second shot goes through. */
    let bare = { ...armed, incoming: 2, hit: 0 };
    bare = drive(bare, { throttle: 1 });
    bare = drive(bare, { throttle: 1 });
    expect(bare.hit).toBeGreaterThan(0);
  });

  it("oil slick spins out the rival that drives over it", () => {
    /* Player on lane -4 drops the slick behind, straight into rival 0's line. */
    let s: any = { ...started(), item: 'oil', distance: 200, lane: -4, rivals: [186, 400, 500], rivalLane: [-4, 1, 5] };
    s = applyAction(s, "you", { type: "fire" }) as any;
    expect(s.oils.length).toBe(1);
    expect(s.item).toBeNull();
    expect(s.oils[0].lane).toBe(-4);

    let t = { ...s, rivals: [186, 400, 500], rivalLane: [-4, 1, 5], oilHits: 0 };
    t = drive(t, { throttle: 1 });
    expect(t.oilHits).toBe(1);
    expect(t.rivalStun[0]).toBeGreaterThan(0);
    expect(t.rivals[0]).toBeLessThan(187);
  });

  it("balance rows scale pads, nitro and warning by circuit", () => {
    /* Stage 01 is a one-star circuit, stage 06 is three stars. */
    const onTrack = (track: number, extra: Record<string, unknown> = {}): any =>
      ({ ...(started() as any), phase: "racing", track, distance: 301.5, lane: 5.5, speed: 60, turbo: 40, ...extra });
    const t1 = onTrack(0);
    const t6 = onTrack(5);
    const padDrive = { type: "drive" as const, steer: 0, brake: false, drift: false, boost: false, throttle: 1 };
    const easy = applyAction(t1, "you", padDrive) as any;
    const hard = applyAction(t6, "you", padDrive) as any;
    expect(easy.padHits).toBe(1);
    expect(hard.padHits).toBe(1);
    expect(easy.turbo).toBeGreaterThan(hard.turbo);

    const nitroEasy = applyAction(onTrack(0, { item: "nitro" }), "you", { type: "fire" }) as any;
    const nitroHard = applyAction(onTrack(5, { item: "nitro" }), "you", { type: "fire" }) as any;
    expect(nitroEasy.nitro).toBeGreaterThan(nitroHard.nitro);
  });

  it("still finishes three laps inside a normal race length", () => {
    let s = started();
    let guard = 0;
    while (!isGameOver(s).over && guard < 8000) {
      s = drive(s, { throttle: 1 });
      guard++;
    }
    expect(s.phase).toBe("finished");
    /* Budget widened when rival pace was eased: a slower field means fewer
    contact shoves that used to carry the player forward, so a clean 3-lap run
    lands nearer 50 s than 45. Still far short of a stuck race. */
    expect(s.tick).toBeLessThan(3600);
  });
});

/* Garage tuning: two axes, both a real trade rather than a bonus. */
const tuned = (tune: any): any => {
  const picked = applyAction(setup(["you"]), "you", { type: "select", track: 0, driver: 0, tune });
  return applyAction(picked, "you", { type: "start" });
};

describe("kart tuning", () => {
  it("speed trim buys top speed", () => {
    let fast = tuned({ a: 2, b: 0 });
    let nimble = tuned({ a: -2, b: 0 });
    for (let i = 0; i < 260; i++) {
      fast = drive(fast, { throttle: 1 });
      nimble = drive(nimble, { throttle: 1 });
    }
    expect(fast.speed).toBeGreaterThan(nimble.speed + 2);
  });

  it("and pays for it in steering", () => {
    let fast = tuned({ a: 2, b: 0 });
    let nimble = tuned({ a: -2, b: 0 });
    for (let i = 0; i < 30; i++) {
      fast = drive(fast, { steer: 1, throttle: 1 });
      nimble = drive(nimble, { steer: 1, throttle: 1 });
    }
    /* Steering authority was reduced for a heavier, more natural turn, so the
     absolute gap between a handling build and a speed build is smaller. */
    expect(Math.abs(nimble.lane)).toBeGreaterThan(Math.abs(fast.lane) + 0.2);
  });

  it("boost trim buys punch and spends the tank faster", () => {
    let punchy = tuned({ a: 0, b: 2 });
    let steady = tuned({ a: 0, b: -2 });
    punchy = { ...punchy, turbo: 100 };
    steady = { ...steady, turbo: 100 };
    for (let i = 0; i < 25; i++) {
      punchy = drive(punchy, { throttle: 1, boost: true });
      steady = drive(steady, { throttle: 1, boost: true });
    }
    expect(punchy.speed).toBeGreaterThan(steady.speed + 1);
    expect(punchy.turbo).toBeLessThan(steady.turbo);
  });

  it("rejects tuning outside the two-step range", () => {
    const s = setup(["you"]);
    expect(validateAction(s, "you", { type: "select", track: 0, driver: 0, tune: { a: 3, b: 0 } }).ok).toBe(false);
    expect(validateAction(s, "you", { type: "select", track: 0, driver: 0, tune: { a: 0, b: 1.5 } }).ok).toBe(false);
    expect(validateAction(s, "you", { type: "select", track: 0, driver: 0, tune: { a: 2, b: -2 } }).ok).toBe(true);
  });
});

/* Clock goals are divided by this factor, so a tuned kart faces a tighter time
   instead of an easier star. Stock must stay exactly as it shipped. */
describe("clock goals follow the kart trim", () => {
  const target = (base: number, tune: any) => Math.round((base / tunePaceFactor(tune)) * 10) / 10;

  it("a stock kart sees the base target", () => {
    expect(tunePaceFactor({ a: 0, b: 0 })).toBeCloseTo(1, 5);
    expect(target(52, { a: 0, b: 0 })).toBe(52);
  });

  it("a speed build has to beat a quicker clock", () => {
    expect(tunePaceFactor({ a: 2, b: 0 })).toBeCloseTo(1.06, 5);
    expect(target(52, { a: 2, b: 0 })).toBeLessThan(52);
  });

  it("a handling build gets the time back", () => {
    expect(tunePaceFactor({ a: -2, b: 0 })).toBeCloseTo(0.94, 5);
    expect(target(52, { a: -2, b: 0 })).toBeGreaterThan(52);
  });

  it("boost counts at half weight, and both axes compound", () => {
    expect(tunePaceFactor({ a: 0, b: 2 })).toBeCloseTo(1.1, 5);
    expect(tunePaceFactor({ a: 2, b: 2 })).toBeCloseTo(1.166, 5);
  });

  it("treats a missing tune as stock", () => {
    expect(tunePaceFactor(undefined)).toBe(1);
    expect(tunePaceFactor({})).toBe(1);
  });
});

/* Moonshot's signature stretch: low gravity floats the kart, so the wheel has
   less say, the verge stops scrubbing and the crest carries more speed. */
describe("Moonshot low gravity", () => {
  const moon = (distance: number): any => ({ ...(setup(["you"]) as any), track: 10, distance, phase: "racing" });
  const go = (s: any, extra: Record<string, unknown> = {}): any =>
    applyAction(s, "you", { type: "drive", steer: 0, brake: false, drift: false, boost: false, ...extra });

  it("is the circuit's signature section", () => {
    expect(zoneAt(10, 300)?.kind).toBe("lunar");
    expect(zoneAt(10, 800)).toBeNull();
  });

  it("steers with less authority than the same stretch in gravity", () => {
    let inside = moon(300);
    let outside = moon(800);
    for (let i = 0; i < 20; i++) {
      inside = go(inside, { steer: 1, throttle: 1 });
      outside = go(outside, { steer: 1, throttle: 1 });
    }
    expect(Math.abs(inside.lane)).toBeLessThan(Math.abs(outside.lane) * 0.8);
  });

  it("carries a little more speed over the crest", () => {
    let inside = moon(300);
    let outside = moon(800);
    for (let i = 0; i < 90; i++) {
      inside = go(inside, { throttle: 1 });
      outside = go(outside, { throttle: 1 });
    }
    expect(inside.speed).toBeGreaterThan(outside.speed + 1);
  });

  it("charges a drift more slowly when the tyres are barely down", () => {
    let inside = moon(300);
    let outside = moon(800);
    for (let i = 0; i < 20; i++) {
      inside = go(inside, { steer: 1, drift: true, throttle: 1 });
      outside = go(outside, { steer: 1, drift: true, throttle: 1 });
    }
    expect(inside.drift).toBeLessThan(outside.drift);
  });
});

/* Bullet Barry: the kart becomes the projectile — fixed pace, no steering,
   and anything it touches is knocked out. */
describe("Bullet Barry", () => {
  const racing = (): any => applyAction(setup(["you"]), "you", { type: "start" });
  const arm = (s: any): any => applyAction({ ...s, item: "barry" }, "you", { type: "fire" });
  const go = (s: any, extra: Record<string, unknown> = {}): any =>
    applyAction(s, "you", { type: "drive", steer: 0, brake: false, drift: false, boost: false, ...extra });

  it("arms a timed rocket run and spends the item", () => {
    const s = arm(racing());
    expect(s.barry).toBeGreaterThan(100);
    expect(s.item).toBe(null);
  });

  it("runs at rocket pace with the wheel overridden", () => {
    let s = arm(racing());
    for (let i = 0; i < 40; i++) s = go(s, { steer: 1, throttle: 1 });
    expect(s.speed).toBeGreaterThan(90);
    expect(Math.abs(s.lane)).toBeLessThan(2);
  });

  it("knocks a rival out on contact", () => {
    let s = arm(racing());
    /* Grid order is a game-wide concern; this test is about contact, so pin the
       distance and let the rivals sit right in front. */
    s = { ...s, distance: 0, lane: 0, rivalLane: [0, 5, -5], rivals: [2, 20, 30] };
    s = go(s, { throttle: 1 });
    expect(s.rivalStun[0]).toBeGreaterThan(0);
    expect(s.barryHits).toBeGreaterThan(0);
  });

  it("expires on its own", () => {
    let s = arm(racing());
    for (let i = 0; i < 160; i++) s = go(s, { throttle: 1 });
    expect(s.barry).toBe(0);
  });
});

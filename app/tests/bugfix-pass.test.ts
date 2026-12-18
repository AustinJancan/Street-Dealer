// @ts-nocheck
import { describe, expect, it } from "vitest";
import {
  setup, applyAction, validateAction, DIRECTIONAL_ITEMS, isDirectionalItem, KART_COUNT, KART_STEER, massOf,
} from "../src/logic.js";
import { replayTrace } from "../src/replay";
import { dailyDateKey, dailyTrackIndex, DAILY_TRACK_COUNT } from "../src/daily.js";
import clientSrc from "../src/client-entry.js?raw";
import workerSrc from "../src/worker.ts?raw";

const act = (s: any, a: any) => (validateAction(s, "you", a).ok ? applyAction(s, "you", a) : s);
const drive = (s: any, o: any = {}) => act(s, { type: "drive", steer: 0, throttle: 1, brake: false, drift: false, boost: false, ...o });

/** A started race on an empty-ish road where the player holds a given item. */
function racing(item: string | null, extra: any = {}) {
  let s: any = setup(["you"]);
  s = act(s, { type: "select", track: 0, driver: 0, kart: extra.kart ?? 0 });
  s = act(s, { type: "start" });
  return { ...s, item, ...extra };
}
const clone = (x: any) => JSON.parse(JSON.stringify(x));

const ALL_ITEMS = ["green", "canister", "shell", "banana", "nitro", "shield", "oil", "star", "barry", "homing", "shock", "smoke", "dynamite"];
const NON_DIRECTIONAL = ALL_ITEMS.filter((k) => !DIRECTIONAL_ITEMS.includes(k));

describe("throw / drop (backwards) eligibility", () => {
  it("only shells, canisters, peels and dynamite are directional", () => {
    expect([...DIRECTIONAL_ITEMS].sort()).toEqual(["banana", "canister", "dynamite", "green", "homing", "shell"].sort());
    for (const k of ["shield", "nitro", "star", "barry", "shock", "smoke", "oil"]) expect(isDirectionalItem(k)).toBe(false);
    for (const k of ["shell", "green", "banana", "dynamite", "canister", "homing"]) expect(isDirectionalItem(k)).toBe(true);
    expect(isDirectionalItem(null)).toBe(false);
  });

  it("a back-fire of a non-directional item is identical to a plain use", () => {
    for (const k of NON_DIRECTIONAL) {
      const base = racing(k);
      const plain = applyAction(base, "you", { type: "fire" });
      const back = applyAction(base, "you", { type: "fire", back: true });
      expect(plain.item, k).toBeNull();
      expect(clone(back), k).toEqual(clone(plain));
      /* ...even with the brake held (s.braking), which used to flip direction. */
      const braked = applyAction({ ...base, braking: true }, "you", { type: "fire" });
      expect(clone(braked), k).toEqual(clone({ ...plain, braking: true }));
    }
  });

  it("every directional item really does something different behind", () => {
    for (const k of DIRECTIONAL_ITEMS) {
      const base = racing(k);
      const fwd = applyAction(base, "you", { type: "fire" });
      const bwd = applyAction(base, "you", { type: "fire", back: true });
      const placed = (st: any) => (k === "dynamite" ? st.dynamites : st.shots)[0];
      expect(placed(fwd).d, k).toBeGreaterThan(base.distance);
      expect(placed(bwd).d, k).toBeLessThan(base.distance);
    }
  });

  it("the client gates the touch switch and the back-fire key on the same rule", () => {
    expect(clientSrc).toMatch(/const back = isDirectionalItem\(kind\) &&/);
    expect(clientSrc).toMatch(/hudOn && dirItem \? 'visible' : 'hidden'/);
    expect(clientSrc).toMatch(/if \(!dirItem && dropMode\) setDropMode\(false\)/);
  });
});

describe("shell backwards", () => {
  const lane0 = (s: any, rivals: number[]) => ({ ...s, rivals, rivalLane: [0, 0, 0, 0, 0] });

  it("spawns behind the kart and flies away backwards", () => {
    for (const k of ["shell", "green", "canister", "homing"]) {
      const far = { ...racing(k), rivals: [400, 400, 400, 400, 400] };
      const s = applyAction(far, "you", { type: "fire", back: true });
      const shot = s.shots[0];
      expect(shot.d, k).toBeLessThan(s.distance);
      expect(shot.spd, k).toBeLessThan(0);
      let t = s;
      const d0 = shot.d;
      for (let i = 0; i < 20; i++) t = drive(t);
      expect(t.shots[0].d, k).toBeLessThan(d0);
    }
  });

  it("hits a kart trailing in the same lane and never hurts the thrower", () => {
    let s: any = lane0(racing("shell"), [90, 60, 80, 70, 75]);
    s = { ...s, distance: 100, lane: 0 };
    s = lane0(s, [150, 150, 70, 150, 150]);   // one trailing rival, 30 behind
    s = applyAction(s, "you", { type: "fire", back: true });
    for (let i = 0; i < 40; i++) s = drive(s);
    expect(s.rivalStun[2]).toBeGreaterThan(0);
    expect(s.hits).toBeGreaterThanOrEqual(1);
    expect(s.hit).toBe(0);
    expect(s.spin || 0).toBe(0);
  });

  it("does not clip a kart sitting just ahead of the thrower", () => {
    let s: any = { ...racing("shell"), distance: 100, lane: 0 };
    s = lane0(s, [112, 300, 300, 300, 300]);  // 12 ahead, inside the old +-20 window
    s = applyAction(s, "you", { type: "fire", back: true });
    const t = drive(s);
    expect(t.rivalStun[0]).toBe(0);
  });

  it("a forward shell does not clip a kart trailing just behind", () => {
    let s: any = { ...racing("shell"), distance: 100, lane: 0 };
    s = lane0(s, [88, 300, 300, 300, 300]);   // 12 behind
    s = applyAction(s, "you", { type: "fire" });
    const t = drive(s);
    expect(t.rivalStun[0]).toBe(0);
  });

  it("a forward shell still hits a kart ahead", () => {
    let s: any = { ...racing("shell"), distance: 100, lane: 0 };
    s = lane0(s, [160, 300, 300, 300, 300]);
    s = applyAction(s, "you", { type: "fire" });
    for (let i = 0; i < 40; i++) s = drive(s);
    expect(s.rivalStun[0]).toBeGreaterThan(0);
  });

  it("a rival's own shell never hits its thrower, nor scores for the player", () => {
    let s: any = { ...racing(null), distance: 100 };
    s = lane0(s, [150, 300, 300, 300, 300]);
    s = { ...s, shots: [{ kind: "shell", d: 156, lane: 0, spd: 215, ttl: 200, age: 0, rival: 1 }] };
    const t = drive(s);
    expect(t.rivalStun[0]).toBe(0);
    expect(t.hits || 0).toBe(0);
    /* Another rival in its path is stunned but still pays the player nothing. */
    s = lane0({ ...racing(null), distance: 100 }, [150, 170, 300, 300, 300]);
    s = { ...s, shots: [{ kind: "shell", d: 156, lane: 0, spd: 215, ttl: 200, age: 0, rival: 1 }] };
    let u = s; for (let i = 0; i < 10; i++) u = drive(u);
    expect(u.rivalStun[1]).toBeGreaterThan(0);
    expect(u.hits || 0).toBe(0);
  });

  it("a back-thrown shell passes server replay (fire code 2) identically", () => {
    let s: any = setup(["you"]);
    s = act(s, { type: "select", track: 2, driver: 0, kart: 3 });
    s = act(s, { type: "start" });
    const trace: number[][] = [];
    let backFires = 0;
    while (s.phase === "racing" && s.tick < 60 * 600) {
      let fired = 0;
      if (s.item && s.tick % 40 === 0) {
        const before = s;
        s = act(s, { type: "fire", back: true });
        if (s !== before) { fired = 2; backFires++; }
      }
      const steer = +Math.max(-1, Math.min(1, -(s.lane || 0) * 0.2)).toFixed(3) || 0;
      s = drive(s, { steer });
      trace.push([steer, 1, 0, 0, 0, fired]);
    }
    expect(s.phase).toBe("finished");
    expect(backFires).toBeGreaterThan(0);
    expect(replayTrace(2, 3, trace)).toBeCloseTo(s.tick / 60, 6);
  });
});

describe("kart handling and mass", () => {
  it("select, sprint and retry carry the kart into state", () => {
    let s: any = setup(["you"]);
    expect(s.kart).toBe(0);
    s = act(s, { type: "select", track: 0, driver: 4, kart: 13 });
    expect(s.kart).toBe(13);
    expect(validateAction(s, "you", { type: "select", track: 0, driver: 0, kart: KART_COUNT }).ok).toBe(false);
    expect(validateAction(s, "you", { type: "select", track: 0, driver: 0, kart: -1 }).ok).toBe(false);
    /* older clients omit it: the pick stays */
    expect(act(s, { type: "select", track: 1, driver: 0 }).kart).toBe(13);
    expect(act(s, { type: "sprint", track: 14, kart: 14 }).kart).toBe(14);
    const r = act(act(s, { type: "start" }), { type: "retry" });
    expect(r.kart).toBe(13);
  });

  it("karts steer differently (bike sharper, board looser than stock)", () => {
    const lateral = (kart: number) => {
      let s: any = racing(null, { kart });
      for (let i = 0; i < 12; i++) s = drive(s, { steer: 1 });
      return s.lane;
    };
    const stock = lateral(0);
    expect(KART_STEER[13]).toBeGreaterThan(1);
    expect(lateral(13)).not.toBeCloseTo(stock, 3);
    expect(lateral(14)).not.toBeCloseTo(stock, 3);
    expect(lateral(14)).not.toBeCloseTo(lateral(13), 3);
    expect(lateral(5)).toBeCloseTo(stock, 6);
  });

  it("the heavy kart shoves a rival further than a stock kart (mass is wired)", () => {
    const shove = (kart: number) => {
      let s: any = racing(null, { kart, star: 300 });
      s = { ...s, distance: 100, lane: 0, rivals: [101, 300, 300, 300, 300], rivalLane: [0, 0, 0, 0, 0] };
      const before = s.rivals[0];
      const t = drive(s);
      return before - t.rivals[0];
    };
    expect(massOf(12)).toBeGreaterThan(massOf(0));
    expect(shove(12)).toBeGreaterThan(shove(0));
  });

  it("replayTrace drives the submitted kart, so each kart's lap reproduces and karts differ", () => {
    const run = (kart: number) => {
      let s: any = setup(["you"]);
      s = act(s, { type: "select", track: 1, driver: 0, kart });
      s = act(s, { type: "start" });
      const trace: number[][] = [];
      while (s.phase === "racing" && s.tick < 60 * 600) {
        const steer = +Math.max(-1, Math.min(1, Math.sin(s.tick / 25) * 0.8 - (s.lane || 0) * 0.15)).toFixed(3);
        s = drive(s, { steer });
        trace.push([steer, 1, 0, 0, 0, 0]);
      }
      return { time: s.tick / 60, trace, phase: s.phase };
    };
    const times: number[] = [];
    for (const kart of [0, 13, 14]) {
      const r = run(kart);
      expect(r.phase).toBe("finished");
      expect(replayTrace(1, kart, r.trace)).toBeCloseTo(r.time, 6);
      times.push(r.time);
    }
    /* The same inputs replayed as kart 0 would not land on the other karts' times. */
    const r13 = run(13);
    expect(replayTrace(1, 0, r13.trace)).not.toBeCloseTo(r13.time, 3);
    /* An unknown kart replays as the default one instead of throwing. */
    expect(replayTrace(1, 99, run(0).trace)).toBeCloseTo(times[0]!, 6);
  });

  it("the client sends the kart with every select", () => {
    const selects = clientSrc.match(/type: 'select'[^}]*}/g) || [];
    expect(selects.length).toBeGreaterThanOrEqual(4);
    for (const m of selects) expect(m).toContain("kart: kartPick");
  });
});

describe("daily board config", () => {
  it("is the Los Angeles date, over all 20 tracks, with any kart", () => {
    expect(DAILY_TRACK_COUNT).toBe(20);
    expect(dailyDateKey(new Date("2026-12-12T07:59:00Z"))).toBe("2026-12-11");
    const seen = new Set<number>();
    for (let d = 1; d <= 30; d++) seen.add(dailyTrackIndex("2026-12-" + String(d).padStart(2, "0"), DAILY_TRACK_COUNT));
    expect(seen.size).toBe(20);
    expect([...seen].every((t) => t >= 0 && t < 20)).toBe(true);
  });

  it("the worker derives the day and track from daily.js, with no kart lock", () => {
    expect(workerSrc).toMatch(/dailyTrackIndex\(day, DAILY_TRACK_COUNT\)/);
    expect(workerSrc).toMatch(/const today = dailyDateKey\(\)/);
    /* the daily routes no longer read the UTC date (the share-event counter may) */
    const dailyBlock = workerSrc.slice(workerSrc.indexOf("async function dailyRoutes"), workerSrc.indexOf("/api/daily/submit"));
    expect(dailyBlock).not.toMatch(/toISOString/);
    expect(workerSrc).not.toMatch(/cfg\.kart/);
    expect(workerSrc).not.toMatch(/% 12|% 11/);
  });

  it("the client submits the daily with the same key/track rule, in any kart", () => {
    expect(clientSrc).toMatch(/dailyTrackIndex\(today, DAILY_TRACK_COUNT\)/);
    expect(clientSrc).toMatch(/const today = dailyRun \? dailyRun\.key : dailyDateKey\(\)/);
    expect(clientSrc).not.toMatch(/dailyConfigFor/);
    expect(clientSrc).not.toMatch(/payload\.kart === cfg\.kart/);
  });
});

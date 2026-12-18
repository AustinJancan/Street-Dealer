// @ts-nocheck
import { describe, expect, it } from "vitest";
import { applyAction, setup, validateAction, trackFeatures, hazardLane, launchFromCountdown, shortcutAt, ROCKET_TICKS, BOG_TICKS, AIR_TICKS } from "../src/logic.js";
import { replayTrace } from "../src/replay";
import { DAILY_TRACK_COUNT, dailyTrackIndex } from "../src/daily.js";
import { ROUTES } from "../src/route.js";

const act = (s: any, a: any) => (validateAction(s, "you", a).ok ? applyAction(s, "you", a) : s);
const drive = (s: any, x: any = {}) => act(s, { type: "drive", steer: 0, throttle: 1, brake: false, drift: false, boost: false, ...x });
function grid(track = 0, launch?: number) {
  let s: any = setup(["you"]);
  s = act(s, { type: "select", track, driver: 0, tune: { a: 0, b: 0 }, difficulty: 1 });
  return act(s, launch === undefined ? { type: "start" } : { type: "start", launch });
}
const racing = (track: number, x: any = {}) => ({ ...grid(track), rivals: [5000, 5100, 5200, 5300, 5400], tick: 500, ...x });

function clientRun(track: number, launch = 0) {
  let s: any = grid(track, launch);
  const trace: number[][] = [];
  while (s.phase === "racing" && s.tick < 60 * 600) {
    const steer = +Math.max(-1, Math.min(1, -(s.lane || 0) * 0.2)).toFixed(3) || 0;
    const drift = s.air > 0 && s.air < AIR_TICKS - 4 ? 1 : 0;
    s = drive(s, { steer, drift: !!drift });
    trace.push([steer, 1, 0, drift, 0, 0]);
  }
  return { s, trace, time: s.tick / 60 };
}

describe("round 19: rocket start", () => {
  it("maps countdown timing to rocket / bog / normal", () => {
    expect(launchFromCountdown(-300, true)).toBe(1);
    expect(launchFromCountdown(-2400, true)).toBe(2);
    expect(launchFromCountdown(-1000, true)).toBe(0);
    expect(launchFromCountdown(-300, false)).toBe(0);
    expect(launchFromCountdown(NaN, true)).toBe(0);
  });
  it("rocket beats normal beats bog off the line", () => {
    const run = (l?: number) => { let s: any = grid(0, l); for (let i = 0; i < 90; i++) s = drive(s); return s; };
    const r = grid(0, 1), b = grid(0, 2);
    expect(r.rocket).toBe(ROCKET_TICKS);
    expect(b.bog).toBe(BOG_TICKS);
    let bs: any = b; for (let i = 0; i < 20; i++) bs = drive(bs);
    expect(bs.speed).toBeLessThan(6);
    expect(run(1).distance).toBeGreaterThan(run().distance + 3);
    expect(run().distance).toBeGreaterThan(run(2).distance + 3);
  });
  it("rejects a bogus launch value", () => {
    let s: any = setup(["you"]);
    expect(validateAction(s, "you", { type: "start", launch: 7 }).ok).toBe(false);
  });
  it("replayTrace stays in sync with the launch", () => {
    for (const l of [0, 1, 2]) {
      const run = clientRun(3, l);
      expect(run.s.phase).toBe("finished");
      expect(replayTrace(3, 0, run.trace, { a: 0, b: 0 }, 1, l)).toBeCloseTo(run.time, 6);
    }
    const rocket = clientRun(3, 1);
    expect(replayTrace(3, 0, rocket.trace, { a: 0, b: 0 }, 1, 0)).not.toBeCloseTo(rocket.time, 6);
  });
});

describe("round 19: ramps and air tricks", () => {
  it("every track has themed ramps, and a ramp launches the kart", () => {
    for (let t = 0; t < 16; t++) expect(trackFeatures(t).ramps.length).toBeGreaterThanOrEqual(2);
    const r = trackFeatures(2).ramps[0];
    let s: any = racing(2, { distance: r.d - 0.5, speed: 70, lane: 0 });
    s = drive(s);
    expect(s.air).toBe(AIR_TICKS);
    expect(s.jumps).toBe(1);
  });
  it("a mid-air drift tap is a trick that pays a landing boost", () => {
    const r = trackFeatures(2).ramps[0];
    const fly = (trick: boolean) => {
      let s: any = drive(racing(2, { distance: r.d - 0.5, speed: 70, lane: 0 }));
      for (let i = 0; i < AIR_TICKS + 30; i++) s = drive(s, { drift: trick && i === 5 });
      return s;
    };
    const t = fly(true), n = fly(false);
    expect(t.tricks).toBe(1);
    expect(t.landings).toBe(1);
    expect(n.tricks || 0).toBe(0);
    expect(t.speed).toBeGreaterThan(n.speed + 3);
    expect(t.distance).toBeGreaterThan(n.distance);
  });
});

describe("round 19: chevrons, shortcuts and hazards", () => {
  it("a chevron pad on the outside line gives a boost", () => {
    const c = trackFeatures(4).chevrons[0];
    let s: any = racing(4, { distance: c.d - 0.5, speed: 70, lane: c.lane });
    s = drive(s, { steer: 0 });
    s = drive(s, { steer: 0 });
    expect(s.chevHits).toBe(1);
    expect(s.chevBoost).toBeGreaterThan(0);
  });
  it("a boosted shortcut cut skips the off-road penalty and gains ground", () => {
    const sc = trackFeatures(1).shortcut;
    const run = (boost: boolean) => { let s: any = racing(1, { distance: sc.from + 2, speed: 80, lane: sc.side * 11.6, turbo: 100 }); for (let i = 0; i < 40; i++) s = drive(s, { boost, steer: 0 }); return s; };
    expect(shortcutAt(1, sc.from + 10)).toBeTruthy();
    const b = run(true), n = run(false);
    expect(b.cutTicks).toBeGreaterThan(10);
    expect(b.distance).toBeGreaterThan(n.distance + 5);
  });
  it("a moving signature hazard hits the kart (and Overdrive ignores it)", () => {
    const t = 2, h = trackFeatures(t).hazards[0];
    const lane = hazardLane(t, 0, 501);
    let s: any = drive(racing(t, { distance: h.d - 1, speed: 60, lane }), { steer: 0 });
    expect(s.hazardHits).toBe(1);
    expect(s.hit).toBeGreaterThan(0);
    let st: any = drive(racing(t, { distance: h.d - 1, speed: 60, lane, star: 100 }), { steer: 0 });
    expect(st.hazardHits || 0).toBe(0);
  });
  it("an ice patch slides the kart sideways", () => {
    const h = trackFeatures(0).hazards[0];
    let s: any = drive(racing(0, { distance: h.d - 1, speed: 60, lane: h.lane + 0.5 }), { steer: 0 });
    expect(s.slide).toBeGreaterThan(0);
    const l0 = s.lane; for (let i = 0; i < 10; i++) s = drive(s, { steer: 0 });
    expect(Math.abs(s.lane - l0)).toBeGreaterThan(0.5);
  });
  it("hazards are deterministic", () => {
    expect(hazardLane(12, 1, 777)).toBe(hazardLane(12, 1, 777));
    expect(JSON.stringify(trackFeatures(9))).toBe(JSON.stringify(trackFeatures(9)));
  });
});

describe("round 21: roster is 20 tracks (Cosmic Rainbow Skyway removed)", () => {
  it("every track 0-19 finishes three laps and replays; 20 is rejected", () => {
    for (let t = 0; t < 20; t++) {
      const run = clientRun(t);
      expect(run.s.phase).toBe("finished");
      expect(run.s.laps).toBe(3);
      expect(run.s.jumps).toBeGreaterThanOrEqual(4);
      expect(replayTrace(t, 0, run.trace)).toBeCloseTo(run.time, 6);
    }
    let s: any = setup(["you"]);
    expect(validateAction(s, "you", { type: "select", track: 20, driver: 0 }).ok).toBe(false);
    expect(validateAction(s, "you", { type: "sprint", track: 20 }).ok).toBe(false);
    expect(validateAction(s, "you", { type: "select", track: 19, driver: 0 }).ok).toBe(true);
  });
  it("routes, daily rotation and hazards cover exactly 20 tracks", () => {
    expect(ROUTES.length).toBe(20);
    expect(DAILY_TRACK_COUNT).toBe(20);
    const seen = new Set<number>();
    for (let i = 0; i < 20; i++) seen.add(dailyTrackIndex("2026-12-" + String(1 + i).padStart(2, "0")));
    expect(seen.size).toBe(20);
    expect([...seen].every((t) => t >= 0 && t <= 19)).toBe(true);
    for (const d of ["2026-12-12", "2026-12-13", "2026-12-14"]) expect(dailyTrackIndex(d)).toBeLessThanOrEqual(19);
    expect(trackFeatures(20).hazards[0].kind).toBe(trackFeatures(19).hazards[0].kind);
  });
});

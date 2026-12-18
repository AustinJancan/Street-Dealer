import { describe, expect, it } from "vitest";
import { applyAction, setup, validateAction } from "../src/logic.js";
import { replayTrace } from "../src/replay";

const act = (s: any, a: any) => (validateAction(s, "you", a).ok ? applyAction(s, "you", a) : s);

/* Mirrors the client loop: the trace is cleared before the first drive, a fire
   is applied before that tick's drive and marked in the sixth column. */
function clientRun(track: number, { difficulty = 1, fireEvery = 0, tune = { a: 0, b: 0 } } = {}) {
  let s: any = setup(["you"]);
  s = act(s, { type: "select", track, driver: 11, tune, difficulty });
  s = act(s, { type: "start" });
  const trace: number[][] = [];
  let fires = 0;
  while (s.phase === "racing" && s.tick < 60 * 600) {
    if (s.tick === 0) trace.length = 0;
    let fired = 0;
    if (fireEvery && s.item && s.tick % fireEvery === 0) {
      const before = s;
      s = act(s, { type: "fire" });
      if (s !== before) { fired = 1; fires++; }
    }
    /* The client drives with the same 3-decimal steer it records. */
    const steer = +Math.max(-1, Math.min(1, -(s.lane || 0) * 0.2)).toFixed(3) || 0;
    s = act(s, { type: "drive", steer, throttle: 1, brake: false, drift: false, boost: false });
    trace.push([+steer.toFixed(3), 1, 0, 0, 0, fired]);
  }
  return { time: s.tick / 60, phase: s.phase, trace, fires };
}

describe("lap replay", () => {
  it("re-drives a plain lap to the exact time", () => {
    const run = clientRun(0);
    expect(run.phase).toBe("finished");
    expect(replayTrace(0, 0, run.trace)).toBeCloseTo(run.time, 6);
  });

  it("accepts the old five-column rows", () => {
    const run = clientRun(1);
    expect(replayTrace(1, 0, run.trace.map((r) => r.slice(0, 5)))).toBeCloseTo(run.time, 6);
  });

  it("replays item fires and the difficulty", () => {
    for (const difficulty of [0, 1, 2]) {
      const run = clientRun(4, { difficulty, fireEvery: 30, tune: { a: 1, b: -1 } });
      expect(run.fires).toBeGreaterThan(0);
      expect(replayTrace(4, 0, run.trace, { a: 1, b: -1 }, difficulty)).toBeCloseTo(run.time, 6);
    }
  });

  it("replays both the 5- and 6-column formats on every track", () => {
    for (const track of [0, 1, 2, 3, 4]) {
      const run = clientRun(track);
      expect(replayTrace(track, 0, run.trace)).toBeCloseTo(run.time, 6);
      expect(replayTrace(track, 0, run.trace.map((r) => r.slice(0, 5)))).toBeCloseTo(run.time, 6);
    }
  });

  it("replays brake-held back fires (code 2)", () => {
    let s: any = setup(["you"]);
    s = act(s, { type: "select", track: 2, driver: 0, tune: { a: 0, b: 0 }, difficulty: 1 });
    s = act(s, { type: "start" });
    const trace: number[][] = [];
    let backs = 0;
    while (s.phase === "racing" && s.tick < 60 * 600) {
      const brake = s.tick % 200 < 25;
      let fired = 0;
      if (brake && s.item) {
        const before = s;
        s = act(s, { type: "fire", back: true });
        if (s !== before) { fired = 2; backs++; }
      }
      const steer = +Math.max(-1, Math.min(1, -(s.lane || 0) * 0.2)).toFixed(3) || 0;
      s = act(s, { type: "drive", steer, throttle: 0.55, brake, drift: false, boost: false });
      trace.push([steer, 0.55, brake ? 1 : 0, 0, 0, fired]);
    }
    expect(s.phase).toBe("finished");
    expect(backs).toBeGreaterThan(0);
    expect(replayTrace(2, 0, trace)).toBeCloseTo(s.tick / 60, 6);
  });

  it("brake slows the kart", () => {
    const go = (brake: boolean) => {
      let s: any = setup(["you"]);
      s = act(s, { type: "select", track: 0, driver: 0, tune: { a: 0, b: 0 }, difficulty: 1 });
      s = act(s, { type: "start" });
      for (let i = 0; i < 400; i++) s = act(s, { type: "drive", steer: 0, throttle: 0.9, brake: i > 300 && brake, drift: false, boost: false });
      return s.speed;
    };
    expect(go(true)).toBeLessThan(go(false) - 5);
  });

  it("rejects a trace missing its first input (the old tick-1 clear)", () => {
    const run = clientRun(0);
    expect(replayTrace(0, 0, run.trace.slice(1))).toBeNull();
  });

  it("rejects fires the rules would not allow", () => {
    const run = clientRun(0);
    const forged = run.trace.map((r, i) => (i === 5 ? [...r.slice(0, 5), 1] : r));
    expect(replayTrace(0, 0, forged)).toBeNull();
    const bad = run.trace.map((r, i) => (i === 5 ? [...r.slice(0, 5), 2] : r));
    expect(replayTrace(0, 0, bad)).toBeNull();
  });
});

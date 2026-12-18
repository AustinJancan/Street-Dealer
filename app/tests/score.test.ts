import { describe, expect, it } from "vitest";

import { applyAction, setup } from "../src/logic.js";

const started = (): any => applyAction(setup(["you"]), "you", { type: "start" });
const drive = (s: any, extra: Record<string, unknown> = {}): any =>
  applyAction(s, "you", { type: "drive", steer: 0, brake: false, drift: false, boost: false, ...extra });

describe("drift scoring", () => {
  it("banks points while sliding and only pays out when you straighten", () => {
    let s = started();
    for (let i = 0; i < 220; i++) s = drive(s, { throttle: 1 });
    const before = s.score;

    for (let i = 0; i < 24; i++) s = drive(s, { throttle: 1, steer: 0.7, drift: true });
    expect(s.driftBank).toBeGreaterThan(1);
    expect(s.score).toBe(before);

    for (let i = 0; i < 3; i++) s = drive(s, { throttle: 1 });
    expect(s.score).toBeGreaterThan(before);
    expect(s.combo).toBeGreaterThan(1);
    expect(s.driftBank).toBe(0);
  });

  it("keeps the multiplier ranked and remembers the best one", () => {
    let s = started();
    for (let i = 0; i < 220; i++) s = drive(s, { throttle: 1 });
    for (let n = 0; n < 3; n++) {
      for (let i = 0; i < 20; i++) s = drive(s, { throttle: 1, steer: 0.6, drift: true });
      for (let i = 0; i < 4; i++) s = drive(s, { throttle: 1 });
    }
    expect(s.combo).toBeGreaterThanOrEqual(1);
    expect(s.combo).toBeLessThanOrEqual(8);
    expect(s.bestCombo).toBeGreaterThanOrEqual(s.combo);
  });

  it("starts a fresh run at zero bank and a neutral multiplier", () => {
    const s: any = setup(["you"]);
    expect(s.score).toBe(0);
    expect(s.combo).toBe(1);
    expect(s.driftBank).toBe(0);
  });
});

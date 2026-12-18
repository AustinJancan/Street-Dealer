import { describe, it, expect } from "vitest";
import { driftTierOf, DRIFT_TIERS, DRIFT_PUSH, DRIFT_FRAMES } from "../src/logic.js";

describe("MK64 drift tiers", () => {
  it("maps charge to blue / orange / purple tiers", () => {
    const [t1, t2, t3] = DRIFT_TIERS;
    expect(driftTierOf(0)).toBe(0);
    expect(driftTierOf(t1 - 0.1)).toBe(0);
    expect(driftTierOf(t1)).toBe(1);
    expect(driftTierOf(t2)).toBe(2);
    expect(driftTierOf(t3)).toBe(3);
    expect(driftTierOf(100)).toBe(3);
  });
  it("pays a longer, harder mini-turbo for each higher tier", () => {
    const [p1, p2, p3] = DRIFT_PUSH;
    const [f1, f2, f3] = DRIFT_FRAMES;
    expect(p2).toBeGreaterThan(p1);
    expect(p3).toBeGreaterThan(p2);
    expect(f2).toBeGreaterThan(f1);
    expect(f3).toBeGreaterThan(f2);
  });
});

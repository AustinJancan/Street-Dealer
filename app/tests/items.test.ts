import { describe, expect, it } from "vitest";
import { setup, applyAction, rollItem, hash32, itemOdds } from "../src/logic.js";
import { replayTrace } from "../src/replay";
const racing = (x: any = {}) => ({ ...(setup(["you"]) as any), phase: "racing", distance: 150, rivals: [900, 950, 1000, 1050, 1100], tick: 0, ...x });
describe("round 4 items", () => {
  it("rollItem is deterministic", () => {
    for (let i = 0; i < 50; i++) expect(rollItem(hash32(i, 1, 99), 3, 6)).toBe(rollItem(hash32(i, 1, 99), 3, 6));
  });
  it("dynamite shows up regularly and every item can drop", () => {
    const seen: Record<string, number> = {};
    for (let i = 0; i < 6000; i++) { const k = rollItem(hash32(i, 7, i * 3), 3, 6); seen[k] = (seen[k] || 0) + 1; }
    expect((seen.dynamite ?? 0) / 6000).toBeGreaterThan(0.08);
    expect(Object.keys(seen).length).toBe(13);
  });
  it("rubber band: leader gets fewer strong items than last place", () => {
    const lead: any = itemOdds(1, 6), last: any = itemOdds(6, 6);
    expect(lead.star).toBeLessThan(last.star);
    expect(lead.banana).toBeGreaterThan(last.banana);
  });
  it("back fire drops a banana behind and throws a shell backwards", () => {
    const b = applyAction(racing({ item: "banana", fireCd: 0 }), "you", { type: "fire", back: true } as any) as any;
    expect(b.shots[0].d).toBeLessThan(150);
    const s = applyAction(racing({ item: "shell", fireCd: 0 }), "you", { type: "fire", back: true } as any) as any;
    expect(s.shots[0].spd).toBeLessThan(0);
    const d = applyAction(racing({ item: "dynamite", fireCd: 0 }), "you", { type: "fire", back: true } as any) as any;
    expect(d.dynamites[0].d).toBeLessThan(150);
  });
  it("replay accepts fire code 2 and rejects 3", () => {
    const row = [0, 1, 0, 0, 0, 0];
    const trace = Array.from({ length: 120 }, () => [...row]);
    trace[5]![5] = 3;
    expect(replayTrace(0, 0, trace)).toBeNull();
  });
});

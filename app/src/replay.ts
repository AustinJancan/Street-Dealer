/* Server-side lap verification: re-drive a submitted input trace through the
   shared rules module. Kept out of worker.ts so it can be unit tested. */
import { applyAction, setup, validateAction, KART_COUNT } from "./logic";

/** Replay a run's inputs and return the finish time in seconds, or null.
 *
 * Each row is [steer, throttle, brake, drift, boost, fire?]. The optional sixth
 * column marks an item fired just before that tick's drive; the fire still has
 * to pass the rules (an item held, no cooldown) or the whole run is rejected.
 * The difficulty is replayed too, since it changes how the rivals move. The kart
 * is replayed as well: handling (steer/grip) and collision mass are per kart, so a
 * run driven in one kart only reproduces on the server in that same kart. */
export function replayTrace(track: number, kart: number, trace: number[][], tune: any = { a: 0, b: 0 }, difficulty: any = 1, launch: any = 0): number | null {
  if (!Array.isArray(trace) || trace.length < 60 || trace.length > 60 * 600) return null;
  const tier = Number.isInteger(difficulty) ? Math.max(0, Math.min(2, difficulty)) : 1;
  /* An unknown kart falls back to kart 0, the same as the client's default. */
  const k = Number.isInteger(kart) && kart >= 0 && kart < KART_COUNT ? kart : 0;
  let s: any = setup(["you"]);
  s = applyAction(s, "you", { type: "select", track, driver: 0, kart: k, tune: { a: Number(tune?.a) || 0, b: Number(tune?.b) || 0 }, difficulty: tier });
  /* Round 19: the countdown launch (0 normal, 1 rocket, 2 bog) is replayed too. */
  const L = launch === 1 || launch === 2 ? launch : 0;
  s = applyAction(s, "you", L ? { type: "start", launch: L } : { type: "start" });
  for (const row of trace) {
    if (!Array.isArray(row) || row.length < 5 || row.length > 6) return null;
    const [steer, throttle, brake, drift, boost] = row;
    const fire = row.length > 5 ? row[5] : 0;
    if (![steer, throttle, brake, drift, boost].every((v) => typeof v === "number" && Math.abs(v) <= 1)) return null;
    /* 1 = fire forward, 2 = fire/drop behind (round 4). */
    if (fire !== 0 && fire !== 1 && fire !== 2) return null;
    if (fire === 1 || fire === 2) {
      const act = fire === 2 ? { type: "fire", back: true } : { type: "fire" };
      if (!validateAction(s, "you", act).ok) return null;
      s = applyAction(s, "you", act);
    }
    s = applyAction(s, "you", {
      type: "drive", steer, throttle, brake: !!brake, drift: !!drift, boost: !!boost,
    });
    if (s.phase === "finished") break;
  }
  return s.phase === "finished" ? s.tick / 60 : null;
}

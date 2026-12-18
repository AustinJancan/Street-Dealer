/* Daily Track Challenge helpers — PURE and shared (client + vitest).
 * Everyone gets the same circuit on the same calendar day: the date key is the
 * America/Los_Angeles day, and the track is that day's ordinal modulo the
 * number of circuits, so the whole roster cycles evenly. No clock reads happen
 * here except as an explicit default argument, which keeps tests deterministic.
 */
export const DAILY_TZ = 'America/Los_Angeles';
export const DAILY_TRACK_COUNT = 20;
export const DAILY_STORAGE_PREFIX = 'sd_daily_best_';
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/* YYYY-MM-DD for the given instant in the daily time zone. */
export function dailyDateKey(now = new Date(), tz = DAILY_TZ) {
  const parts = new Intl.DateTimeFormat('en-US', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(now);
  const get = t => (parts.find(p => p.type === t) || {}).value;
  return get('year') + '-' + get('month') + '-' + get('day');
}

export function isValidDateKey(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/* Whole days since 1970-01-01 for a YYYY-MM-DD key. */
export function dayOrdinal(key) {
  if (!isValidDateKey(key)) throw new Error('bad date key: ' + key);
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

/* Track of the day: consecutive days walk consecutive circuits, so every circuit
   comes round exactly once per cycle and the same day always gives the same one. */
export function dailyTrackIndex(key, trackCount = DAILY_TRACK_COUNT) {
  const n = Math.max(1, Math.floor(trackCount) || DAILY_TRACK_COUNT);
  // Preserve the active Dec 14 challenge (Rainline, index 11) across the rollout.
  const offset=n===16||n===20 ? 10 : 0;
  return (((dayOrdinal(key)+offset) % n) + n) % n;
}

export function dailyStorageKey(key) { return DAILY_STORAGE_PREFIX + key; }

/* "DEC 12" */
export function dailyBadgeDate(key) {
  if (!isValidDateKey(key)) return '';
  const [, m, d] = key.split('-').map(Number);
  return MONTHS[m - 1] + ' ' + d;
}

/* Stored record: {time, lap, driver, track, score, place}. Anything unreadable is "no time yet". */
export function parseDailyBest(raw) {
  if (!raw) return null;
  try {
    const v = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!v || !Number.isFinite(Number(v.time)) || Number(v.time) <= 0) return null;
    return {
      time: Number(v.time),
      lap: Number.isFinite(Number(v.lap)) && Number(v.lap) > 0 ? Number(v.lap) : null,
      driver: String(v.driver || ''),
      track: Number.isFinite(Number(v.track)) ? Number(v.track) : null,
      score: Number.isFinite(Number(v.score)) ? Number(v.score) : 0,
      place: Number.isFinite(Number(v.place)) ? Number(v.place) : null
    };
  } catch (err) { return null; }
}

/* A finish beats today's record only if it is strictly faster (or there is none). */
export function isNewDailyBest(prev, time) {
  if (!Number.isFinite(time) || time <= 0) return false;
  return !prev || time < prev.time;
}

/* Fold a finished run into today's record. The record keeps the fastest finish
   (with its driver, score and place) and, separately, the fastest single lap ever
   seen today — a slower race can still contain the day's quickest lap. */
export function mergeDailyBest(prev, run) {
  const time = Number(run.time);
  const lap = Number.isFinite(run.lap) && run.lap > 0 ? run.lap : null;
  const bestLap = [prev && prev.lap, lap].filter(v => Number.isFinite(v) && v > 0);
  const lapMin = bestLap.length ? Math.min(...bestLap) : null;
  if (isNewDailyBest(prev, time)) {
    return {time, lap: lapMin, driver: run.driver || '', track: run.track, score: run.score || 0, place: run.place || null};
  }
  return prev ? {...prev, lap: lapMin} : null;
}

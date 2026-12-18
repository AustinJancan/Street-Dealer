// @ts-nocheck
import {describe, expect, it} from 'vitest';
import {
  dailyDateKey, dailyTrackIndex, dayOrdinal, isValidDateKey, dailyStorageKey, dailyBadgeDate,
  parseDailyBest, isNewDailyBest, mergeDailyBest, DAILY_TRACK_COUNT
} from '../src/daily.js';
import {placeLabel, formatClock, buildCaption, cardFileName, modeBadgeText, SHARE_URL} from '../src/share-card.js';

describe('daily date key', () => {
  it('uses the Los Angeles calendar day', () => {
    // 2026-12-12 07:59Z is still Dec 11 in LA (UTC-8); 08:00Z is Dec 12.
    expect(dailyDateKey(new Date('2026-12-12T07:59:00Z'))).toBe('2026-12-11');
    expect(dailyDateKey(new Date('2026-12-12T08:00:00Z'))).toBe('2026-12-12');
    expect(dailyDateKey(new Date('2026-12-12T18:35:00Z'))).toBe('2026-12-12');
  });
  it('honours DST (UTC-7 in summer)', () => {
    expect(dailyDateKey(new Date('2026-07-01T06:59:00Z'))).toBe('2026-06-30');
    expect(dailyDateKey(new Date('2026-07-01T07:00:00Z'))).toBe('2026-07-01');
  });
  it('accepts an explicit time zone', () => {
    expect(dailyDateKey(new Date('2026-12-12T23:30:00Z'), 'UTC')).toBe('2026-12-12');
  });
  it('validates keys', () => {
    expect(isValidDateKey('2026-12-12')).toBe(true);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('12/12/2026')).toBe(false);
    expect(isValidDateKey(null)).toBe(false);
    expect(() => dayOrdinal('nope')).toThrow();
  });
  it('builds storage keys and badge dates', () => {
    expect(dailyStorageKey('2026-12-12')).toBe('sd_daily_best_2026-12-12');
    expect(dailyBadgeDate('2026-12-12')).toBe('DEC 12');
    expect(dailyBadgeDate('2027-01-05')).toBe('JAN 5');
    expect(dailyBadgeDate('junk')).toBe('');
  });
});

describe('daily track picker', () => {
  it('is deterministic for a given day', () => {
    expect(dailyTrackIndex('2026-12-12')).toBe(dailyTrackIndex('2026-12-12'));
  });
  it('always lands inside the 20-track roster', () => {
    for (let i = 0; i < 800; i++) {
      const key = dailyDateKey(new Date(Date.UTC(2026, 0, 1) + i * 86400000), 'UTC');
      const t = dailyTrackIndex(key);
      expect(Number.isInteger(t)).toBe(true);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThan(DAILY_TRACK_COUNT);
    }
  });
  it('walks consecutive tracks day by day and wraps 19 -> 0', () => {
    const start = Date.UTC(2026, 11, 1);
    let prev = null;
    for (let i = 0; i < 45; i++) {
      const t = dailyTrackIndex(dailyDateKey(new Date(start + i * 86400000), 'UTC'));
      if (prev !== null) expect(t).toBe((prev + 1) % DAILY_TRACK_COUNT);
      prev = t;
    }
  });
  it('covers every track exactly once per 20-day cycle', () => {
    const seen = new Set();
    for (let i = 0; i < DAILY_TRACK_COUNT; i++) seen.add(dailyTrackIndex(dailyDateKey(new Date(Date.UTC(2026, 11, 12) + i * 86400000), 'UTC')));
    expect(seen.size).toBe(20);
  });
  it('is stable across month and year boundaries and for other roster sizes', () => {
    expect(dailyTrackIndex('2027-01-01')).toBe((dailyTrackIndex('2026-12-31') + 1) % DAILY_TRACK_COUNT);
    expect(dailyTrackIndex('2026-12-12', 12)).toBeLessThan(12);
    expect(dailyTrackIndex('2026-12-12', 1)).toBe(0);
    expect(dailyTrackIndex('1969-12-31')).toBeGreaterThanOrEqual(0);
  });
});

describe('daily best record', () => {
  it('parses stored JSON and rejects junk', () => {
    expect(parseDailyBest(null)).toBeNull();
    expect(parseDailyBest('not json')).toBeNull();
    expect(parseDailyBest('{"time":0}')).toBeNull();
    expect(parseDailyBest('{"time":83.4,"lap":27.1,"driver":"Vex","track":3,"score":900,"place":1}'))
      .toEqual({time: 83.4, lap: 27.1, driver: 'Vex', track: 3, score: 900, place: 1});
  });
  it('flags only strictly faster finishes', () => {
    expect(isNewDailyBest(null, 90)).toBe(true);
    expect(isNewDailyBest({time: 90}, 89.99)).toBe(true);
    expect(isNewDailyBest({time: 90}, 90)).toBe(false);
    expect(isNewDailyBest({time: 90}, 95)).toBe(false);
    expect(isNewDailyBest(null, NaN)).toBe(false);
  });
  it('merges: keeps the fastest finish and the fastest lap separately', () => {
    const a = mergeDailyBest(null, {time: 90, lap: 30, driver: 'Vex', track: 2, score: 500, place: 2});
    expect(a).toEqual({time: 90, lap: 30, driver: 'Vex', track: 2, score: 500, place: 2});
    const b = mergeDailyBest(a, {time: 95, lap: 28, driver: 'Trip', track: 2, score: 700, place: 1});
    expect(b.time).toBe(90); expect(b.driver).toBe('Vex'); expect(b.lap).toBe(28);
    const c = mergeDailyBest(b, {time: 85, lap: null, driver: 'Nova', track: 2, score: 100, place: 1});
    expect(c.time).toBe(85); expect(c.driver).toBe('Nova'); expect(c.lap).toBe(28);
  });
});

describe('share card copy', () => {
  it('labels places', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(placeLabel)).toEqual(['1ST', '2ND', '3RD', '4TH', '11TH', '12TH', '13TH', '21ST', '22ND']);
  });
  it('formats clocks like the HUD', () => {
    expect(formatClock(83.456)).toBe('1:23.46');
    expect(formatClock(9.5)).toBe('0:09.50');
    expect(formatClock(-1)).toBe('--:--.--');
  });
  it('builds badges, captions and filenames', () => {
    const d = {daily: true, dateLabel: 'DEC 12', track: 'Frostbite Pass', place: 1, time: 83.4, newBest: true};
    expect(modeBadgeText(d)).toBe('DAILY TRACK CHALLENGE \u00b7 DEC 12');
    expect(modeBadgeText({daily: false})).toBe('STREET DEALER');
    expect(buildCaption(d)).toContain('1ST');
    expect(buildCaption(d)).toContain('Frostbite Pass');
    expect(buildCaption(d)).toContain('new daily best');
    expect(buildCaption({...d, daily: false})).toContain('on Street Dealer');
    expect(cardFileName(d)).toBe('street-dealer-daily-frostbite-pass-1st.png');
    expect(SHARE_URL).toBe('https://weedcommerce-kart.higgsfield.app/?daily=1');
  });
});

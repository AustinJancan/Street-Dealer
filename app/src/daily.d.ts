/** Types for the pure daily-challenge helpers in daily.js (shared by the client, the Worker and tests). */
export const DAILY_TZ: string;
export const DAILY_TRACK_COUNT: number;
export function dailyDateKey(now?: Date, tz?: string): string;
export function isValidDateKey(key: unknown): boolean;
export function dayOrdinal(key: string): number;
export function dailyTrackIndex(key: string, trackCount?: number): number;

/**
 * Types for the `logic.js` contract — the six exports the room calls.
 *
 * `logic.js` stays plain JavaScript on purpose: it is the file a game author (or
 * an agent) rewrites, it must contain no imports and no timers, and keeping it
 * dependency- and syntax-light means it can be swapped wholesale without a build
 * step in the loop. This declaration file is what gives it type-checking anyway.
 *
 * Every function must be PURE: same inputs → same outputs, no `Date.now()`, no
 * `Math.random()`, no I/O. The room persists whatever `setup`/`applyAction`
 * return, so state must be JSON-serializable.
 */

/** Static description of the game, read by the room and sent to clients. */
export const meta: {
  /** Display name. */
  game: string;
  /** Below this many seated players the room stays in "waiting". */
  minPlayers: number;
  /** Players beyond this join as spectators. */
  maxPlayers: number;
};

/** Build the initial state for these seated players (in join order). */
export function setup(players: string[]): unknown;

/**
 * May `playerId` play `action` against `state`? Called BEFORE any mutation, and
 * it is the only thing standing between an untrusted client and the state — be
 * strict here (whose turn it is, whether the move is in range, whether the cell
 * is free). Never mutate `state`.
 */
export function validateAction(
  state: unknown,
  playerId: string,
  action: unknown,
): { ok: true } | { ok: false; error?: string };

/**
 * Apply an already-validated action and return the NEW state. Treat `state` as
 * immutable — copy what you change.
 */
export function applyAction(state: unknown, playerId: string, action: unknown): unknown;

/** Has the game ended? Anything extra returned is echoed to clients as `result`. */
export function isGameOver(
  state: unknown,
): { over: false } | { over: true; winner?: string | null; [key: string]: unknown };

/**
 * What `playerId` is allowed to see. Anything omitted here is invisible to that
 * client, which is how hidden information (hands, fog of war) is enforced — the
 * full state is never sent to anyone.
 */
export function viewFor(state: unknown, playerId: string): unknown;

/**
 * How much faster a kart with this garage trim is expected to be over a lap.
 * Stock is 1. The client divides its clock goals by this so a tuned kart faces
 * a proportionally tighter time rather than an easier star.
 */
export function tunePaceFactor(tune: { a?: number; b?: number } | undefined): number;

/**
 * The signature section (if any) covering this distance on this circuit. Track
 * indexes follow the stage order; distances are lap units.
 */
export function zoneAt(
  track: number,
  distance: number,
): { from: number; to: number; kind: string } | null;
export function itemOdds(rank: number, field: number): Record<string, number>;
export function rollItem(seed: number, rank: number, field: number): string;
export function hash32(a: number, b: number, c: number): number;
export const DRIFT_TIERS: readonly [number, number, number];
export const DRIFT_PUSH: readonly [number, number, number];
export const DRIFT_FRAMES: readonly [number, number, number];
export function driftTierOf(charge: number): 0 | 1 | 2 | 3;
/** Number of karts with a row in the handling tables (valid kart indexes are 0..KART_COUNT-1). */
export const KART_COUNT: number;
export const KART_STEER: readonly number[];
export const KART_GRIP: readonly number[];
export const KART_MASS: readonly number[];
export function massOf(kart: number): number;
/** Items that have distinct forward and backward (throw / drop) behaviour. */
export const DIRECTIONAL_ITEMS: readonly string[];
export function isDirectionalItem(kind: unknown): boolean;

export const AIR_TICKS: number; export const LAND_TICKS: number; export const LAND_PUSH: number;
export const ROCKET_TICKS: number; export const ROCKET_PUSH: number; export const ROCKET_SPEED: number; export const BOG_TICKS: number;
export const ROCKET_WINDOW_MS: readonly [number, number]; export const BOG_EARLY_MS: number;
export const CHEV_TICKS: number; export const CHEV_PUSH: number; export const CHEV_WIDTH: number; export const CHEV_DEPTH: number;
export const RING_PUSH: number; export const RING_TICKS: number; export const SLIDE_TICKS: number; export const HAZARD_HIT: number;
export const CUT_GAIN: number; export const CUT_LANE_LIMIT: number;
export const HAZARD_KIND: readonly string[];
export function isSlideHazard(kind: string): boolean;
export interface TrackFeatures {
  ramps: { d: number; lane: number; w: number; depth: number }[];
  chevrons: { d: number; lane: number }[];
  hazards: { kind: string; d: number; lane: number; w: number; len: number; amp: number; period?: number; phase?: number }[];
  shortcut: { from: number; to: number; side: number };
}
export function trackFeatures(track: number): TrackFeatures;
export function hazardLane(track: number, i: number, tick: number): number;
export function shortcutAt(track: number, d: number): { from: number; to: number; side: number } | null;
export function shortcutOpen(track: number, d: number, lane: number, boosted: boolean, tick?: number): boolean;
export function tideEdge(d: number, tick: number, finalLap?: boolean): number;
export function launchFromCountdown(pressMs: number, heldAtGo: boolean): 0 | 1 | 2;

export const DRAFT_TICKS: number;
export const PASS_TICKS: number;
export function inWake(d: number,lane: number,otherD: number,otherLane: number): boolean;

export function rivalLine(track:number,d:number,home:number,seat:number):number;

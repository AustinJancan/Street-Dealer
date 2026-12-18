import {seasonRequest} from './season-server';
import {claim,initHandles,label} from './handles';
/**
 * The Worker entry — everything that is not a static file lands here.
 *
 * Its whole job is routing a WebSocket upgrade to the right room. Static files
 * (`dist/client`) are served by the platform BEFORE this runs, so `/`,
 * `/client.js` and friends never reach this code.
 *
 * The `Room` re-export is required: a Durable Object class must be exported from
 * the Worker's entry module or the class does not ship and the deploy fails.
 */

import type { Env } from "./env";
import { Room } from "./room";
import { identitySecret, issueToken, MissingIdentitySecretError, newId, roomToken, verifyToken } from "./identity";
import { replayTrace } from "./replay";
import { dailyDateKey, dailyTrackIndex, isValidDateKey, DAILY_TRACK_COUNT } from "./daily.js";
import { KART_COUNT } from "./logic.js";

export { Room };

/** `/ws` and `/ws/<room>` — the only server-side route a game has by default. */
const WS_PREFIX = "/ws";

/**
 * A room name comes from the URL, so it is untrusted: it is used as a Durable
 * Object name, and an unbounded or exotic value would let anyone mint unlimited
 * rooms with unreadable ids. Restrict it to a short, boring label.
 */
const ROOM_RE = /^[A-Za-z0-9_-]{1,64}$/;
const DEFAULT_ROOM = "main";

const JSON_HEADERS = { "content-type": "application/json", "cache-control": "no-store" };
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });

/** Deploy secret only. Throws MissingIdentitySecretError when IDENTITY_SECRET is unset. */
const secretOf = (env: Env) => identitySecret(env);

async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}


/* ---------------------------------------------------------- daily challenge
   One circuit a day, any kart. A submitted run carries the inputs it
   was driven with, not just a time: the server replays them through the same
   rules module and only stores the result if the replay lands on the claimed
   time. A forged time therefore costs more than driving it honestly. */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/* The same rule the client uses (daily.js): the day is the America/Los_Angeles calendar
   date and the circuit is that day's ordinal over all DAILY_TRACK_COUNT circuits. The
   kart is the player's choice, so it is not part of the config; it is replayed as sent. */
function dailyConfig(day: string) {
  return { day, track: dailyTrackIndex(day, DAILY_TRACK_COUNT) };
}

async function ensureDaily(db: D1Database) {
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS daily (
       day TEXT NOT NULL, player TEXT NOT NULL, nick TEXT, track INTEGER, kart INTEGER,
       time REAL NOT NULL, trace TEXT, updated INTEGER,
       PRIMARY KEY (day, player))`,
  ).run();
}

async function dailyRoutes(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (!url.pathname.startsWith("/api/daily/")) return null;
  const db = env.DB;
  if (!db) return json({ error: "no database bound" }, 503);
  await ensureDaily(db);await ensureLaps(db);
  const today = dailyDateKey();

  if (url.pathname === "/api/daily/board") {
    const day = String(url.searchParams.get("day") || today);
    if (!(DAY_RE.test(day) && isValidDateKey(day))) return json({ error: "bad day" }, 400);
    const rows = await db.prepare(
      `SELECT player, COALESCE((SELECT h.nick FROM handles_v2 h WHERE h.player=daily.player),'Guest#'||substr(player,1,10)) AS nick, time FROM daily WHERE day = ? AND track = ? ORDER BY time ASC LIMIT 50`,
    ).bind(day, dailyConfig(day).track).all();
    const cfg = dailyConfig(day);
    return json({ day, track: cfg.track, kart: null, board: rows.results ?? [] });
  }

  if (url.pathname === "/api/daily/ghost") {
    const day = String(url.searchParams.get("day") || today);
    if (!(DAY_RE.test(day) && isValidDateKey(day))) return json({ error: "bad day" }, 400);
    const row = await db.prepare(
      `SELECT COALESCE((SELECT h.nick FROM handles_v2 h WHERE h.player=daily.player),'Guest#'||substr(player,1,10)) AS nick, time, trace FROM daily WHERE day = ? AND track = ? ORDER BY time ASC LIMIT 1`,
    ).bind(day, dailyConfig(day).track).first();
    return json({ day, ghost: row ?? null });
  }

  if (url.pathname === "/api/daily/submit") {
    if (request.method !== "POST") return json({ error: "post only" }, 405);
    const body = await readJson(request);
    const id = await verifyToken(secretOf(env), String(body.token ?? ""));
    if (!id) return json({ error: "bad identity" }, 401);
    const day = String(body.day ?? today);
    if (!(DAY_RE.test(day) && isValidDateKey(day)) || day !== today) return json({ error: "not today" }, 400);
    const cfg = dailyConfig(day);
    if (Number(body.track) !== cfg.track) return json({ error: "wrong event config" }, 400);
    /* Any kart may run the daily; it just has to be a real one, because it is replayed. */
    const kart = Number(body.kart ?? 0);
    if (!Number.isInteger(kart) || kart < 0 || kart >= KART_COUNT) return json({ error: "bad kart" }, 400);
    const claimed = Number(body.time);
    const trace = body.trace as number[][];
    const dtune = body.tune && typeof body.tune === "object" ? body.tune : { a: 0, b: 0 };
    const verified = replayTrace(cfg.track, kart, trace, dtune, body.difficulty, body.launch);
    if (verified === null) return json({ error: "replay did not finish" }, 422);
    if (!Number.isFinite(claimed) || Math.abs(verified - claimed) > 0.05) {
      return json({ error: "time does not match replay", verified }, 422);
    }
    const nick=await label(db,id);
    const prev = await db.prepare(`SELECT time FROM daily WHERE day = ? AND player = ?`).bind(day, id).first();
    if (!prev || Number(prev.time) > verified) {
      await db.prepare(
        `INSERT INTO daily (day, player, nick, track, kart, time, trace, updated)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(day, player) DO UPDATE SET nick = excluded.nick, time = excluded.time,
           trace = excluded.trace, updated = excluded.updated`,
      ).bind(day, id, nick, cfg.track, kart, verified, JSON.stringify(trace), Date.now()).run();
    }
    const rank = await db.prepare(
      `SELECT COUNT(*) AS n FROM daily WHERE day = ? AND time < ?`,
    ).bind(day, verified).first();
    return json({ ok: true, day, time: verified, rank: Number(rank?.n ?? 0) + 1 });
  }
  return json({ error: "unknown route" }, 404);
}


/* ------------------------------------------------------------ lap records
   One row per player per circuit, holding their best verified lap. A submission
   carries the inputs the lap was driven with; the server replays them through
   the same rules module, so a claimed time that the replay cannot produce is
   rejected. Tuning is replayed too — otherwise an honestly trimmed kart would
   fail its own verification. */
// Unix time starts on Thursday. Advance three days to align with Monday 00:00 UTC.
const weekOf = (now:number) => Math.floor((now+259200000)/604800000)*604800000-259200000;
async function ensureLaps(db: D1Database) {
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS weekly_times (
       week INTEGER NOT NULL, track INTEGER NOT NULL, player TEXT NOT NULL, nick TEXT NOT NULL,
       time REAL NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(week,track,player))`
  ).run();
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS laps (
       track INTEGER NOT NULL, player TEXT NOT NULL, nick TEXT, kart INTEGER,
       tune TEXT, time REAL NOT NULL, trace TEXT, updated INTEGER,
       PRIMARY KEY (track, player))`,
  ).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS laps_track_time ON laps (track, time)`).run();
  /* One owner per display name, so a leaderboard row means one person. */
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS names (nick TEXT PRIMARY KEY, player TEXT NOT NULL, updated INTEGER)`,
  ).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS racer_profiles (
    player TEXT PRIMARY KEY, nick TEXT NOT NULL, avatar INTEGER NOT NULL,
    country TEXT NOT NULL DEFAULT '', share INTEGER NOT NULL DEFAULT 0)`).run();
  await initHandles(db);
  /* Share-card funnel: one row per event kind per day, incremented in place. */
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS share_events (kind TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (kind, day))`,
  ).run();
}

async function lapRoutes(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (!url.pathname.startsWith("/api/laps/") && !url.pathname.startsWith("/api/share/")) return null;
  const db = env.DB;
  if (!db) return json({ error: "no database bound" }, 503);
  await ensureLaps(db);

  if (url.pathname === "/api/laps/profile") {
    if(request.method !== "POST")return json({error:"Use POST"},405);
    const body=await readJson(request);
    const id=await verifyToken(secretOf(env),String(body.token??""));
    if(!id)return json({error:"Invalid racer identity"},401);
    const lookup=()=>db.prepare("SELECT COALESCE(h.nick,'') AS nick,p.avatar,p.country,p.share FROM racer_profiles p LEFT JOIN handles_v2 h USING(player) WHERE p.player=?").bind(id).first<{nick:string;avatar:number;country:string;share:number}>();
    if(body.op==="check"||body.op==="save"){
      const nick=String(body.nick??"").trim(),country=String(body.country??"");
      if(!/^[a-zA-Z0-9_ .-]{3,16}$/.test(nick)||nick.toUpperCase()==="PLAYER")return json({error:"Invalid name"},400);
      if(body.op==="check"){
        const taken=await db.prepare('SELECT 1 FROM handles_v2 WHERE nick=? AND player<>?').bind(nick,id).first();
        const changed=await db.prepare('SELECT changed FROM handles_v2 WHERE player=? AND nick<>?').bind(id,nick).first<number>('changed');
        return json({available:!taken,lockedUntil:changed?changed+30*86400000:0});
      }
      const avatar=body.avatar;
      if(typeof avatar!=="number"||!Number.isInteger(avatar)||avatar<0||avatar>=15||!/^(?:[A-Z]{2})?$/.test(country)||typeof body.share!=="boolean")return json({error:"Invalid racer details"},400);
      const status=await claim(db,id,nick,avatar,country,body.share);
      if(status!==200)return json({error:status===409?"Nickname taken":"One rename per 30 days"},status);
    }else if(body.op!=="get")return json({error:"Unknown profile request"},400);
    const row=await lookup();
    return json({profile:row?{...row,share:!!row.share}:null});
  }

  if (url.pathname === "/api/laps/world") {
    const weekly = url.searchParams.get("period") === "week";
    const course = Number(url.searchParams.get("track") ?? -1);
    if (!Number.isInteger(course) || course < -1 || course >= DAILY_TRACK_COUNT) return json({error:"bad circuit"},400);
    const week = weekOf(Date.now());
    const filters: number[] = [];
    let data = "SELECT track,player,nick,time,updated FROM laps";
    if (weekly) {
      // Include records set earlier this week, before weekly tracking began.
      data = `SELECT track,player,nick,time,updated FROM weekly_times WHERE week=?
          UNION ALL SELECT track,player,nick,time,updated FROM laps WHERE updated>=?`;
      filters.push(week,week);
    }
    if (course!==-1) filters.push(course);
    const sql = `WITH runs AS (${data}), best AS (
      SELECT player,track,nick,updated,MIN(time) AS seconds FROM runs
      ${course===-1?"":"WHERE track=?"} GROUP BY track,player
    ), placed AS (
      SELECT *,RANK() OVER(PARTITION BY track ORDER BY seconds) AS pos,
       ROW_NUMBER() OVER(PARTITION BY player ORDER BY updated DESC,track) AS recent FROM best
    ), totals AS (
      SELECT player,MAX(CASE WHEN recent=1 THEN nick END) AS nick,
       SUM(MAX(1,101-pos)) AS pts, COUNT(*) AS courses,MIN(seconds) AS seconds FROM placed GROUP BY player
    ) SELECT COALESCE(h.nick,'Guest#'||substr(t.player,1,10)) AS nick,p.avatar,p.country,pts,courses,seconds,RANK() OVER(ORDER BY ${course===-1?'pts DESC':'seconds ASC'}) AS place
      FROM totals t LEFT JOIN handles_v2 h ON h.player=t.player LEFT JOIN racer_profiles p ON t.player=p.player ORDER BY place,1 LIMIT 50`;
    const query = db.prepare(sql);
    const rows = await (filters.length ? query.bind(...filters) : query).all();
    return json({board:rows.results,week,course,weekly});
  }
  if (url.pathname === "/api/laps/board") {
    const track = Number(url.searchParams.get("track"));
    if (!Number.isInteger(track) || track < 0 || track >= DAILY_TRACK_COUNT) return json({ error: "bad track" }, 400);
    const rows = await db.prepare(
      `SELECT COALESCE((SELECT h.nick FROM handles_v2 h WHERE h.player=laps.player),'Guest#'||substr(player,1,10)) AS nick, time, kart, updated FROM laps WHERE track = ? ORDER BY time ASC LIMIT 20`,
    ).bind(track).all();
    let me = null;
    const raw = url.searchParams.get("token");
    if (raw) {
      const id = await verifyToken(secretOf(env), raw);
      if (id) {
        const mine = await db.prepare(`SELECT time, COALESCE((SELECT h.nick FROM handles_v2 h WHERE h.player=laps.player),'Guest#'||substr(player,1,10)) AS nick FROM laps WHERE track = ? AND player = ?`).bind(track, id).first();
        if (mine) {
          const rank = await db.prepare(`SELECT COUNT(*) AS n FROM laps WHERE track = ? AND time < ?`).bind(track, mine.time).first();
          me = { time: mine.time, nick: mine.nick, rank: Number(rank?.n ?? 0) + 1 };
        }
      }
    }
    return json({ track, board: rows.results ?? [], me });
  }

  if (url.pathname === "/api/laps/nick") {
    const nick = String(url.searchParams.get("nick") ?? "").replace(/[^\w .-]/g, "").slice(0, 16);
    if (nick.length < 3) return json({ nick, ok: false, reason: "too short" }, 400);
    const owner = await db.prepare(`SELECT player FROM handles_v2 WHERE nick = ?`).bind(nick).first();
    let mine = false;
    const raw = url.searchParams.get("token");
    if (owner && raw) {
      const id = await verifyToken(secretOf(env), raw);
      mine = !!id && owner.player === id;
    }
    return json({ nick, ok: !owner || mine, taken: !!owner && !mine });
  }

  if (url.pathname === "/api/share/event") {
    /* Deliberately tiny and unauthenticated: it records a funnel step, not a
       player, and a failed beacon must never block sharing. */
    if (request.method !== "POST") return json({ error: "post only" }, 405);
    const body = await readJson(request);
    const kind = String(body.kind ?? "").slice(0, 32);
    if (!/^[a-z_]{3,32}$/.test(kind)) return json({ error: "bad kind" }, 400);
    const day = new Date().toISOString().slice(0, 10);
    await db.prepare(
      `INSERT INTO share_events (kind, day, n) VALUES (?, ?, 1)
       ON CONFLICT(kind, day) DO UPDATE SET n = n + 1`,
    ).bind(kind, day).run();
    return json({ ok: true });
  }

  if (url.pathname === "/api/share/stats") {
    const rows = await db.prepare(`SELECT kind, day, n FROM share_events ORDER BY day DESC, kind ASC LIMIT 200`).all();
    return json({ days: rows.results ?? [] });
  }

  if (url.pathname === "/api/laps/submit") {
    if (request.method !== "POST") return json({ error: "post only" }, 405);
    const body = await readJson(request);
    const id = await verifyToken(secretOf(env), String(body.token ?? ""));
    if (!id) return json({ error: "bad identity" }, 401);
    const track = Number(body.track);
    if (!Number.isInteger(track) || track < 1 - 1 || track >= DAILY_TRACK_COUNT) return json({ error: "bad track" }, 400);
    const kart = Number(body.kart) || 0;
    const tune = body.tune && typeof body.tune === "object" ? body.tune : { a: 0, b: 0 };
    const claimed = Number(body.time);
    const trace = body.trace as number[][];
    if (!Number.isFinite(claimed) || claimed < 10 || claimed > 900) return json({ error: "bad time" }, 400);
    const verified = replayTrace(track, kart, trace, tune, body.difficulty, body.launch);
    if (verified === null) return json({ error: "replay did not finish" }, 422);
    /* Traces are sampled per frame and rounded, so allow a small tolerance —
       still far too tight for a time to survive without the inputs that earned it. */
    if (Math.abs(verified - claimed) > 0.5) return json({ error: "time does not match replay", verified }, 422);
    const nick=await label(db,id);
    const nickTaken=false;
    const stamp=Date.now();
    await db.prepare(
      `INSERT INTO weekly_times (week,track,player,nick,time,updated) VALUES (?,?,?,?,?,?)
      ON CONFLICT(week,track,player) DO UPDATE SET nick=excluded.nick,time=excluded.time,updated=excluded.updated
      WHERE excluded.time < weekly_times.time`
    ).bind(weekOf(stamp),track,id,nick,verified,stamp).run();
    const prev = await db.prepare(`SELECT time FROM laps WHERE track = ? AND player = ?`).bind(track, id).first();
    if (!prev || Number(prev.time) > verified) {
      await db.prepare(
        `INSERT INTO laps (track, player, nick, kart, tune, time, trace, updated)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(track, player) DO UPDATE SET nick = excluded.nick, kart = excluded.kart,
           tune = excluded.tune, time = excluded.time, trace = excluded.trace, updated = excluded.updated`,
      ).bind(track, id, nick, kart, JSON.stringify(tune), verified, JSON.stringify(trace), Date.now()).run();
    }
    const rank = await db.prepare(`SELECT COUNT(*) AS n FROM laps WHERE track = ? AND time < ?`).bind(track, verified).first();
    return json({ ok: true, track, time: verified, rank: Number(rank?.n ?? 0) + 1, nick, nickTaken });
  }
  return json({ error: "unknown route" }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if(url.pathname==='/api/season'){
      try{return await seasonRequest(request,env)}catch(err){
        if(err instanceof MissingIdentitySecretError) throw err;
        return json({error:'Unable to sync. Please retry.'},503)
      }
    }
    // Separate room namespace leaves solo sessions and scores untouched.
    if (url.pathname==="/api/grid/quick" || /^\/api\/grid\/[A-Z2-9]{6}$/.test(url.pathname)) {
      const origin = request.headers.get("Origin");
      if (origin && origin !== url.origin) return json({error:"Origin mismatch"},403);
      if (request.method !== "POST" && request.headers.get("Upgrade") !== "websocket") return json({error:"Use POST"},405);
      const id = env.ROOMS.idFromName("grid:" + url.pathname.slice(-6));
      return env.ROOMS.get(id).fetch(request);
    }

    /* Anonymous identity. The token is the credential: no database, and the
       same id works from any device once the player carries the code across. */
    if (url.pathname.startsWith("/api/identity/")) {
      if (request.method !== "POST") return json({ error: "post only" }, 405);
      const secret = secretOf(env);
      if (url.pathname === "/api/identity/issue") {
        const id = newId();
        return json({ id, token: await issueToken(secret, id) });
      }
      if (url.pathname === "/api/identity/recover") {
        const body = await readJson(request);
        const id = await verifyToken(secret, String(body.token ?? ""));
        return id ? json({ ok: true, id }) : json({ ok: false, error: "invalid token" }, 400);
      }
      return json({ error: "unknown route" }, 404);
    }


    /* TEMPORARY batch relay for regenerating card art from the game's own
       renderer. Secret-gated, size-capped, removed once the batch is in. */
    if (url.pathname === "/api/cards/put" || url.pathname === "/api/cards/get") {
      if (request.headers.get("x-card-key") !== secretOf(env) && url.searchParams.get("k") !== secretOf(env)) {
        return json({ error: "forbidden" }, 403);
      }
      if (!env.DB) return json({ error: "no db" }, 503);
      await env.DB.prepare(`CREATE TABLE IF NOT EXISTS cards (k TEXT PRIMARY KEY, b64 TEXT)`).run();
      if (url.pathname === "/api/cards/get") {
        const row = await env.DB.prepare(`SELECT b64 FROM cards WHERE k = ?`).bind(String(url.searchParams.get("key"))).first();
        return json({ key: url.searchParams.get("key"), b64: row ? row.b64 : null });
      }
      if (request.method !== "POST") return json({ error: "post only" }, 405);
      const body = await readJson(request);
      const key = String(body.key || "");
      const b64 = String(body.b64 || "");
      if (!/^[a-z0-9_]{1,24}$/.test(key) || b64.length < 100 || b64.length > 900000) {
        return json({ error: "bad payload" }, 400);
      }
      await env.DB.prepare(`INSERT INTO cards (k, b64) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET b64 = excluded.b64`).bind(key, b64).run();
      return json({ ok: true, key, bytes: b64.length });
    }

    const daily = await dailyRoutes(request, env, url);
    if (daily) return daily;

    const laps = await lapRoutes(request, env, url);
    if (laps) return laps;

    /* A room ticket: short-lived, bound to one room, carrying the nickname so
       the room never has to trust a display name it was merely told. */
    if (url.pathname === "/api/room/token") {
      if (request.method !== "POST") return json({ error: "post only" }, 405);
      const body = await readJson(request);
      const secret = secretOf(env);
      const id = await verifyToken(secret, String(body.token ?? ""));
      if (!id) return json({ error: "bad identity" }, 401);
      const room = String(body.room ?? DEFAULT_ROOM);
      if (!ROOM_RE.test(room)) return json({ error: "invalid room name" }, 400);
      await ensureLaps(env.DB);const nick=await label(env.DB,id);
      return json({ room, ...(await roomToken(secret, id, room, nick)) });
    }

    if (url.pathname === WS_PREFIX || url.pathname.startsWith(WS_PREFIX + "/")) {
      // Reject non-upgrade traffic here rather than paying for a DO wake-up.
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("expected a websocket upgrade", { status: 426 });
      }
      const raw = url.pathname.slice(WS_PREFIX.length).replace(/^\/+/, "");
      // Trailing-slash and bare `/ws` both mean the default room, matching the
      // previous engine's shard naming.
      const room = raw === "" ? DEFAULT_ROOM : raw;
      if (!ROOM_RE.test(room)) {
        return new Response("invalid room name", { status: 400 });
      }
      // One DO instance per room name. Same name anywhere in the world = same
      // room, so all its players share one authoritative state.
      const id = env.ROOMS.idFromName(room);
      return env.ROOMS.get(id).fetch(request);
    }

    // A path that is neither a static file nor /ws. `not_found_handling: "none"`
    // means the platform already tried the assets, so this is a real 404 —
    // except for client-side routes, which want the app shell back.
    if (request.method === "GET" && request.headers.get("Accept")?.includes("text/html")) {
      return env.ASSETS.fetch(new Request(new URL("/", url), request));
    }
    return new Response("not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

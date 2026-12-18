# Live lobby — build scope

Goal: real players can find, join and race each other in Street Dealer, with AI
filling empty seats so a race always starts.

## What already exists

- **A Durable Object room per race** (`Room`), holding its players' WebSockets and
  the authoritative race state, addressed by `/ws/<room>` with a name whitelist.
- **A 6-seat grid** — the player plus five rivals — already driven by server rules.
- **Server-authoritative results**: the room owns finish order, not the client.

Missing: a registry of live rooms, a browser UI, queuing, seat filling from real
players, and the protocol messages to negotiate a race.

## Architecture

```
client ──HTTP /lobby/list──▶ Worker ──▶ Lobby DO (registry)
   │                          │
   └──WS /ws/<room>───────────┴──▶ Room DO (race)
```

- **Lobby DO** holds a map of `roomId → summary` (circuit, mode, seats used,
  status, created-at) and a short matchmaking queue. One instance, so listing is
  consistent; summaries are written by rooms on join/leave.
- **Room DO** unchanged in principle: it gains `seats` (real players) and
  `backfill` (AI after a deadline), and reports status to the Lobby.
- **KV (optional)** for room summaries if listing needs to survive restarts; the
  DO alone is enough for a first version.

### Room summary

```json
{"id":"r-8f3a","circuit":15,"mode":"race","seats":3,"capacity":6,
 "status":"open|racing|full","createdAt":1764800000,"host":"p-2"}
```

## Protocol additions

| Message | Direction | Purpose |
|---|---|---|
| `lobby:list` | client → worker | open rooms, newest first, capped at 20 |
| `lobby:create` | client → worker | start a room on the chosen circuit |
| `lobby:queue` | client → worker | quick match; joins the fullest open room or creates one |
| `room:join` | client → room | seat assignment, driver/kart from garage |
| `room:seats` | room → clients | seat table, ready flags, countdown sync |
| `room:backfill` | room → clients | AI took seat N (after 12 s unfilled) |
| `room:result` | room → clients | final order, signed for later use |

All lobby writes are rate-limited per identity; room ids stay whitelisted.

## Seat filling

1. Room opens with one seat taken.
2. Others join via browse, code, or quick match.
3. At **T-12 s** the room starts anyway, filling empty seats with AI rivals at the
   seats furthest back, so a real player is never disadvantaged.
4. Late joiners become spectators until the next race in the same room.

## Client UI

- **Lobby screen** — room cards (circuit art, seats `3/6`, status), `QUICK RACE`,
  `CREATE ROOM`, `JOIN WITH CODE`.
- **Room view** — six seat slots with driver names, ready toggles, countdown,
  `LEAVE`.
- **In-race** — the existing HUD; a small `3/6 LIVE` chip replacing the AI count.
- **Reconnect** — a dropped socket rejoins its seat if the room is still racing.

## Delivery in three builds

1. **Registry + protocol** — Lobby DO, list/create/queue, room summary writes,
   rate limits. No UI change; verifiable with two browser tabs.
2. **Lobby UI** — browse, quick race, room view, seat table, ready-up.
3. **Backfill, reconnect, result** — AI fill at deadline, spectator mode, signed
   result, mobile tab-suspension handling.

Each build ships playable, with the previous behaviour (solo vs AI) as fallback if
the socket fails.

## Tests

- Two clients join one room, both see six seats, race starts at the deadline.
- One client drops mid-race, reconnects, keeps its seat and position.
- Empty room fills all five seats with AI at T-12 s.
- `lobby:list` never returns rooms older than 10 minutes or full rooms.
- Rate limit: >20 lobby writes/min from one identity is rejected.
- Result signature is stable across restarts of the room object.

## Cost

Durable Objects bill per request and per GB-second of duration.

- One 3-minute, six-player race: a few thousand WebSocket messages plus one room
  object alive for ~4 minutes → **well under one US cent**.
- Listing: one small read per lobby visit.
- 1,000 races/day ≈ **$1–3/day** at platform rates, dominated by room duration,
  not messages.

## Risks

- **Durable Objects must be enabled** for this project; they are off by default.
- **Mobile tab suspension** kills sockets: reconnect has to be part of build 3, not
  an afterthought.
- **Anti-cheat**: seats and results stay server-side; clients never send positions.
- **Abuse**: lobby writes are rate-limited; room ids remain whitelisted.

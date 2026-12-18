# Street Dealer 🏁

**Street Dealer** is a cartoon 3D arcade kart racer from **Weedcommerce**. Race 20 themed circuits, drift through corners for boost, grab crate weapons, find branching shortcuts, and climb the Street Dealer Championship.

▶ **Play it live:** https://weedcommerce-kart.higgsfield.app

<p align="center">
  <img src="docs/screenshots/home-menu.jpg" alt="Street Dealer home menu" width="260">
  <img src="docs/screenshots/garage-weedcommerce-wall.jpg" alt="My Garage with the Weedcommerce wall graffiti" width="260">
  <img src="docs/screenshots/race-neon-heights-drift.jpg" alt="Drifting through Neon Heights" width="520">
</p>

## Features

- **20 circuits** across snow, island, city, farm, desert, night, jungle, volcano, moon, rain, Tokyo, sewer, shore and more, including Frostbite Pass, Sunset Blvd, Belmont Breakers, Neon Tokyo, Los Angeles and Clover County.
- **Branching shortcuts** on every track, with themed routes like ice caves, alleys and boardwalks.
- **Drift boost** with multiple drift tiers, plus **slipstream / drafting** behind rival karts.
- **Crate weapons and items:** leaf canister, red shell, banana peel, nitro, deflector shield, oil slick, overdrive, homing rocket, shock blast and more.
- **Ramps, air tricks, boost pads, rocket starts** and hidden packages (one per track).
- **15 drivers** and a garage to customize paint, rims and tires, with unlockable paint jobs and karts.
- **Game modes:** Career / Championship stages, Daily Challenge with a daily board and ghost laps, and online **Multiplayer** rooms (global PvP).
- **Mobile-first controls:** drag to steer, slide up to surge, slide down to brake, with touch-friendly HUD options.
- **Mobile GPU optimization:** adaptive pixel ratio and graphics presets, lighter 1024px textures and mobile copies of the 3D models on phones, and GPU memory released between races to stop mobile hitches.
- **Original N64-style soundtrack** with menu, race and per-circuit music.
- Anonymous racer identity with a recovery code, leaderboards, rankings and share cards.

## Tech stack

- **Three.js** (`three` ^0.187) for 3D rendering in the browser (WebGL)
- **TypeScript + JavaScript** game client (`app/src/client-entry.js`) and pure game-rules module (`app/src/logic.js`)
- **Cloudflare Workers** backend (`app/src/worker.ts`) with a **Durable Object** room (`app/src/room.ts`) for real-time multiplayer over WebSockets
- **Cloudflare D1** database for daily challenge boards, lap times and profiles
- **Bun** for installs and bundling, **Wrangler** for local dev
- **Vitest** (Workers pool) and **Playwright** for tests
- Hosted and deployed on **Higgsfield**

## Project layout

```
app/
  src/          Game client, rules, renderer modules, Worker and room server
  public/       index.html, CSS, strings, built client.js, UI images
  scripts/      Build script and gameplay check scripts
  tests/        Vitest unit tests and Playwright layout tests
  package.json  Scripts and dependencies
docs/           Changelog, design specs and screenshots
design/         Design plans and course-art tooling
roblox/         Street Dealer data exported for Roblox (Luau)
PLAY-README.md  Older notes from the first playable build
```

## Getting started

Requires [Bun](https://bun.sh).

```bash
cd app
bun install
bun run build     # bundles the client and Worker into dist/
bun run dev       # local dev server (Wrangler)
bun run test      # unit tests
```

Identity tokens are signed with `IDENTITY_SECRET`. Put it in gitignored `app/.dev.vars` for local Wrangler and set the same name as a deploy secret in production. The Worker throws if it is missing. There is no committed fallback.

> **Assets:** the large 3D models (`.glb`), story images and audio are not stored in this repository. See [docs/ASSETS.md](docs/ASSETS.md) for what is left out and how the game is built and hosted.

## Controls

- **Touch:** drag left / right to steer, slide up to surge, slide down to brake. Hard steering charges drift.
- **Desktop:** arrows or `A` / `D` to steer, `W` / up to surge, `S` / down to brake, `Shift` to drift, `Space` for turbo, `P` or `Esc` to pause.

## Credits

A Weedcommerce project. Built and hosted on Higgsfield.

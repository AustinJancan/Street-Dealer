# Assets not included in this repository

This GitHub export contains the Street Dealer **source code**, UI images, and docs, but leaves out the large binary game assets so the repository stays small.

## Left out (about 177 MB in the original project)

| Path | What it is | Size |
| --- | --- | --- |
| `app/public/assets/karts/*.glb`, `app/public/assets/karts/m/*.glb` | 3D kart models (desktop + 1024px-texture mobile copies) | part of ~99 MB of GLBs |
| `app/public/assets/drivers/*.glb`, `app/public/assets/drivers/m/*.glb` | 3D driver models (desktop + mobile copies) | part of ~99 MB of GLBs |
| `app/public/assets/story/` | Story / season images (`*.webp`) and `ghost.glb` | ~10 MB |
| `app/public/audio/*.m4a` | Menu, race, circuit and win/lose music (20 circuit tracks) | ~19 MB |
| `app/visual-out/` | Generated share-card renders (build artifacts) | ~40 MB |
| `app/packages/` | Unused vendored Higgsfield SDK template packages (nothing in the game imports them) | ~2 MB |
| `refs/`, `previews/`, `gpu_*.png` | Reference art and QA captures | ~20 MB |

## Included media

- `app/public/assets/cards/` — driver and kart cards (`.jpg`)
- `app/public/assets/courses/` — circuit thumbnails and minimaps (`.jpg`, `.svg`)
- `app/public/assets/brand/`, `app/public/assets/fonts/` — wordmark and web fonts
- `app/public/bay.webp`, `app/public/weedcommerce-badge.webp` — garage backdrop and badge
- `docs/screenshots/` — screenshots used in the README

## How the game is hosted and built

- The live game runs at https://weedcommerce-kart.higgsfield.app, deployed on Higgsfield's hosting (a Cloudflare Workers app with a Durable Object `Room` for multiplayer, plus a D1 database for leaderboards and daily challenges).
- The full asset set lives in the Higgsfield project repository that deploys that site. The deployed site serves the same files under `/assets/...` and `/audio/...`.
- Build (from `app/`): `bun install`, then `bun run build`. The build bundles `src/client-entry.js` into `public/client.js`, runs the logic check and type check, and writes `dist/worker/index.js` and `dist/client/`.
- Local dev: `bun run dev` (Wrangler). Tests: `bun run test` (Vitest), `bun run test:layout` (Playwright).
- To run this export locally with full graphics and sound, copy the `assets/` (GLB and story files) and `audio/` folders from the Higgsfield project into `app/public/`.

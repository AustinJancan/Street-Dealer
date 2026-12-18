/**
 * The bindings the platform injects at deploy.
 *
 * These are NOT declared by this repo's `wrangler.jsonc` in production — the
 * deploy generates an authoritative config from `app.manifest.json` plus the app
 * row and ignores the committed one. Keep this interface in step with the
 * manifest: turning on `db` / `r2` / `kv` there adds `DB` / `STORAGE` / `KV`
 * here.
 */
export interface Env {
  /** Static client files (dist/client), served asset-first. */
  ASSETS: Fetcher;
  /** One Durable Object instance per room — `app.manifest.json` → durableObject. */
  ROOMS: DurableObjectNamespace;
  /** "dev" | "prod" — the CODE's environment label. Storage is shared, not split. */
  HF_ENV?: string;
  /** This app's subdomain label. */
  APP_SLUG?: string;
  /**
   * HMAC secret for anonymous identity tokens. A deploy secret, never committed.
   * `identitySecret()` reads this and throws if it is missing — there is no fallback.
   */
  IDENTITY_SECRET?: string;
  /** D1 database — the daily challenge board (app.manifest.json → db). */
  DB: D1Database;
}

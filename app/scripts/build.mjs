/**
 * Produce the two things the deploy consumes:
 *
 *   dist/worker/index.js  — the bundled Worker (entry + room + logic)
 *   dist/client/**        — the static files, served before the Worker runs
 *
 * The deploy discovers the entry itself and rewrites `wrangler.jsonc` from
 * trusted metadata, so these PATHS are the contract — not this repo's config.
 * `cloudflare:workers` stays external: it is a runtime module, not a package.
 */

import { cp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const app = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(app, "dist");

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

const result = await Bun.build({
  entrypoints: [resolve(app, "src/worker.ts")],
  outdir: resolve(dist, "worker"),
  naming: "index.js",
  target: "browser",
  format: "esm",
  // Keep the runtime module unresolved; bundling it would break the DO class.
  external: ["cloudflare:workers"],
  // Readable stack traces in Workers Logs are worth more than a few saved KB for
  // a game this size.
  minify: false,
  sourcemap: "none",
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  throw new Error("worker bundle failed");
}

await cp(resolve(app, "public"), resolve(dist, "client"), { recursive: true });

/* Stamp the page with a hash of the bundle and ask for every local script and
   stylesheet at that stamp. A phone that kept the old files in a private cache
   then has to fetch the new ones on the next load, and PATCH NOTES shows the
   build the player is actually running. */
const bundle = await readFile(resolve(dist, "client/client.js"));
/* Hash the stylesheets too: a CSS-only change has to move the stamp, or a phone
   keeps the old rules against the new markup. */
const styles = await Promise.all(
  ["style.css", "upgrade.css", "hud-arcade.css", "karts.css", "brand.css", "career.css", "touch.css"]
    .map(f => readFile(resolve(dist, "client", f)).catch(() => Buffer.alloc(0)))
);
const stamp = createHash("sha1")
  .update(bundle)
  .update(Buffer.concat(styles))
  .digest("hex")
  .slice(0, 10);
const indexPath = resolve(dist, "client/index.html");
const html = (await readFile(indexPath, "utf8"))
  .replace(/(href="\/[A-Za-z0-9._-]+\.css)(")/g, `$1?v=${stamp}$2`)
  .replace(/(src="\/client\.js)(")/g, `$1?v=${stamp}$2`)
  .replace(/<!--BUILD-->/g, stamp);
await writeFile(indexPath, html);

console.log("built dist/worker/index.js + dist/client/  build " + stamp);

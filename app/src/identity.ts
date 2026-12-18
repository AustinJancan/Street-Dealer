/**
 * Anonymous identity, without accounts and without a database.
 *
 * An identity is a random 16-byte id plus an HMAC signature over it. Because the
 * signature is the credential, the Worker can verify an id anywhere in the world
 * with no storage round-trip — which is what makes "survives a device change"
 * cheap: the player carries the token (as a recovery code) to a new device and
 * the server simply re-verifies it.
 *
 * Tokens are only ever minted or checked server-side. The client holds one in
 * localStorage and never has to be trusted with the secret.
 */

const enc = new TextEncoder();

/**
 * Thrown when a request needs the HMAC signing secret and `IDENTITY_SECRET`
 * is missing or blank. Application code has no committed fallback.
 */
export class MissingIdentitySecretError extends Error {
  constructor() {
    super(
      "IDENTITY_SECRET is not set. Refusing to sign or verify identity tokens. " +
        "Set IDENTITY_SECRET as a deploy secret in production, or in gitignored .dev.vars for local Wrangler. " +
        "Unit tests pass their own documented placeholder and do not use a committed fallback.",
    );
    this.name = "MissingIdentitySecretError";
  }
}

/**
 * Read the HMAC signing secret from the environment.
 * Returns `env.IDENTITY_SECRET` when it is non-empty. Throws when it is missing,
 * including in production — there is no hardcoded fallback.
 */
export function identitySecret(env: { IDENTITY_SECRET?: string }): string {
  const secret = env.IDENTITY_SECRET?.trim();
  if (!secret) throw new MissingIdentitySecretError();
  return secret;
}

function b64url(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += String.fromCharCode(b);
  return btoa(out).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(str: string): Uint8Array | null {
  try {
    const pad = str.replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(pad + "=".repeat((4 - (pad.length % 4)) % 4));
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return b64url(new Uint8Array(sig)).slice(0, 32);
}

/** A fresh 128-bit id, url-safe. */
export function newId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return b64url(bytes);
}

const ID_RE = /^[A-Za-z0-9_-]{22}$/;
const TOKEN_RE = /^([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{32})$/;

/** Mint the device-independent identity token for an id. */
export async function issueToken(secret: string, id: string): Promise<string> {
  return `${id}.${await hmac(secret, `id:${id}`)}`;
}

/** True when the token's signature matches that id under this secret. */
export async function verifyToken(secret: string, token: string): Promise<string | null> {
  const m = TOKEN_RE.exec(token.trim());
  if (!m) return null;
  const [, id = "", sig = ""] = m;
  if (!ID_RE.test(id)) return null;
  const expect = await hmac(secret, `id:${id}`);
  // Constant-time-ish compare; these are short public values, not passwords.
  if (expect.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expect.length; i++) diff |= expect.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0 ? id : null;
}

/**
 * A short-lived token for one room and one player. Bound to the room name so a
 * token minted for `main` cannot be replayed into someone else's lobby, and
 * carrying the nickname so the room does not have to trust a display name it was
 * merely told.
 */
export async function roomToken(
  secret: string,
  id: string,
  room: string,
  nick: string,
  ttlSeconds = 900,
): Promise<{ token: string; expires: number }> {
  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${id}|${room}|${expires}|${nick.slice(0, 16)}`;
  const sig = await hmac(secret, `room:${payload}`);
  return { token: `${b64url(enc.encode(payload))}.${sig}`, expires };
}

export async function verifyRoomToken(
  secret: string,
  token: string,
  room: string,
): Promise<{ id: string; nick: string } | null> {
  const dot = token.lastIndexOf(".");
  if (dot < 1) return null;
  const body = fromB64url(token.slice(0, dot));
  if (!body) return null;
  const payload = new TextDecoder().decode(body);
  const sig = token.slice(dot + 1);
  if ((await hmac(secret, `room:${payload}`)) !== sig) return null;
  const [id = "", tokRoom = "", exp = "0", ...nickParts] = payload.split("|");
  if (!ID_RE.test(id) || tokRoom !== room) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  return { id, nick: nickParts.join("|") };
}

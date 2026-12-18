import { describe, expect, it } from "vitest";

import {
  identitySecret,
  issueToken,
  MissingIdentitySecretError,
  newId,
  roomToken,
  verifyRoomToken,
  verifyToken,
} from "../src/identity";
import workerSrc from "../src/worker.ts?raw";
import handlesSrc from "../src/handles.ts?raw";
import seasonSrc from "../src/season-server.ts?raw";

/**
 * Unit-test-only HMAC placeholder. Production code calls `identitySecret()`,
 * which reads `env.IDENTITY_SECRET` and throws when it is missing. This value
 * is never deployed and is not a fallback inside application source.
 */
const UNIT_TEST_IDENTITY_SECRET = "unit-test-identity-placeholder";
const SECRET = UNIT_TEST_IDENTITY_SECRET;

describe("anonymous identity tokens", () => {
  it("round-trips an id", async () => {
    const id = newId();
    const token = await issueToken(SECRET, id);
    expect(await verifyToken(SECRET, token)).toBe(id);
  });

  it("rejects a tampered id or signature", async () => {
    const id = newId();
    const token = await issueToken(SECRET, id);
    const [tokId, sig] = token.split(".");
    expect(await verifyToken(SECRET, `${newId()}.${sig}`)).toBe(null);
    expect(await verifyToken(SECRET, `${tokId}.${"z".repeat(32)}`)).toBe(null);
    expect(await verifyToken(SECRET, "not-a-token")).toBe(null);
  });

  it("rejects a token signed with another secret", async () => {
    const token = await issueToken("other-secret", newId());
    expect(await verifyToken(SECRET, token)).toBe(null);
  });

  it("binds room tickets to one room and carries the nickname", async () => {
    const id = newId();
    const { token } = await roomToken(SECRET, id, "main", "Barry");
    const ok = await verifyRoomToken(SECRET, token, "main");
    expect(ok?.id).toBe(id);
    expect(ok?.nick).toBe("Barry");
    expect(await verifyRoomToken(SECRET, token, "other-room")).toBe(null);
  });

  it("expires room tickets", async () => {
    const { token } = await roomToken(SECRET, newId(), "main", "Barry", -1);
    expect(await verifyRoomToken(SECRET, token, "main")).toBe(null);
  });

  it("reads IDENTITY_SECRET and throws when it is missing", () => {
    expect(identitySecret({ IDENTITY_SECRET: UNIT_TEST_IDENTITY_SECRET })).toBe(UNIT_TEST_IDENTITY_SECRET);
    expect(identitySecret({ IDENTITY_SECRET: `  ${UNIT_TEST_IDENTITY_SECRET}  ` })).toBe(UNIT_TEST_IDENTITY_SECRET);
    expect(() => identitySecret({})).toThrow(MissingIdentitySecretError);
    expect(() => identitySecret({ IDENTITY_SECRET: "   " })).toThrow(/IDENTITY_SECRET is not set/);
  });

  it("does not keep a committed signing-secret fallback in server source", () => {
    for (const src of [workerSrc, handlesSrc, seasonSrc]) {
      expect(src).not.toContain("street-dealer-dev-secret");
      expect(src).toContain("identitySecret(");
    }
  });
});

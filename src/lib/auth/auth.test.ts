import { beforeAll, describe, expect, it } from "vitest";
import { testDb } from "@/test/db";
import { decideAccess } from "./access";
import { hashPassword, verifyPassword } from "./password";
import {
  RATE_LIMIT_WINDOW_MS,
  SESSION_TTL_MS,
  attemptSignIn,
  revokeSession,
  validateSession,
} from "./service";

let HASH = "";
beforeAll(async () => {
  HASH = await hashPassword("correct horse battery");
});

describe("password hashing", () => {
  it("produces an argon2id hash that verifies the original password only", async () => {
    expect(HASH).toMatch(/^\$argon2id\$/);
    expect(HASH).not.toContain("correct horse battery");
    expect(await verifyPassword(HASH, "correct horse battery")).toBe(true);
    expect(await verifyPassword(HASH, "wrong")).toBe(false);
    expect(await verifyPassword("", "anything")).toBe(false);
  });
});

describe("sign in", () => {
  it("correct password starts a 30-day session", async () => {
    const db = testDb();
    const now = new Date("2027-01-01T10:00:00Z");
    const res = await attemptSignIn(db, "correct horse battery", HASH, now);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.expiresAt.getTime() - now.getTime()).toBe(SESSION_TTL_MS);
    expect(validateSession(db, res.token, now)).toBe(true);
    expect(validateSession(db, res.token, new Date(now.getTime() + SESSION_TTL_MS))).toBe(false);
  });

  it("wrong password is denied", async () => {
    const db = testDb();
    expect(await attemptSignIn(db, "nope", HASH)).toEqual({ ok: false, error: "incorrect" });
  });

  it("locks out after 10 failures in 15 minutes, even with the correct password", async () => {
    const db = testDb();
    const start = new Date("2027-01-01T10:00:00Z");
    for (let i = 0; i < 10; i++) {
      await attemptSignIn(db, "nope", HASH, new Date(start.getTime() + i * 1000));
    }
    const locked = await attemptSignIn(
      db,
      "correct horse battery",
      HASH,
      new Date(start.getTime() + 20_000),
    );
    expect(locked).toEqual({ ok: false, error: "locked" });
    const later = new Date(start.getTime() + 10_000 + RATE_LIMIT_WINDOW_MS);
    expect((await attemptSignIn(db, "correct horse battery", HASH, later)).ok).toBe(true);
  });

  it("sign out invalidates the session", async () => {
    const db = testDb();
    const res = await attemptSignIn(db, "correct horse battery", HASH);
    if (!res.ok) throw new Error("expected sign-in");
    revokeSession(db, res.token);
    expect(validateSession(db, res.token)).toBe(false);
  });
});

describe("access decisions", () => {
  it("redirects unauthenticated page requests to sign-in", () => {
    expect(decideAccess({ pathname: "/progress", method: "GET", hasValidSession: false })).toBe(
      "redirect-sign-in",
    );
  });
  it("answers 401 for unauthenticated data requests (server actions, API)", () => {
    expect(decideAccess({ pathname: "/setup", method: "POST", hasValidSession: false })).toBe(
      "unauthorized",
    );
    expect(decideAccess({ pathname: "/api/data", method: "GET", hasValidSession: false })).toBe(
      "unauthorized",
    );
  });
  it("allows sign-in page and authenticated requests", () => {
    expect(decideAccess({ pathname: "/sign-in", method: "GET", hasValidSession: false })).toBe(
      "allow",
    );
    expect(decideAccess({ pathname: "/sign-in", method: "POST", hasValidSession: false })).toBe(
      "allow",
    );
    expect(decideAccess({ pathname: "/setup", method: "POST", hasValidSession: true })).toBe(
      "allow",
    );
  });
});

describe("password hash env encoding", async () => {
  const { decodeHashFromEnv, encodeHashForEnv } = await import("./password-hash-env");
  it("round-trips through base64 and accepts raw hashes", () => {
    expect(encodeHashForEnv(HASH)).not.toContain("$");
    expect(decodeHashFromEnv(encodeHashForEnv(HASH))).toBe(HASH);
    expect(decodeHashFromEnv(HASH)).toBe(HASH);
    expect(decodeHashFromEnv(undefined)).toBe("");
  });
});

import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gt, lt } from "drizzle-orm";
import type { DB } from "@/db/connect";
import { loginAttempt, session } from "@/db/schema";
import { verifyPassword } from "./password";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const RATE_LIMIT_MAX_FAILURES = 10;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createSession(db: DB, now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  db.insert(session)
    .values({ tokenHash: hashToken(token), expiresAt })
    .run();
  return { token, expiresAt };
}

/** True when the token belongs to an unexpired session. */
export function validateSession(db: DB, token: string | undefined, now = new Date()): boolean {
  if (!token) return false;
  const row = db
    .select()
    .from(session)
    .where(eq(session.tokenHash, hashToken(token)))
    .get();
  if (!row) return false;
  if (row.expiresAt.getTime() <= now.getTime()) {
    db.delete(session).where(eq(session.id, row.id)).run();
    return false;
  }
  return true;
}

export function revokeSession(db: DB, token: string | undefined) {
  if (!token) return;
  db.delete(session)
    .where(eq(session.tokenHash, hashToken(token)))
    .run();
}

export function isLockedOut(db: DB, now = new Date()): boolean {
  const since = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);
  const row = db
    .select({ n: count() })
    .from(loginAttempt)
    .where(and(eq(loginAttempt.success, false), gt(loginAttempt.attemptedAt, since)))
    .get();
  return (row?.n ?? 0) >= RATE_LIMIT_MAX_FAILURES;
}

export type SignInResult =
  { ok: true; token: string; expiresAt: Date } | { ok: false; error: "incorrect" | "locked" };

export async function attemptSignIn(
  db: DB,
  password: string,
  passwordHash: string,
  now = new Date(),
): Promise<SignInResult> {
  if (isLockedOut(db, now)) return { ok: false, error: "locked" };
  const valid = await verifyPassword(passwordHash, password);
  db.insert(loginAttempt).values({ attemptedAt: now, success: valid }).run();
  // Keep the attempts table small.
  db.delete(loginAttempt)
    .where(lt(loginAttempt.attemptedAt, new Date(now.getTime() - 24 * 60 * 60 * 1000)))
    .run();
  if (!valid) return { ok: false, error: "incorrect" };
  return { ok: true, ...createSession(db, now) };
}

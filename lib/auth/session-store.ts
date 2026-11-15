import "server-only";
import { createHash, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { MFA_CHALLENGE_TTL_SEC, MFA_MAX_ATTEMPTS, REFRESH_TOKEN_TTL_SEC } from "./config";

// Server-side state for refresh-token rotation and MFA challenges.
// In-memory (on globalThis so all Route Handlers share it in dev). When the backend lands,
// move both maps to MongoDB collections with TTL indexes — the function signatures stay.

type RefreshSession = {
  userId: string;
  /** Only the newest refresh token of a session is valid; older ones signal theft. */
  currentJti: string;
  expiresAt: number;
  revoked: boolean;
  ip: string;
  createdAt: number;
};

type MfaChallenge = { userId: string; codeHash: string; attempts: number; expiresAt: number };

const g = globalThis as typeof globalThis & {
  __mlSessions?: Map<string, RefreshSession>;
  __mlMfa?: Map<string, MfaChallenge>;
};
const sessions = (g.__mlSessions ??= new Map());
const challenges = (g.__mlMfa ??= new Map());

// ---------- Refresh sessions ----------

export function createSession(userId: string, ip: string) {
  const sid = randomUUID();
  const jti = randomUUID();
  const now = Date.now();
  sessions.set(sid, {
    userId,
    currentJti: jti,
    expiresAt: now + REFRESH_TOKEN_TTL_SEC * 1000,
    revoked: false,
    ip,
    createdAt: now,
  });
  return { sid, jti };
}

export type RotateResult =
  | { ok: true; userId: string; jti: string }
  | { ok: false; reason: "unknown" | "expired" | "revoked" | "reused" };

/**
 * Rotate a refresh token: the presented jti must be the current one. Presenting an old jti
 * means the token was copied, so the whole session is revoked (refresh-token reuse detection).
 */
export function rotateSession(sid: string, presentedJti: string): RotateResult {
  const s = sessions.get(sid);
  if (!s) return { ok: false, reason: "unknown" };
  if (s.revoked) return { ok: false, reason: "revoked" };
  if (s.expiresAt < Date.now()) {
    sessions.delete(sid);
    return { ok: false, reason: "expired" };
  }
  if (s.currentJti !== presentedJti) {
    s.revoked = true;
    return { ok: false, reason: "reused" };
  }
  s.currentJti = randomUUID();
  return { ok: true, userId: s.userId, jti: s.currentJti };
}

export function isSessionActive(sid: string) {
  const s = sessions.get(sid);
  return !!s && !s.revoked && s.expiresAt > Date.now();
}

export function revokeSession(sid: string) {
  const s = sessions.get(sid);
  if (s) s.revoked = true;
}

/** Sign a user out everywhere (password change, deactivation). */
export function revokeAllSessions(userId: string) {
  for (const s of sessions.values()) if (s.userId === userId) s.revoked = true;
}

// ---------- MFA challenges ----------

const hashCode = (code: string) => createHash("sha256").update(code).digest();

export function createMfaChallenge(userId: string) {
  const id = randomUUID();
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  challenges.set(id, {
    userId,
    codeHash: hashCode(code).toString("base64"),
    attempts: 0,
    expiresAt: Date.now() + MFA_CHALLENGE_TTL_SEC * 1000,
  });
  return { id, code };
}

export type MfaCheck =
  | { ok: true; userId: string }
  | { ok: false; reason: "expired" | "invalid" | "locked"; attemptsLeft: number };

export function checkMfaChallenge(id: string, code: string): MfaCheck {
  const c = challenges.get(id);
  if (!c || c.expiresAt < Date.now()) {
    challenges.delete(id);
    return { ok: false, reason: "expired", attemptsLeft: 0 };
  }
  if (c.attempts >= MFA_MAX_ATTEMPTS) {
    challenges.delete(id);
    return { ok: false, reason: "locked", attemptsLeft: 0 };
  }
  c.attempts += 1;
  const expected = Buffer.from(c.codeHash, "base64");
  if (timingSafeEqual(hashCode(code), expected)) {
    challenges.delete(id); // single use
    return { ok: true, userId: c.userId };
  }
  const attemptsLeft = MFA_MAX_ATTEMPTS - c.attempts;
  if (attemptsLeft <= 0) challenges.delete(id);
  return { ok: false, reason: attemptsLeft <= 0 ? "locked" : "invalid", attemptsLeft };
}

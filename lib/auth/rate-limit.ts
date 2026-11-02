import "server-only";
import { NextResponse, type NextRequest } from "next/server";

// IP-based rate limiting (sliding-window counter) for the auth endpoints and APIs.
//
// The store is in-process memory, which is fine for one Node server and for local dev.
// With several instances or serverless, replace `store` with Redis/Upstash (same interface)
// or MongoDB TTL documents, otherwise each instance counts separately.

type Window = { start: number; count: number; prevCount: number };

const g = globalThis as typeof globalThis & { __mlRateLimit?: Map<string, Window> };
const store = (g.__mlRateLimit ??= new Map());

export type RateLimitRule = {
  /** Bucket name, e.g. "login". */
  name: string;
  limit: number;
  windowSec: number;
};

export const RATE_LIMITS = {
  login: { name: "login", limit: 10, windowSec: 15 * 60 },
  loginPerAccount: { name: "login-account", limit: 5, windowSec: 15 * 60 },
  mfa: { name: "mfa", limit: 10, windowSec: 15 * 60 },
  refresh: { name: "refresh", limit: 60, windowSec: 15 * 60 },
  api: { name: "api", limit: 120, windowSec: 60 },
} satisfies Record<string, RateLimitRule>;

export type RateLimitResult = {
  ok: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the caller may retry. */
  resetSec: number;
};

export function rateLimit(rule: RateLimitRule, key: string, now = Date.now()): RateLimitResult {
  const windowMs = rule.windowSec * 1000;
  const id = `${rule.name}:${key}`;
  const currentStart = Math.floor(now / windowMs) * windowMs;

  let w = store.get(id);
  if (!w || w.start < currentStart - windowMs) {
    w = { start: currentStart, count: 0, prevCount: 0 };
  } else if (w.start < currentStart) {
    w = { start: currentStart, count: 0, prevCount: w.count };
  }

  // Weight the previous window by how much of it still overlaps the sliding window.
  const elapsed = (now - currentStart) / windowMs;
  const estimated = w.prevCount * (1 - elapsed) + w.count;
  const resetSec = Math.ceil((currentStart + windowMs - now) / 1000);

  if (estimated >= rule.limit) {
    store.set(id, w);
    return { ok: false, limit: rule.limit, remaining: 0, resetSec };
  }

  w.count += 1;
  store.set(id, w);
  prune(now);
  return {
    ok: true,
    limit: rule.limit,
    remaining: Math.max(0, Math.floor(rule.limit - estimated - 1)),
    resetSec,
  };
}

/** Clear a bucket, e.g. the per-account login counter after a successful sign-in. */
export function resetRateLimit(rule: RateLimitRule, key: string) {
  store.delete(`${rule.name}:${key}`);
}

let lastPrune = 0;
function prune(now: number) {
  if (now - lastPrune < 60_000) return;
  lastPrune = now;
  const maxWindowMs = Math.max(...Object.values(RATE_LIMITS).map((r) => r.windowSec)) * 1000;
  for (const [id, w] of store) if (w.start < now - 2 * maxWindowMs) store.delete(id);
}

/**
 * The client's IP address. X-Forwarded-For can be forged by anyone, so it is only trusted
 * behind a proxy we control (TRUST_PROXY=1) or on Vercel, which overwrites it.
 * Otherwise every caller shares one bucket — strict but safe for local development.
 */
export function clientIp(req: NextRequest | Request): string {
  const trusted = process.env.TRUST_PROXY === "1" || process.env.VERCEL === "1";
  if (trusted) {
    const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const real = req.headers.get("x-real-ip")?.trim();
    if (forwarded) return forwarded;
    if (real) return real;
  }
  return "local";
}

export function rateLimitHeaders(r: RateLimitResult): Record<string, string> {
  return {
    "RateLimit-Limit": String(r.limit),
    "RateLimit-Remaining": String(r.remaining),
    "RateLimit-Reset": String(r.resetSec),
  };
}

export function tooManyRequests(r: RateLimitResult) {
  return NextResponse.json(
    {
      error: "rate_limited",
      message: `Too many attempts. Please wait ${Math.ceil(r.resetSec / 60)} minute(s) and try again.`,
      retryAfterSec: r.resetSec,
    },
    { status: 429, headers: { ...rateLimitHeaders(r), "Retry-After": String(r.resetSec) } },
  );
}

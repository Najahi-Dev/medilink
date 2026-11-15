// JWT signing/verification with `jose` (Web Crypto: works in proxy.ts, Route Handlers and RSC).
// Access, refresh and MFA-challenge tokens each carry a `typ` claim and refresh tokens use a
// separate key, so one kind of token can never be replayed as another.
import { SignJWT, jwtVerify, errors, type JWTPayload } from "jose";
import type { Role } from "@/lib/types";
import {
  ACCESS_TOKEN_TTL_SEC,
  JWT_AUDIENCE,
  JWT_ISSUER,
  MFA_CHALLENGE_TTL_SEC,
  REFRESH_TOKEN_TTL_SEC,
} from "./config";

export type AccessClaims = {
  typ: "access";
  sub: string;
  role: Role;
  clinicId?: string;
  /** Session (refresh-token family) id, so logout can revoke server-side. */
  sid: string;
  mcp: boolean; // must change password
};

export type RefreshClaims = { typ: "refresh"; sub: string; sid: string; jti: string };

export type MfaClaims = { typ: "mfa"; sub: string; jti: string };

const encoder = new TextEncoder();

function key(name: "AUTH_SECRET" | "AUTH_REFRESH_SECRET") {
  const value = process.env[name];
  if (!value || value.length < 32) {
    throw new Error(`${name} is missing or shorter than 32 characters. See .env.example.`);
  }
  return encoder.encode(value);
}

const accessKey = () => key("AUTH_SECRET");
const refreshKey = () => key("AUTH_REFRESH_SECRET");

async function sign(claims: JWTPayload, secret: Uint8Array, ttlSec: number) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ttlSec}s`)
    .sign(secret);
}

async function verify<T extends { typ: string }>(
  token: string | undefined,
  secret: Uint8Array,
  typ: T["typ"],
): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithms: ["HS256"],
    });
    return payload.typ === typ ? (payload as unknown as T) : null;
  } catch (err) {
    // Expired / tampered / malformed tokens are all just "not signed in".
    if (err instanceof errors.JOSEError) return null;
    throw err;
  }
}

export const signAccessToken = (c: Omit<AccessClaims, "typ">) =>
  sign({ ...c, typ: "access" }, accessKey(), ACCESS_TOKEN_TTL_SEC);
export const verifyAccessToken = (t?: string) => verify<AccessClaims>(t, accessKey(), "access");

export const signRefreshToken = (c: Omit<RefreshClaims, "typ">) =>
  sign({ ...c, typ: "refresh" }, refreshKey(), REFRESH_TOKEN_TTL_SEC);
export const verifyRefreshToken = (t?: string) => verify<RefreshClaims>(t, refreshKey(), "refresh");

export const signMfaToken = (c: Omit<MfaClaims, "typ">) =>
  sign({ ...c, typ: "mfa" }, accessKey(), MFA_CHALLENGE_TTL_SEC);
export const verifyMfaToken = (t?: string) => verify<MfaClaims>(t, accessKey(), "mfa");

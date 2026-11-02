import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";

/** JSON error with a stable machine-readable code and a calm, human message. */
export function jsonError(status: number, error: string, message: string, headers?: HeadersInit) {
  return NextResponse.json({ error, message }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/**
 * CSRF defence in depth for state-changing endpoints (cookies are already SameSite=Lax):
 * the browser's Origin header must match this site.
 */
export function isSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  return origin === req.nextUrl.origin;
}

export async function parseJson<T extends z.ZodType>(req: NextRequest, schema: T) {
  try {
    const result = schema.safeParse(await req.json());
    return result.success ? (result.data as z.infer<T>) : null;
  } catch {
    return null;
  }
}

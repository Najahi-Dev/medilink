import { NextResponse, type NextRequest } from "next/server";
import { jsonError } from "@/lib/auth/http";
import { RATE_LIMITS, clientIp, rateLimit, tooManyRequests } from "@/lib/auth/rate-limit";
import { getSession } from "@/lib/auth/session";

export async function GET(req: NextRequest) {
  const limit = rateLimit(RATE_LIMITS.api, clientIp(req));
  if (!limit.ok) return tooManyRequests(limit);

  const user = await getSession();
  if (!user) return jsonError(401, "unauthenticated", "Please sign in.");
  return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
}

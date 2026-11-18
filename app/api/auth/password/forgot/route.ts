import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, ok, readJson } from "@/lib/auth/bff";

// Staff forgot password (screen A2), step 1: email a reset code. The answer is the same whether or
// not the account exists, so this can't be used to discover staff emails.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const { email } = await readJson<{ email: string }>(req);
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return fail(400, "INVALID_INPUT", "Enter the email address you sign in with.");
  }
  const result = await backendFetch("auth/staff/forgot-password", { body: { email: email.trim() }, from: req });
  if (!result.ok) return fromBackendError(result);
  return ok();
}

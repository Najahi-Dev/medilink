import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, ok, readJson } from "@/lib/auth/bff";
import { isValidNic, normaliseNic } from "@/lib/identity";

type Body = { nic: string; dateOfBirth: string; channel: string };

// Recover Patient ID (P2c), step 1: if NIC + date of birth match, send a code to the registered
// mobile or email. The answer is the same either way, so it can't be used to look people up.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const { nic, dateOfBirth, channel } = await readJson<Body>(req);
  if (typeof nic !== "string" || !isValidNic(nic)) return fail(400, "INVALID_INPUT", "Enter a valid NIC number.");
  if (typeof dateOfBirth !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
    return fail(400, "INVALID_INPUT", "Enter your date of birth.");
  }
  const result = await backendFetch("auth/patients/recover-id", {
    body: { nic: normaliseNic(nic), dateOfBirth, channel: channel === "sms" ? "sms" : "email" },
    from: req,
  });
  if (!result.ok) return fromBackendError(result);
  return ok();
}

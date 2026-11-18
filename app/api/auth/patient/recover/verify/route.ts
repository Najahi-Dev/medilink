import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, ok, readJson } from "@/lib/auth/bff";
import { normaliseNic } from "@/lib/identity";

type Body = { nic: string; dateOfBirth: string; channel: string; otp: string };

// Recover Patient ID (P2c), step 2: the code proves access to a registered contact, so the ID is
// shown on screen (and also sent to that contact).
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const { nic, dateOfBirth, channel, otp } = await readJson<Body>(req);
  if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) return fail(400, "INVALID_INPUT", "Enter all 6 digits of the code.");
  if (typeof nic !== "string" || typeof dateOfBirth !== "string") return fail(400, "INVALID_INPUT", "Start again from the first step.");
  const result = await backendFetch<{ patientId: string }>("auth/patients/recover-id/verify", {
    body: { nic: normaliseNic(nic), dateOfBirth, channel: channel === "sms" ? "sms" : "email", otp },
    from: req,
  });
  if (!result.ok) return fromBackendError(result);
  return ok({ patientId: result.body.data.patientId });
}

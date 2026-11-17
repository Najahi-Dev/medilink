import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, ok, readJson } from "@/lib/auth/bff";

// Patient sign-in, step 1 (screens P2a/P2b): send a one-time code to the registered mobile or email.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const { patientId, channel } = await readJson<{ patientId: string; channel: string }>(req);
  if (typeof patientId !== "string" || !/^\d{8}$/.test(patientId)) {
    return fail(400, "INVALID_INPUT", "Enter your 8-digit Patient ID.");
  }
  const result = await backendFetch<{ channel: string; maskedDestination: string | null }>("auth/patients/login", {
    body: { patientId, channel: channel === "sms" ? "sms" : "email" },
    from: req,
  });
  if (!result.ok) {
    if (result.status === 401) {
      return fail(401, "PATIENT_NOT_FOUND", "We couldn't find that Patient ID, or it is temporarily locked. Check the number and try again.");
    }
    return fromBackendError(result);
  }
  return ok({ channel: result.body.data.channel, maskedDestination: result.body.data.maskedDestination });
}

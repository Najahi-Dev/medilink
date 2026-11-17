import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, isSameOrigin, ok, readJson } from "@/lib/auth/bff";

// "Resend ID" on the registration success screen (P2). The backend allows one resend per cooldown.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const { patientId } = await readJson<{ patientId: string }>(req);
  if (typeof patientId !== "string" || !/^\d{8}$/.test(patientId)) return fail(400, "INVALID_INPUT", "Patient ID missing.");
  const result = await backendFetch<{ retryAfterSec: number }>("auth/patients/resend-id", { body: { patientId }, from: req });
  if (result.status === 429) {
    const retryAfterSec = result.body.data?.retryAfterSec ?? 60;
    return fail(429, "RESEND_COOLDOWN", "We sent your Patient ID a moment ago. You can ask again shortly.", { retryAfterSec });
  }
  if (!result.ok) return fail(result.status, "REQUEST_FAILED", "We couldn't resend your Patient ID. Please try again.");
  return ok({ retryAfterSec: result.body.data?.retryAfterSec ?? 300 });
}

import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, readJson, signedIn } from "@/lib/auth/bff";
import type { BackendTokens, BackendUser } from "@/lib/auth/cookies";

type Body = { patientId: string; otp: string; rememberMe: boolean; next: string };

// Patient sign-in, step 2: check the one-time code and start the session.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const { patientId, otp, rememberMe, next } = await readJson<Body>(req);
  if (typeof patientId !== "string" || !/^\d{8}$/.test(patientId) || typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
    return fail(400, "INVALID_INPUT", "Enter all 6 digits of the code.");
  }
  const result = await backendFetch<BackendTokens & { user: BackendUser; firstLogin?: boolean }>("auth/patients/verify-otp", {
    body: { patientId, otp, rememberMe: rememberMe === true },
    from: req,
  });
  if (!result.ok) return fromBackendError(result);
  const { firstLogin, ...session } = result.body.data;
  // First sign-in with an incomplete profile → "Complete profile" (P3) once; it can be skipped.
  const destination = firstLogin && !session.user.isProfileComplete ? "/patient/welcome" : next;
  return signedIn(req, session, destination);
}

import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend/server";
import { badOrigin, fail, fromBackendError, isSameOrigin, ok, readJson } from "@/lib/auth/bff";
import { isValidEmail, isValidMobile, isValidNic, normaliseMobile, normaliseNic } from "@/lib/identity";

type Body = { name: string; email: string; nic: string; mobile: string; dateOfBirth: string; gender: string };

// Patient self-registration (screens P1 → P2). No password: the backend issues the 8-digit Patient
// ID, returns it to show on screen, and also sends it by email and SMS.
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return badOrigin();
  const body = await readJson<Body>(req);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 2) return fail(400, "INVALID_INPUT", "Enter your full name.");
  if (typeof body.email !== "string" || !isValidEmail(body.email)) return fail(400, "INVALID_INPUT", "Enter a valid email address.");
  if (typeof body.nic !== "string" || !isValidNic(body.nic)) return fail(400, "INVALID_INPUT", "Enter a valid NIC number.");
  if (typeof body.mobile !== "string" || !isValidMobile(body.mobile)) return fail(400, "INVALID_INPUT", "Enter a valid mobile number.");
  if (typeof body.dateOfBirth !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.dateOfBirth)) {
    return fail(400, "INVALID_INPUT", "Enter your date of birth.");
  }

  const result = await backendFetch<{ patientId: string; name: string }>("auth/patients/register", {
    body: {
      name,
      email: body.email.trim(),
      nic: normaliseNic(body.nic),
      mobile: normaliseMobile(body.mobile),
      dateOfBirth: body.dateOfBirth,
      ...(body.gender ? { gender: body.gender } : {}),
    },
    from: req,
  });
  if (result.status === 409) {
    return fail(409, "ALREADY_REGISTERED", "You already have an account with these details.");
  }
  if (!result.ok) return fromBackendError(result);
  return ok({ patientId: result.body.data.patientId, name: result.body.data.name });
}

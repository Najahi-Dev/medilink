import { fail, ok } from "@/lib/auth/bff";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  const user = await getSession();
  if (!user) return fail(401, "UNAUTHENTICATED", "Please sign in.");
  return ok({ user });
}

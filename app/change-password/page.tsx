import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AuthShell } from "@/components/auth/auth-shell";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { COOKIE } from "@/lib/auth/config";

export const metadata: Metadata = { title: "Change password - MediLink" };

// proxy.ts sends users here (and nowhere else) while they still have a temporary password.
async function Form() {
  const forced = (await cookies()).get(COOKIE.mustChangePassword)?.value === "1";
  return <ChangePasswordForm forced={forced} />;
}

export default function ChangePasswordPage() {
  return (
    <AuthShell>
      <Form />
    </AuthShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { StaffLoginForm } from "@/components/auth/staff-login-form";

export const metadata: Metadata = { title: "Staff sign in - MediLink" };

const linkClass =
  "font-medium text-primary underline-offset-4 hover:underline rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export default function LoginPage() {
  return (
    <AuthShell
      footer={
        <p>
          Are you a patient?{" "}
          <Link href="/patient-login" className={linkClass}>
            Sign in with your Patient ID
          </Link>
        </p>
      }
    >
      <StaffLoginForm />
    </AuthShell>
  );
}

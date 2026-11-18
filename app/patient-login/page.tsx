import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { PatientLoginForm } from "@/components/auth/patient-login-form";

export const metadata: Metadata = { title: "Patient sign in - MediLink" };

const linkClass =
  "font-medium text-primary underline-offset-4 hover:underline rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export default function PatientLoginPage() {
  return (
    <AuthShell
      footer={
        <>
          <p>
            New patient?{" "}
            <Link href="/register" className={linkClass}>
              Register
            </Link>
          </p>
          <p>
            Forgot your Patient ID?{" "}
            <Link href="/recover-id" className={linkClass}>
              Recover it
            </Link>
          </p>
          <p>
            Clinic staff?{" "}
            <Link href="/login" className={linkClass}>
              Staff sign in
            </Link>
          </p>
        </>
      }
    >
      <PatientLoginForm />
    </AuthShell>
  );
}

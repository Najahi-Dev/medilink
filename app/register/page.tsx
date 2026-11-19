import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Register - MediLink" };

export default function RegisterPage() {
  return (
    <AuthShell
      wide
      footer={
        <p>
          Already registered?{" "}
          <Link
            href="/patient-login"
            className="rounded font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Sign in with your Patient ID
          </Link>
        </p>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}

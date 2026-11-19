import type { Metadata } from "next";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { cn } from "cn";
import { AuthShell } from "@/components/auth/auth-shell";
import { PatientAside } from "@/components/auth/patient-aside";
import { PatientLoginForm } from "@/components/auth/patient-login-form";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Patient sign in - MediLink" };

const linkClass = "font-medium text-primary underline-offset-4 hover:underline rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export default function PatientLoginPage() {
  return (
    <AuthShell
      aside={<PatientAside />}
      footer={
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed p-4 sm:flex-row sm:justify-between sm:text-left">
            <span>New to MediLink?</span>
            <Link href="/register" className={cn(buttonVariants({ variant: "outline" }), "w-full sm:w-auto")}>
              <UserPlus aria-hidden />
              Create an account
            </Link>
          </div>
          <p>
            Clinic staff?{" "}
            <Link href="/login" className={linkClass}>
              Staff sign in
            </Link>
          </p>
        </div>
      }
    >
      <PatientLoginForm />
    </AuthShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { RecoverIdForm } from "@/components/auth/recover-id-form";

export const metadata: Metadata = { title: "Recover Patient ID — MediLink" };

export default function RecoverIdPage() {
  return (
    <AuthShell
      footer={
        <p>
          <Link
            href="/patient-login"
            className="rounded font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Back to sign in
          </Link>
        </p>
      }
    >
      <RecoverIdForm />
    </AuthShell>
  );
}

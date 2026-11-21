import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Building2 } from "lucide-react";
import { cn } from "cn";
import { AuthShell } from "@/components/auth/auth-shell";
import { RecoverAside } from "@/components/auth/recover-aside";
import { RecoverIdForm } from "@/components/auth/recover-id-form";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Recover Patient ID - MediLink" };

export default function RecoverIdPage() {
  return (
    <AuthShell
      aside={<RecoverAside />}
      footer={
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-dashed p-4 text-left">
            <Building2 className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
            <p>
              <span className="block font-medium text-foreground">No longer have that mobile or email?</span>
              Visit any MediLink clinic reception with your NIC. They&apos;ll confirm your identity, update your contact details and give you your Patient ID.
            </p>
          </div>
          <Link href="/patient-login" className={cn(buttonVariants({ variant: "ghost" }), "text-primary")}>
            <ArrowLeft aria-hidden />
            Back to sign in
          </Link>
        </div>
      }
    >
      <RecoverIdForm />
    </AuthShell>
  );
}

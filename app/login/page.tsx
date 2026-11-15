import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { SiteHeader } from "@/components/site-header";
import { ROLE_LABEL } from "@/lib/auth/roles";
import { DEMO_PASSWORD } from "@/lib/mock/db";
import type { Role } from "@/lib/types";

export const metadata: Metadata = { title: "Sign in — MediLink" };

const DEMO_ACCOUNTS: { role: Role; email: string }[] = [
  { role: "patient", email: "patient@medilink.test" },
  { role: "doctor", email: "doctor@medilink.test" },
  { role: "reception", email: "reception@medilink.test" },
  { role: "clinic_admin", email: "admin@medilink.test" },
  { role: "super_admin", email: "super@medilink.test" },
];

export default function LoginPage() {
  const showDemo = process.env.NODE_ENV !== "production";
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10 sm:py-16">
        <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
          <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
            <LoginForm />
          </Suspense>
        </div>

        {showDemo && (
          <details className="mt-6 rounded-xl border bg-card p-4 text-sm">
            <summary className="flex min-h-12 cursor-pointer items-center font-medium">Demo accounts (mock mode)</summary>
            <p className="mt-2 text-muted-foreground">
              Password for all: <span className="font-mono text-foreground">{DEMO_PASSWORD}</span>
            </p>
            <ul className="mt-3 space-y-2">
              {DEMO_ACCOUNTS.map((a) => (
                <li key={a.email} className="flex flex-wrap justify-between gap-x-4">
                  <span className="text-muted-foreground">{ROLE_LABEL[a.role]}</span>
                  <span className="font-mono break-all">{a.email}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </main>
    </>
  );
}

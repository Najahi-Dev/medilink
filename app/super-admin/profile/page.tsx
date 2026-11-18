import type { Metadata } from "next";
import { CircleAlert, KeyRound, MonitorSmartphone, ShieldCheck, UserRound } from "lucide-react";
import { PersonalDetailsForm } from "@/components/account/personal-details-form";
import { SessionsList, type SessionRow } from "@/components/account/sessions-list";
import { TwoStepCard } from "@/components/account/two-step-card";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ROLE_LABEL } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatDateTime } from "@/lib/format";
import { describeDevice } from "@/lib/user-agent";

export const metadata: Metadata = { title: "Profile & security - MediLink" };

type Me = {
  name: string;
  email: string;
  mobile?: string;
  role: string;
  lastLoginAt?: string;
  mfaEnabled?: boolean;
  backupCodesRemaining?: number;
};

type Session = {
  id: string;
  ip?: string;
  userAgent?: string;
  createdAt: string;
  lastUsedAt?: string;
  current: boolean;
  rememberMe?: boolean;
};

function Panel({ id, icon: Icon, title, children }: { id: string; icon: typeof UserRound; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-5 rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id={id} className="flex items-center gap-2 text-[1.375rem] font-semibold tracking-[-0.015em]">
        <Icon className="size-5 text-brand" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  );
}

// Profile & security (S9).
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

export default async function SuperAdminProfilePage() {
  const user = await requireRole("super_admin");
  const [me, sessions] = await Promise.all([apiGet<Me>("auth/me"), apiGet<Session[]>("auth/sessions")]);

  if (!me.ok) {
    return (
      <Alert variant="error" role="alert">
        <CircleAlert aria-hidden />
        <AlertTitle>We couldn&apos;t load your profile</AlertTitle>
        <AlertDescription>{me.body.message || "Please refresh the page in a moment."}</AlertDescription>
      </Alert>
    );
  }

  const account = me.body.data;
  const rows: SessionRow[] = (sessions.ok ? sessions.body.data : []).map((session) => {
    const device = describeDevice(session.userAgent);
    return {
      id: String(session.id),
      device: `${device.browser} on ${device.os}`,
      mobile: device.mobile,
      ip: session.ip ?? "unknown",
      lastActive: formatDateTime(session.lastUsedAt ?? session.createdAt),
      signedIn: formatDateTime(session.createdAt),
      current: session.current,
      remembered: Boolean(session.rememberMe),
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & security"
        description={
          <>
            {ROLE_LABEL[user.role]}
            {account.lastLoginAt && (
              <>
                {" "}· Last sign-in <span className="tabular">{formatDateTime(account.lastLoginAt)}</span>
              </>
            )}
          </>
        }
      />

      {/* Two independent columns on wide screens, so a short card never leaves a gap beside a tall
          one; a single column below xl. */}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <Panel id="personal" icon={UserRound} title="Personal details">
            <PersonalDetailsForm name={account.name} email={account.email} mobile={account.mobile} />
          </Panel>

          <Panel id="two-step" icon={ShieldCheck} title="Two-step sign-in">
            <TwoStepCard enabled={Boolean(account.mfaEnabled)} backupCodesRemaining={account.backupCodesRemaining ?? 0} />
          </Panel>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel id="password" icon={KeyRound} title="Password">
            <ChangePasswordForm forced={false} embedded />
          </Panel>

          <Panel id="sessions" icon={MonitorSmartphone} title="Signed-in devices">
            {sessions.ok ? (
              <SessionsList sessions={rows} signInPath="/login" />
            ) : (
              <p className="text-muted-foreground">We couldn&apos;t load your devices. Refresh the page to try again.</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

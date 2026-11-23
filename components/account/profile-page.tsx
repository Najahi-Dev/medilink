import { BellRing, Building2, Camera, CircleAlert, KeyRound, MonitorSmartphone, ShieldCheck, UserRound } from "lucide-react";
import { PushToggle } from "@/components/account/push-toggle";
import { AvatarUpload } from "@/components/account/avatar-upload";
import { initialsOf } from "@/lib/avatar";
import { PersonalDetailsForm } from "@/components/account/personal-details-form";
import { SessionsList, type SessionRow } from "@/components/account/sessions-list";
import { TwoStepCard } from "@/components/account/two-step-card";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { PageHeader } from "@/components/page-parts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ROLE_LABEL } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/session";
import type { Role } from "@/lib/types";
import { apiGet } from "@/lib/backend/api";
import { formatDateTime } from "@/lib/format";
import { describeDevice } from "@/lib/user-agent";
import { DoctorProfileForm, type DoctorProfile } from "@/components/doctor/profile/doctor-profile-form";

type Me = {
  name: string;
  email: string;
  mobile?: string;
  role: string;
  lastLoginAt?: string;
  avatarVersion?: string | null;
  mfaEnabled?: boolean;
  backupCodesRemaining?: number;
  clinic?: { name: string; code: string } | null;
  doctor?: DoctorProfile | null;
  notificationPreferences?: { email: boolean; sms: boolean; inApp: boolean };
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

// Profile & security for every staff role (S9 super admin, C16 clinic admin): personal details,
// password, signed-in devices, plus two-step sign-in for super admins and the clinic for clinic staff.
export async function ProfilePage({ role }: { role: Role }) {
  const user = await requireRole(role);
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
          <Panel id="photo" icon={Camera} title="Profile photo">
            <AvatarUpload initials={initialsOf(account.name)} version={account.avatarVersion ?? null} />
          </Panel>

          <Panel id="personal" icon={UserRound} title="Personal details">
            <PersonalDetailsForm name={account.name} email={account.email} mobile={account.mobile} />
          </Panel>

          {role === "doctor" && account.doctor && (
            <Panel id="doctor-profile" icon={ShieldCheck} title="Doctor profile">
              <DoctorProfileForm
                profile={account.doctor}
                notificationPreferences={{
                  email: account.notificationPreferences?.email ?? true,
                  sms: account.notificationPreferences?.sms ?? true,
                  inApp: account.notificationPreferences?.inApp ?? true,
                }}
              />
            </Panel>
          )}

          {role === "super_admin" && (
            <Panel id="two-step" icon={ShieldCheck} title="Two-step sign-in">
              <TwoStepCard enabled={Boolean(account.mfaEnabled)} backupCodesRemaining={account.backupCodesRemaining ?? 0} />
            </Panel>
          )}

          {account.clinic && (
            <Panel id="clinic" icon={Building2} title="Your clinic">
              <p>
                <span className="font-semibold">{account.clinic.name}</span>{" "}
                <span className="font-mono text-xs text-muted-foreground">{account.clinic.code}</span>
              </p>
              <p className="max-w-[55ch] text-sm text-muted-foreground">Only a MediLink super admin can move you to another clinic.</p>
            </Panel>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <Panel id="password" icon={KeyRound} title="Password">
            <ChangePasswordForm forced={false} embedded />
          </Panel>

          <Panel id="push" icon={BellRing} title="Browser notifications">
            <PushToggle />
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

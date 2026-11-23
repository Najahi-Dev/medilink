import type { Metadata } from "next";
import { BellRing, Camera, CircleAlert, IdCard, MonitorSmartphone, Phone } from "lucide-react";
import { PushToggle } from "@/components/account/push-toggle";
import { AvatarUpload } from "@/components/account/avatar-upload";
import { initialsOf } from "@/lib/avatar";
import { SessionsList, type SessionRow } from "@/components/account/sessions-list";
import { CompleteProfileForm, type ClinicOption, type PatientProfile } from "@/components/auth/complete-profile-form";
import { PageHeader } from "@/components/page-parts";
import { ContactChange } from "@/components/patient/contact-change";
import { CopyId } from "@/components/patient/copy-id";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { requireRole } from "@/lib/auth/session";
import { apiGet } from "@/lib/backend/api";
import { formatDateTime } from "@/lib/format";
import { describeDevice } from "@/lib/user-agent";

export const metadata: Metadata = { title: "Profile - MediLink" };

// Patient profile (PT-0, P16): Patient ID, mobile and email (changed with a code to the new
// contact), personal details and preferences (the P3 form), signed-in devices.
// Reads the session (and API data) on every request, so it may block; the role loading.tsx shows meanwhile.
export const instant = false;

type Session = { id: string; ip?: string; userAgent?: string; createdAt: string; lastUsedAt?: string; current: boolean; rememberMe?: boolean };

function Panel({ id, icon: Icon, title, children }: { id: string; icon: typeof IdCard; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id={id} className="flex items-center gap-2 text-lg font-semibold tracking-[-0.01em]">
        <Icon className="size-5 text-brand" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function PatientProfilePage() {
  const user = await requireRole("patient");
  const [profile, clinics, sessions] = await Promise.all([
    apiGet<PatientProfile>("auth/patients/profile"),
    apiGet<{ items: { _id: string; name: string }[] }>("clinics?isActive=true&limit=100"),
    apiGet<Session[]>("auth/sessions"),
  ]);
  if (!profile.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title="Profile" />
        <Alert variant="error" role="alert">
          <CircleAlert aria-hidden />
          <AlertTitle>We couldn&apos;t load your profile</AlertTitle>
          <AlertDescription>{profile.body.message || "Please refresh the page in a moment."}</AlertDescription>
        </Alert>
      </div>
    );
  }
  const p = profile.body.data;
  const clinicOptions: ClinicOption[] = clinics.ok ? clinics.body.data.items.map((c) => ({ id: c._id, name: c.name })) : [];
  const rows: SessionRow[] = (sessions.ok ? sessions.body.data : []).map((s) => {
    const device = describeDevice(s.userAgent);
    return {
      id: String(s.id),
      device: `${device.browser} on ${device.os}`,
      mobile: device.mobile,
      ip: s.ip ?? "unknown",
      lastActive: formatDateTime(s.lastUsedAt ?? s.createdAt),
      signedIn: formatDateTime(s.createdAt),
      current: s.current,
      remembered: Boolean(s.rememberMe),
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" description="Your details, how we contact you, and where you're signed in." />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-6 xl:order-2">
          <section aria-labelledby="pid" className="rounded-2xl border-2 border-primary bg-brand-soft p-4 sm:p-6">
            <h2 id="pid" className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <IdCard className="size-5 text-brand" aria-hidden />
              Your Patient ID
            </h2>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-[2rem] leading-none font-semibold tracking-[0.15em] tabular">{p.patientId ?? "-"}</p>
              {p.patientId && <CopyId value={p.patientId} />}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">You sign in with this number and a code we send you. Show it at the clinic desk.</p>
          </section>

          <Panel id="photo" icon={Camera} title="Profile photo">
            <AvatarUpload initials={initialsOf(user.name)} version={user.avatarVersion ?? null} />
          </Panel>

          <Panel id="contact" icon={Phone} title="Mobile and email">
            <ContactChange mobile={p.mobile ?? null} email={p.email ?? null} />
          </Panel>

          <Panel id="push" icon={BellRing} title="Browser notifications">
            <PushToggle />
          </Panel>

          <Panel id="devices" icon={MonitorSmartphone} title="Signed-in devices">
            {sessions.ok ? <SessionsList sessions={rows} signInPath="/patient-login" /> : <p className="text-muted-foreground">We couldn&apos;t load your devices. Refresh the page to try again.</p>}
          </Panel>
        </div>

        <div className="min-w-0 xl:order-1">
          <CompleteProfileForm profile={p} clinics={clinicOptions} mode="edit" />
        </div>
      </div>
    </div>
  );
}

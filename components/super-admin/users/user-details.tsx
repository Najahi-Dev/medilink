"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Building2, CircleAlert, Eye, KeyRound, LogOut, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { StatusBadge } from "@/components/status-badge";
import { TemporaryPassword } from "@/components/super-admin/clinic-admins/temporary-password";
import type { ClinicRef } from "@/components/super-admin/clinic-admins/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ApiError, apiFetch } from "@/lib/api/client";
import { formatCount, formatDateTime, formatLongDate } from "@/lib/format";
import { DeleteUserButton } from "@/components/super-admin/delete-forever";
import { ChangeClinicDialog } from "./change-clinic-dialog";
import { ChangeRoleDialog } from "./change-role-dialog";
import { RoleBadge, UserStatus } from "./user-badges";
import { ROLE_NAME, isStaff, type UserDetail, type UserRow } from "./types";

// Detail panel for one account (S5): profile, clinics, sessions, and every action a super admin
// can take on it: change role, reset password, sign out everywhere, deactivate / reactivate.

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function UserDetails({ row, clinics }: { row: UserRow; clinics: ClinicRef[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<UserDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [roleOpen, setRoleOpen] = useState(false);
  const [clinicOpen, setClinicOpen] = useState(false);
  const [reset, setReset] = useState<{ email: string; temporaryPassword?: string } | null>(null);

  const load = async () => {
    setLoadError(null);
    try {
      const result = await apiFetch<{ data: UserDetail }>(`/api/v1/users/${row.id}`);
      setUser(result.data);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : "We couldn't reach MediLink. Check your connection and try again.");
    }
  };
  const refresh = () => {
    void load();
    router.refresh();
  };

  const protectedAccount = row.role === "super_admin";
  const staff = isStaff(row.role);

  const resetPassword = async () => {
    const result = await apiFetch<{ data: { email: string; temporaryPassword?: string } }>(`/api/v1/users/${row.id}/reset-password`, { method: "POST" });
    setReset(result.data);
    refresh();
  };
  const signOutEverywhere = async () => {
    await apiFetch(`/api/v1/users/${row.id}/logout-all`, { method: "POST" });
    toast.success(`${row.name} is signed out on every device`);
    refresh();
  };
  const setActive = async (isActive: boolean) => {
    // Doctors go through the doctor endpoints so their future appointments are cancelled and patients told.
    if (user?.doctor && !isActive) {
      await apiFetch(`/api/v1/doctors/${user.doctor.id}`, { method: "DELETE", json: { strategy: "cancel" } });
    } else if (user?.doctor && isActive) {
      await apiFetch(`/api/v1/doctors/${user.doctor.id}/active`, { method: "PATCH", json: { isActive: true } });
    } else {
      await apiFetch(`/api/v1/users/${row.id}/active`, { method: "PATCH", json: { isActive } });
    }
    toast.success(isActive ? `${row.name} can sign in again` : `${row.name} deactivated`);
    refresh();
  };

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) void load();
          else {
            setUser(null);
            setLoadError(null);
          }
        }}
      >
        <SheetTrigger render={<Button variant="ghost" size="icon" aria-label={`View ${row.name}`} title="View details" />}>
          <Eye aria-hidden className="text-brand" />
        </SheetTrigger>
        <SheetContent title={row.name} description={<RoleBadge role={row.role} />}>
          {loadError ? (
            <Alert variant="error" role="alert">
              <CircleAlert aria-hidden />
              <AlertTitle>We couldn&apos;t load this account</AlertTitle>
              <AlertDescription>
                {loadError}{" "}
                <button type="button" className="font-medium underline underline-offset-4" onClick={() => void load()}>
                  Try again
                </button>
              </AlertDescription>
            </Alert>
          ) : !user ? (
            <div className="flex justify-center py-16">
              <Loader size="md" label="Loading account details" className="text-primary" />
            </div>
          ) : (
            <div className="space-y-8">
              <section aria-labelledby={`acct-${row.id}`}>
                <h3 id={`acct-${row.id}`} className="text-base font-semibold">
                  Account
                </h3>
                <dl className="mt-1 divide-y">
                  <Row label="Status">
                    <UserStatus user={user} />
                  </Row>
                  {user.email && (
                    <Row label="Email">
                      <span className="break-all">{user.email}</span>
                    </Row>
                  )}
                  {user.mobile && (
                    <Row label="Phone">
                      <span className="tabular">{user.mobile}</span>
                    </Row>
                  )}
                  {user.patientId && (
                    <Row label="Patient ID">
                      <span className="font-mono">{user.patientId}</span>
                    </Row>
                  )}
                  {user.nic && (
                    <Row label="NIC">
                      <span className="font-mono">{user.nic}</span>
                    </Row>
                  )}
                  <Row label="Last sign-in">
                    {user.lastLoginAt ? <span className="tabular">{formatDateTime(user.lastLoginAt)}</span> : <span className="text-muted-foreground">Never</span>}
                  </Row>
                  <Row label="Signed in on">
                    <span className="tabular">
                      {formatCount(user.activeSessions)} {user.activeSessions === 1 ? "device" : "devices"}
                    </span>
                  </Row>
                  {protectedAccount && (
                    <Row label="Two-step sign-in">{user.mfaEnabled ? "On (authenticator app)" : <span className="text-muted-foreground">Not set up yet</span>}</Row>
                  )}
                  <Row label="Created">
                    <span className="tabular">{formatLongDate(new Date(user.createdAt))}</span>
                  </Row>
                </dl>
              </section>

              {(user.clinics.length > 0 || staff) && (
                <section aria-labelledby={`clinics-${row.id}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 id={`clinics-${row.id}`} className="text-base font-semibold">
                      {user.role === "patient" ? "Registered at" : "Clinics"}
                    </h3>
                    {staff && user.isActive && (
                      <Button variant="outline" size="sm" onClick={() => setClinicOpen(true)} className="h-12 pointer-fine:h-9">
                        <Building2 aria-hidden className="text-brand" />
                        {user.clinics.some((clinic) => clinic.membershipActive) ? "Change clinic" : "Assign clinic"}
                      </Button>
                    )}
                  </div>
                  {staff && !user.clinics.length && <p className="mt-2 text-muted-foreground">Not assigned to a clinic yet.</p>}
                  <ul className="mt-3 space-y-2 empty:hidden">
                    {user.clinics.map((clinic) => (
                      <li key={`${clinic.id}-${clinic.role}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3">
                        <span className="min-w-0 break-words">
                          {clinic.name} <span className="font-mono text-xs text-muted-foreground">{clinic.code}</span>
                          {user.role !== "patient" && <span className="block text-sm text-muted-foreground">{ROLE_NAME[clinic.role]}</span>}
                        </span>
                        {!clinic.isActive ? (
                          <StatusBadge status="cancelled">Clinic inactive</StatusBadge>
                        ) : !clinic.membershipActive ? (
                          <StatusBadge status="booked">Previous</StatusBadge>
                        ) : (
                          <StatusBadge status="confirmed">Current</StatusBadge>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section aria-labelledby={`actions-${row.id}`}>
                <h3 id={`actions-${row.id}`} className="text-base font-semibold">
                  Actions
                </h3>
                {protectedAccount ? (
                  <p className="mt-2 max-w-[55ch] text-muted-foreground">
                    Super admin accounts can&apos;t be changed here. Each super admin manages their own password, two-step sign-in and devices from Profile &amp; security.
                  </p>
                ) : (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {staff && user.isActive && (
                      <Button variant="outline" size="lg" className="justify-start" onClick={() => setRoleOpen(true)}>
                        <ArrowLeftRight aria-hidden className="text-brand" />
                        Change role
                      </Button>
                    )}
                    {staff && (
                      <ConfirmDialog
                        icon={KeyRound}
                        trigger={
                          <Button variant="outline" size="lg" className="justify-start">
                            <KeyRound aria-hidden className="text-status-pend-fg" />
                            Reset password
                          </Button>
                        }
                        title={`Reset ${row.name}'s password?`}
                        description="They'll be signed out everywhere and get a new temporary password by email. They must choose a new password at their next sign-in."
                        confirmLabel="Reset password"
                        cancelLabel="Keep current password"
                        onConfirm={resetPassword}
                      />
                    )}
                    <ConfirmDialog
                      icon={LogOut}
                      trigger={
                        <Button variant="outline" size="lg" className="justify-start">
                          <LogOut aria-hidden className="text-brand" />
                          Sign out everywhere
                        </Button>
                      }
                      title={`Sign ${row.name} out everywhere?`}
                      description="Every device they're signed in on is signed out now. They can sign in again straight away with their usual details."
                      confirmLabel="Sign out everywhere"
                      cancelLabel="Keep them signed in"
                      onConfirm={signOutEverywhere}
                    />
                    {user.isActive ? (
                      <ConfirmDialog
                        tone="destructive"
                        icon={UserX}
                        trigger={
                          <Button variant="outline" size="lg" className="justify-start">
                            <UserX aria-hidden className="text-destructive" />
                            Deactivate account
                          </Button>
                        }
                        title={`Deactivate ${row.name}?`}
                        description={
                          user.doctor && user.doctor.upcomingAppointments > 0
                            ? `They'll be signed out and can't sign in until reactivated. Their ${formatCount(user.doctor.upcomingAppointments)} upcoming ${user.doctor.upcomingAppointments === 1 ? "appointment is" : "appointments are"} cancelled and the patients told. Nothing is deleted.`
                            : "They'll be signed out and can't sign in until reactivated. Nothing is deleted."
                        }
                        requireText={user.doctor && user.doctor.upcomingAppointments > 0 ? row.name : undefined}
                        confirmLabel="Deactivate account"
                        cancelLabel="Keep active"
                        onConfirm={() => setActive(false)}
                      />
                    ) : (
                      <ConfirmDialog
                        icon={UserCheck}
                        trigger={
                          <Button variant="outline" size="lg" className="justify-start">
                            <UserCheck aria-hidden className="text-status-avail-fg" />
                            Reactivate account
                          </Button>
                        }
                        title={`Reactivate ${row.name}?`}
                        description="They can sign in again with their existing details."
                        confirmLabel="Reactivate account"
                        cancelLabel="Keep inactive"
                        onConfirm={() => setActive(true)}
                      />
                    )}
                    <DeleteUserButton id={row.id} name={row.name} onDeleted={() => setOpen(false)} />
                  </div>
                )}
              </section>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {user && staff && <ChangeRoleDialog user={user} clinics={clinics} open={roleOpen} onOpenChange={setRoleOpen} onChanged={refresh} />}
      {user && staff && <ChangeClinicDialog user={user} clinics={clinics} open={clinicOpen} onOpenChange={setClinicOpen} onChanged={refresh} />}

      <Dialog open={reset !== null} onOpenChange={(next) => !next && setReset(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Password reset</DialogTitle>
          </DialogHeader>
          {reset && <TemporaryPassword email={reset.email} password={reset.temporaryPassword} />}
          <DialogFooter>
            <Button size="lg" onClick={() => setReset(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

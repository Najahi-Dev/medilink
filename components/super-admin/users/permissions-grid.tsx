"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Lock, Minus, Pencil, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";
import { formatCount } from "@/lib/format";
import { RoleBadge } from "./user-badges";
import { ROLE_NAME, ROLE_ORDER, type BackendRole } from "./types";

// Permissions grid (S5). Read-only until "Edit permissions"; then every cell the backend allows
// becomes a checkbox. The super admin column is locked (nobody can lock the system out) and cells
// a role can never have show a dash. Changes are saved together after a confirmation.

export type PermissionRow = {
  key: string;
  area: string;
  label: string;
  roles: Record<BackendRole, { allowed: boolean; editable: boolean }>;
};

type Change = { role: BackendRole; key: string; allowed: boolean };
const id = (role: string, key: string) => `${role}:${key}`;

function ReadCell({ role, allowed, eligible }: { role: BackendRole; allowed: boolean; eligible: boolean }) {
  if (allowed && role === "super_admin")
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-status-avail-fg">
        <Check className="size-4" aria-hidden />
        Yes
      </span>
    );
  if (allowed)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-status-conf-border bg-status-conf-bg px-2 py-0.5 text-xs font-semibold tracking-[0.02em] whitespace-nowrap text-status-conf-fg">
        <Check className="size-3.5" aria-hidden />
        Own only
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      <Minus className="size-4" aria-hidden />
      <span className={cn(eligible ? "text-xs font-semibold tracking-[0.02em]" : "sr-only")}>{eligible ? "Off" : "No"}</span>
    </span>
  );
}

export function PermissionsGrid({ initial }: { initial: PermissionRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, boolean>>({});

  const changes = useMemo<Change[]>(
    () =>
      rows.flatMap((row) =>
        ROLE_ORDER.filter((role) => id(role, row.key) in draft && draft[id(role, row.key)] !== row.roles[role].allowed).map((role) => ({
          role,
          key: row.key,
          allowed: draft[id(role, row.key)],
        })),
      ),
    [rows, draft],
  );

  const valueOf = (row: PermissionRow, role: BackendRole) => draft[id(role, row.key)] ?? row.roles[role].allowed;
  const labelOf = (key: string) => rows.find((row) => row.key === key)?.label ?? key;

  const discard = () => {
    setDraft({});
    setEditing(false);
  };

  const save = async () => {
    const result = await apiFetch<{ data: { permissions: PermissionRow[] } }>("/api/v1/roles/permissions", {
      method: "PATCH",
      json: { changes },
    });
    setRows(result.data.permissions);
    setDraft({});
    setEditing(false);
    toast.success(`${formatCount(changes.length)} permission ${changes.length === 1 ? "change" : "changes"} saved`);
    router.refresh();
  };

  return (
    <div className={cn("space-y-4", editing && "pb-44 sm:pb-28")}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="perm-title" className="text-[1.375rem] font-semibold tracking-[-0.015em]">
            What each role can do
          </h2>
          <p className="mt-1 max-w-[65ch] text-muted-foreground">
            {editing
              ? "Tick or untick a box to switch a permission on or off for everyone with that role. Changes apply after you save."
              : "Switch permissions on or off for a whole role. Super admins always keep every permission, and a dash means the system can't give that permission to the role."}
          </p>
        </div>
        {!editing && (
          <Button variant="outline" onClick={() => setEditing(true)}>
            <Pencil aria-hidden className="text-status-pend-fg" />
            Edit permissions
          </Button>
        )}
      </div>

      <div className="relative overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[46rem] text-left text-sm">
          <caption className="sr-only">
            Permissions by role. &quot;Own only&quot; means limited to their own clinic or their own records.{editing && " Editing: tick a box to switch a permission on."}
          </caption>
          <thead className="border-b bg-surface-subtle">
            <tr>
              <th scope="col" className="sticky left-0 z-10 min-w-44 bg-surface-subtle px-4 py-3 font-semibold">
                Permission
              </th>
              {ROLE_ORDER.map((role) => (
                <th key={role} scope="col" className="px-3 py-3 font-semibold whitespace-nowrap">
                  <RoleBadge role={role} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row, index) => (
              <Fragment key={row.key}>
                <tr>
                  <th scope="row" className="sticky left-0 z-10 min-w-44 bg-card px-4 py-3 font-normal">
                    {(index === 0 || rows[index - 1].area !== row.area) && (
                      <span className="block text-xs font-semibold tracking-[0.02em] text-muted-foreground">{row.area}</span>
                    )}
                    <span className="block font-medium">{row.label}</span>
                  </th>
                  {ROLE_ORDER.map((role) => {
                    const state = row.roles[role];
                    const value = valueOf(row, role);
                    const changed = value !== state.allowed;
                    if (!editing || !state.editable) {
                      return (
                        <td key={role} className="px-3 py-3">
                          {editing && role === "super_admin" && state.allowed ? (
                            <span className="inline-flex items-center gap-1.5 text-muted-foreground" title="Super admins always keep every permission">
                              <Lock className="size-4" aria-hidden />
                              <span className="text-xs font-semibold tracking-[0.02em]">Always on</span>
                            </span>
                          ) : (
                            <ReadCell role={role} allowed={state.allowed} eligible={state.editable} />
                          )}
                        </td>
                      );
                    }
                    return (
                      <td key={role} className="px-1.5 py-1.5">
                        <label
                          className={cn(
                            "flex min-h-12 cursor-pointer items-center gap-2 rounded-lg px-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-fine:min-h-10",
                            changed && "bg-status-pend-bg ring-1 ring-status-pend-border ring-inset",
                          )}
                        >
                          <input
                            type="checkbox"
                            className="size-5 shrink-0 accent-primary"
                            checked={value}
                            onChange={(event) => {
                              const next = event.currentTarget.checked;
                              setDraft((current) => ({ ...current, [id(role, row.key)]: next }));
                            }}
                          />
                          <span className={cn("text-xs font-semibold tracking-[0.02em]", value ? "text-foreground" : "text-muted-foreground")}>
                            {value ? "On" : "Off"}
                            <span className="sr-only">
                              : {ROLE_NAME[role]}, {row.label}
                              {changed ? ", changed" : ""}
                            </span>
                          </span>
                        </label>
                      </td>
                    );
                  })}
                </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-safe shadow-[0_-4px_16px_rgb(15_23_42/0.06)] backdrop-blur supports-[backdrop-filter]:bg-card/85 lg:left-64">
          <div className="mx-auto flex max-w-screen-2xl flex-col gap-3 px-4 pt-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p role="status" aria-live="polite" className="text-sm font-medium">
              {changes.length === 0 ? "No changes yet" : `${formatCount(changes.length)} unsaved ${changes.length === 1 ? "change" : "changes"}`}
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="outline" size="lg" onClick={discard}>
                {changes.length ? "Discard changes" : "Stop editing"}
              </Button>
              <ConfirmDialog
                icon={ShieldCheck}
                trigger={
                  <Button size="lg" disabled={changes.length === 0}>
                    Save changes
                  </Button>
                }
                title="Save permission changes?"
                description="These apply to everyone with the role, from their next action. Anyone using a feature you switch off will see a message that their role isn't allowed to do it."
                confirmLabel="Save changes"
                cancelLabel="Keep editing"
                onConfirm={save}
              >
                <ul className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border bg-surface-subtle p-3 text-sm">
                  {changes.map((change) => (
                    <li key={id(change.role, change.key)} className="flex flex-wrap items-baseline gap-x-1.5">
                      <span className="font-semibold">{ROLE_NAME[change.role]}:</span>
                      <span>{labelOf(change.key)}</span>
                      <span className={cn("font-semibold", change.allowed ? "text-status-avail-fg" : "text-status-canc-fg")}>
                        → {change.allowed ? "on" : "off"}
                      </span>
                    </li>
                  ))}
                </ul>
              </ConfirmDialog>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

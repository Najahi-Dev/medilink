"use client";

import { Eye } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ROLE_NAME } from "@/components/super-admin/users/types";
import { formatDateTime } from "@/lib/format";
import { describeDevice } from "@/lib/user-agent";
import { actionLabel, type AuditRow } from "./labels";

// One audit event (S7): who, what, when, where from, and a before / after table of the fields
// that changed. Read-only: audit entries can never be edited.

const NOISE = new Set(["_id", "__v", "id", "createdAt", "updatedAt"]);

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const show = (value: unknown) => {
  if (value === undefined) return null;
  if (value === null || value === "") return "-";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
};

const deviceText = (userAgent: string) => {
  const device = describeDevice(userAgent);
  return `${device.browser} on ${device.os}`;
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 py-3 sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function AuditDetails({ row }: { row: AuditRow }) {
  const before = asRecord(row.before);
  const after = asRecord(row.after);
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => !NOISE.has(key)).sort();
  const changes = keys.map((key) => {
    const was = show(before[key]);
    const now = show(after[key]);
    return { key, was, now, changed: JSON.stringify(before[key]) !== JSON.stringify(after[key]) };
  });
  const changedCount = changes.filter((change) => change.changed).length;

  return (
    <Sheet>
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label={`View details of ${actionLabel(row.action)}`} title="View details" />}>
        <Eye aria-hidden className="text-brand" />
      </SheetTrigger>
      <SheetContent title={actionLabel(row.action)} description={<span className="font-mono text-xs">{row.action}</span>}>
        <div className="space-y-8">
          <section aria-label="Event">
            <dl className="divide-y">
              <Field label="When">
                <span className="tabular">{formatDateTime(row.createdAt)}</span>
                {row.offHours && <span className="ml-2 text-sm text-status-pend-fg">(out of hours)</span>}
              </Field>
              <Field label="Result">
                {row.result === "failure" ? <StatusBadge status="cancelled">Failed</StatusBadge> : <StatusBadge status="confirmed">Succeeded</StatusBadge>}
                {row.flagged && <StatusBadge status="pending" className="ml-2">Flagged</StatusBadge>}
              </Field>
              <Field label="Done by">
                {row.actor ? (
                  <>
                    {row.actor.name}
                    {row.actor.email && <span className="block text-sm break-all text-muted-foreground">{row.actor.email}</span>}
                  </>
                ) : (
                  <span className="text-muted-foreground">Not signed in</span>
                )}
                <span className="block text-sm text-muted-foreground">{row.actorRole === "anonymous" ? "No role" : ROLE_NAME[row.actorRole]}</span>
              </Field>
              {row.subject && (
                <Field label="About">
                  {row.subject.name}
                  {row.subject.email && <span className="block text-sm break-all text-muted-foreground">{row.subject.email}</span>}
                </Field>
              )}
              <Field label="Record">
                {row.entity}
                {row.entityId && <span className="block font-mono text-xs break-all text-muted-foreground">{row.entityId}</span>}
              </Field>
              {row.clinic && (
                <Field label="Clinic">
                  {row.clinic.name} <span className="font-mono text-xs text-muted-foreground">{row.clinic.code}</span>
                </Field>
              )}
              <Field label="From">
                <span className="font-mono text-sm">{row.ip ?? "-"}</span>
                {row.userAgent && <span className="block text-sm text-muted-foreground">{deviceText(row.userAgent)}</span>}
              </Field>
            </dl>
          </section>

          <section aria-labelledby={`changes-${row.id}`}>
            <h3 id={`changes-${row.id}`} className="text-base font-semibold">
              Before and after
            </h3>
            {changes.length === 0 ? (
              <p className="mt-2 text-muted-foreground">This event didn&apos;t record any field values.</p>
            ) : (
              <>
                <p className="mt-1 text-sm text-muted-foreground">
                  <span className="tabular">{changedCount}</span> {changedCount === 1 ? "field" : "fields"} changed. Changed rows are highlighted.
                </p>
                <div className="relative mt-3 overflow-x-auto rounded-xl border">
                  <table className="w-full min-w-[28rem] text-left text-sm">
                    <thead className="border-b bg-surface-subtle">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-semibold">Field</th>
                        <th scope="col" className="px-3 py-2 font-semibold">Before</th>
                        <th scope="col" className="px-3 py-2 font-semibold">After</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {changes.map((change) => (
                        <tr key={change.key} className={change.changed ? "bg-status-pend-bg" : undefined}>
                          <th scope="row" className="px-3 py-2 align-top font-mono text-xs font-medium">
                            {change.key}
                            {change.changed && <span className="sr-only"> (changed)</span>}
                          </th>
                          <td className="px-3 py-2 align-top">
                            <pre className="font-mono text-xs break-all whitespace-pre-wrap text-muted-foreground">{change.was ?? "(not recorded)"}</pre>
                          </td>
                          <td className="px-3 py-2 align-top">
                            <pre className="font-mono text-xs break-all whitespace-pre-wrap">{change.now ?? "(not recorded)"}</pre>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}

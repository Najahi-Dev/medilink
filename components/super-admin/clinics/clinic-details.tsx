import Link from "next/link";
import { CalendarDays, Mail, MapPin, Phone, Stethoscope, UserCog } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { formatClockTime, formatCount, formatDayOfWeek } from "@/lib/format";
import { mapLink, normaliseHours, type ClinicSummary } from "./types";

// Read-only clinic details shown in the "View" side panel.
export function ClinicDetails({ clinic }: { clinic: ClinicSummary }) {
  const map = mapLink(clinic.location);
  const hours = clinic.openingHours?.length ? normaliseHours(clinic.openingHours) : null;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={clinic.isActive ? "confirmed" : "cancelled"}>{clinic.isActive ? "Active" : "Inactive"}</StatusBadge>
        <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 font-mono text-xs font-semibold">{clinic.code}</span>
      </div>

      <section className="space-y-2">
        <h3 className="text-base font-semibold">Contact</h3>
        <ul className="space-y-2 text-sm">
          <li className="flex gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <span className="break-words">
              {[clinic.address, clinic.city].filter(Boolean).join(", ") || "No address yet"}
              {map && (
                <>
                  {" · "}
                  <a href={map} target="_blank" rel="noreferrer" className="font-medium text-primary underline-offset-4 hover:underline">
                    Open map
                  </a>
                </>
              )}
            </span>
          </li>
          <li className="flex gap-2">
            <Phone className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <span className="tabular">{clinic.phone || "No phone yet"}</span>
          </li>
          <li className="flex gap-2">
            <Mail className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
            <span className="break-all">{clinic.email || "No email yet"}</span>
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold">At a glance</h3>
        <ul className="grid grid-cols-2 gap-3 text-sm">
          <li className="rounded-xl border p-3">
            <Stethoscope className="size-4 text-brand" aria-hidden />
            <p className="tabular mt-1 text-xl font-semibold">{formatCount(clinic.doctorCount)}</p>
            <p className="text-muted-foreground">Active doctors</p>
          </li>
          <li className="rounded-xl border p-3">
            <CalendarDays className="size-4 text-brand" aria-hidden />
            <p className="tabular mt-1 text-xl font-semibold">{formatCount(clinic.upcomingAppointments)}</p>
            <p className="text-muted-foreground">Upcoming appointments</p>
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold">Opening hours</h3>
        {hours ? (
          <ul className="divide-y rounded-xl border text-sm">
            {hours.map((row) => (
              <li key={row.dayOfWeek} className="flex justify-between gap-3 px-3 py-2">
                <span>{formatDayOfWeek(row.dayOfWeek)}</span>
                <span className="tabular text-muted-foreground">
                  {row.isClosed ? "Closed" : `${formatClockTime(row.open)} – ${formatClockTime(row.close)}`}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Not set yet - the clinic is treated as open every day. Edit the clinic to add hours.</p>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold">Clinic admins</h3>
        {clinic.admins.length ? (
          <ul className="space-y-2 text-sm">
            {clinic.admins.map((admin) => (
              <li key={admin.id} className="flex gap-2">
                <UserCog className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                <span className="min-w-0">
                  <span className="font-medium">{admin.name}</span>
                  <span className="block break-all text-muted-foreground">{admin.email}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No clinic admin yet.</p>
        )}
        <Link href="/super-admin/clinic-admins" className={buttonVariants({ variant: "outline" })}>
          <UserCog aria-hidden />
          Manage clinic admins
        </Link>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import { Building2, CalendarDays, CalendarX2, ClipboardList } from "lucide-react";
import { PageHeader, Section, StatTile } from "@/components/page-parts";
import { requireRole } from "@/lib/auth/session";
import { formatCount } from "@/lib/format";
import { getClinicsOverview } from "@/lib/services/dashboard";

export const metadata: Metadata = { title: "Overview — MediLink" };

export default async function SuperAdminHome() {
  const user = await requireRole("super_admin");
  const rows = await getClinicsOverview(user);
  const sum = (key: "today" | "cancellations" | "openTickets") => rows.reduce((n, r) => n + r[key], 0);

  return (
    <div className="space-y-8">
      <PageHeader title="System overview" description="Activity across all clinics." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Clinics" value={rows.length} icon={Building2} />
        <StatTile label="Appointments today" value={sum("today")} icon={CalendarDays} />
        <StatTile label="Cancellations & no-shows" value={sum("cancellations")} icon={CalendarX2} />
        <StatTile label="Open tickets" value={sum("openTickets")} icon={ClipboardList} />
      </div>

      <Section title="Clinics">
        {/* Cards on phones, a table from md up — never page-level horizontal scroll. */}
        <ul className="space-y-3 md:hidden">
          {rows.map(({ clinic, ...r }) => (
            <li key={clinic.id} className="rounded-xl border bg-card p-4">
              <h3 className="text-lg font-semibold tracking-[-0.01em]">{clinic.name}</h3>
              <p className="text-sm break-words text-muted-foreground">{clinic.address}</p>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Today</dt>
                <dd className="tabular text-right font-medium">{formatCount(r.today)}</dd>
                <dt className="text-muted-foreground">Upcoming</dt>
                <dd className="tabular text-right font-medium">{formatCount(r.upcoming)}</dd>
                <dt className="text-muted-foreground">Cancellations</dt>
                <dd className="tabular text-right font-medium">{formatCount(r.cancellations)}</dd>
                <dt className="text-muted-foreground">Active doctors</dt>
                <dd className="tabular text-right font-medium">{formatCount(r.doctors)}</dd>
              </dl>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-subtle text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Clinic</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Today</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Upcoming</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Cancellations</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Active doctors</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Open tickets</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map(({ clinic, ...r }) => (
                <tr key={clinic.id}>
                  <th scope="row" className="px-4 py-3 font-medium">
                    {clinic.name}
                    <span className="block font-normal text-muted-foreground">{clinic.address}</span>
                  </th>
                  <td className="tabular px-4 py-3 text-right">{formatCount(r.today)}</td>
                  <td className="tabular px-4 py-3 text-right">{formatCount(r.upcoming)}</td>
                  <td className="tabular px-4 py-3 text-right">{formatCount(r.cancellations)}</td>
                  <td className="tabular px-4 py-3 text-right">{formatCount(r.doctors)}</td>
                  <td className="tabular px-4 py-3 text-right">{formatCount(r.openTickets)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}

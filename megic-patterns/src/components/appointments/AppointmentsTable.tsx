import React from 'react';
import { DownloadIcon, PlusIcon, SearchIcon, SearchXIcon } from 'lucide-react';
import { branchFilterOptions } from '../../data/clinic';
import { statusFilterOptions } from '../../data/status';
import { useAppointmentsTable } from '../../hooks/useAppointmentsTable';
import type { Appointment } from '../../types/medilink';
import { Avatar, initialsOf } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Input } from '../ui/Input';
import { Pagination } from '../ui/Pagination';
import { Select } from '../ui/Select';
import { StatusBadge } from '../ui/StatusBadge';
import { TableSkeleton } from '../ui/TableSkeleton';

interface AppointmentsTableProps {
  data: Appointment[];
  loading?: boolean;
}

export function AppointmentsTable({ data, loading = false }: AppointmentsTableProps) {
  const t = useAppointmentsTable(data);

  return (
    <div className="rounded-card border border-line bg-white shadow-card">
      <div className="flex flex-col gap-4 border-b border-line p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink-900">Appointments</h3>
            <p className="text-sm text-ink-500">{loading ? 'Loading appointments…' : `${data.length} this week across 3 branches`}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" leftIcon={<DownloadIcon />}>
              Export
            </Button>
            <Button size="sm" leftIcon={<PlusIcon />}>
              New appointment
            </Button>
          </div>
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="md:w-80">
            <Input
              aria-label="Search appointments"
              placeholder="Search patient, doctor or ID"
              leftIcon={<SearchIcon />}
              value={t.query}
              onChange={(e) => t.setQuery(e.target.value)}
              disabled={loading} />
            
          </div>
          <div className="grid grid-cols-2 gap-3 md:flex">
            <Select label="Status" hideLabel options={statusFilterOptions} value={t.status} onChange={t.setStatus} className="md:w-44" />
            <Select label="Branch" hideLabel options={branchFilterOptions} value={t.branch} onChange={t.setBranch} className="md:w-48" />
          </div>
          {t.hasFilters &&
          <Button variant="ghost" size="sm" onClick={t.reset} className="self-start md:self-auto">
              Clear filters
            </Button>
          }
        </div>
      </div>

      {loading ?
      <TableSkeleton /> :
      t.rows.length === 0 ?
      <EmptyState
        icon={SearchXIcon}
        title={data.length === 0 ? 'No appointments yet' : 'No appointments match'}
        description={
        data.length === 0 ?
        'New bookings from patients and reception will appear here.' :
        'Try a different name or ID, or clear the status and branch filters.'
        }
        action={
        data.length === 0 ?
        <Button leftIcon={<PlusIcon />}>New appointment</Button> :

        <Button variant="outline" onClick={t.reset}>
                Clear filters
              </Button>

        } /> :


      <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-canvas text-xs font-semibold text-ink-500">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Patient</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Doctor</th>
                  <th scope="col" className="hidden px-5 py-3 font-semibold lg:table-cell">Service</th>
                  <th scope="col" className="hidden px-5 py-3 font-semibold xl:table-cell">Branch</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Date & time</th>
                  <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {t.rows.map((a) =>
              <tr key={a.id}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar initials={initialsOf(a.patient)} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink-900">{a.patient}</p>
                          <p className="text-xs text-ink-500">{a.patientId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="whitespace-nowrap text-ink-900">{a.doctor}</p>
                      <p className="text-xs text-ink-500">{a.specialty}</p>
                    </td>
                    <td className="hidden px-5 py-3.5 text-ink-700 lg:table-cell">{a.service}</td>
                    <td className="hidden whitespace-nowrap px-5 py-3.5 text-ink-700 xl:table-cell">{a.branch}</td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <p className="text-ink-900">{a.date}</p>
                      <p className="text-xs tabular-nums text-ink-500">{a.time}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={a.status} />
                    </td>
                  </tr>
              )}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-line md:hidden">
            {t.rows.map((a) =>
          <li key={a.id} className="flex gap-3 px-4 py-4">
                <Avatar initials={initialsOf(a.patient)} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-semibold text-ink-900">{a.patient}</p>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="text-sm text-ink-700">{a.service}</p>
                  <p className="mt-1 text-xs text-ink-500">
                    {a.doctor} · {a.date}, {a.time}
                  </p>
                </div>
              </li>
          )}
          </ul>
        </>
      }

      {!loading && t.total > 0 && <Pagination page={t.page} pageCount={t.pageCount} pageSize={t.pageSize} total={t.total} onChange={t.setPage} />}
    </div>);

}
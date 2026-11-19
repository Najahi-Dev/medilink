import React from 'react';
import { Link } from 'react-router-dom';
import { SearchXIcon } from 'lucide-react';
import { doctorPatients } from '../../../data/doctorPortal';
import type { DoctorAppointmentsState } from '../../../hooks/useDoctorAppointments';
import type { DoctorAppointment } from '../../../types/doctor';
import { TODAY_KEY, apptDateLabel } from '../../../utils/doctorSchedule';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { Pagination } from '../../ui/Pagination';
import { StatusBadge } from '../../ui/StatusBadge';
import { ConsultTypeBadge } from '../ConsultTypeBadge';

interface Props {
  s: DoctorAppointmentsState;
  onConfirm: (a: DoctorAppointment) => void;
}

const openLink =
'inline-flex h-9 items-center rounded-lg border border-line-strong bg-white px-3 text-sm font-semibold text-ink-800 transition-colors duration-150 hover:bg-canvas';

export function DoctorAppointmentsTable({ s, onConfirm }: Props) {
  if (s.listRows.length === 0) {
    return (
      <div className="rounded-card border border-line bg-white shadow-card">
        <EmptyState
          icon={SearchXIcon}
          title="No appointments match"
          description="Try a wider date range or clear the status and type filters."
          action={
          <Button variant="outline" onClick={s.reset}>
              Reset filters
            </Button>
          } />
        
      </div>);

  }

  return (
    <div className="overflow-hidden rounded-card border border-line bg-white shadow-card">
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-canvas text-xs font-semibold text-ink-500">
            <tr>
              {['Date', 'Time', 'Patient', 'Type', 'Reason', 'Status'].map((h) =>
              <th key={h} scope="col" className="whitespace-nowrap px-5 py-3 font-semibold">
                  {h}
                </th>
              )}
              <th scope="col" className="px-5 py-3 text-right font-semibold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {s.pageRows.map((a) => {
              const p = doctorPatients[a.patientId];
              return (
                <tr key={a.id} className="transition-colors duration-150 hover:bg-canvas/60">
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <span className="font-medium text-ink-900">{apptDateLabel(a)}</span>
                    {a.date === TODAY_KEY && <span className="ml-2 rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-primary-700">Today</span>}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 font-semibold tabular-nums text-ink-900">{a.time}</td>
                  <td className="px-5 py-3.5">
                    <p className="whitespace-nowrap font-semibold text-ink-900">{p?.name}</p>
                    <p className="text-xs tabular-nums text-ink-500">ID {p?.id}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <ConsultTypeBadge type={a.type} />
                  </td>
                  <td className="max-w-[220px] px-5 py-3.5">
                    <p className="truncate text-ink-800">{a.reason}</p>
                    <p className="truncate text-xs text-ink-500">{a.service}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-right">
                    <div className="inline-flex gap-2">
                      {a.status === 'pending' &&
                      <Button size="sm" variant="secondary" onClick={() => onConfirm(a)}>
                          Confirm
                        </Button>
                      }
                      <Link to={`/doctor/appointments/${a.id}`} className={openLink} aria-label={`Open ${p?.name}, ${apptDateLabel(a)} ${a.time}`}>
                        Open
                      </Link>
                    </div>
                  </td>
                </tr>);

            })}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-line md:hidden">
        {s.pageRows.map((a) => {
          const p = doctorPatients[a.patientId];
          return (
            <li key={a.id} className="px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold tabular-nums text-ink-900">
                    {apptDateLabel(a)} · {a.time}
                  </p>
                  <p className="truncate text-sm font-medium text-ink-800">{p?.name}</p>
                  <p className="truncate text-xs text-ink-500">{a.reason}</p>
                </div>
                <StatusBadge status={a.status} />
              </div>
              <div className="mt-3 flex items-center gap-2">
                <ConsultTypeBadge type={a.type} />
                <div className="ml-auto flex gap-2">
                  {a.status === 'pending' &&
                  <Button size="sm" variant="secondary" onClick={() => onConfirm(a)}>
                      Confirm
                    </Button>
                  }
                  <Link to={`/doctor/appointments/${a.id}`} className={openLink}>
                    Open
                  </Link>
                </div>
              </div>
            </li>);

        })}
      </ul>

      <Pagination page={s.page} pageCount={s.pageCount} pageSize={s.pageSize} total={s.listRows.length} onChange={s.setPage} />
    </div>);

}
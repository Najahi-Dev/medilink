import React from 'react';
import { format, parseISO } from 'date-fns';
import { InboxIcon, StarIcon } from 'lucide-react';
import type { SupportRequest } from '../../../types/medilink';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { SupportStatusBadge } from '../SupportStatusBadge';

export function SupportRequestList({ requests, onNew }: {requests: SupportRequest[];onNew: () => void;}) {
  if (requests.length === 0) {
    return (
      <div className="rounded-card border border-line bg-white shadow-card">
        <EmptyState icon={InboxIcon} title="No requests yet" description="Questions, complaints and feedback you send will be tracked here." action={<Button onClick={onNew}>New request</Button>} />
      </div>);

  }

  return (
    <div className="overflow-hidden rounded-card border border-line bg-white shadow-card">
      <table className="hidden w-full text-left text-sm md:table">
        <thead className="bg-canvas text-xs font-semibold text-ink-500">
          <tr>
            <th scope="col" className="px-5 py-3 font-semibold">Reference</th>
            <th scope="col" className="px-5 py-3 font-semibold">Type</th>
            <th scope="col" className="px-5 py-3 font-semibold">Subject</th>
            <th scope="col" className="px-5 py-3 font-semibold">Date</th>
            <th scope="col" className="px-5 py-3 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {requests.map((r) =>
          <tr key={r.ref}>
              <td className="whitespace-nowrap px-5 py-4 font-semibold tabular-nums text-ink-900">{r.ref}</td>
              <td className="whitespace-nowrap px-5 py-4 text-ink-700">{r.type}</td>
              <td className="px-5 py-4">
                <p className="font-medium text-ink-900">{r.subject}</p>
                <p className="flex items-center gap-1 text-xs text-ink-500">
                  {r.clinic}
                  {r.rating &&
                <span className="ml-1 inline-flex items-center gap-0.5">
                      · <StarIcon className="h-3 w-3 fill-pending-dot text-pending-dot" aria-hidden /> {r.rating}/5
                    </span>
                }
                </p>
              </td>
              <td className="whitespace-nowrap px-5 py-4 text-ink-700">{format(parseISO(r.date), 'd MMM yyyy')}</td>
              <td className="px-5 py-4">
                <SupportStatusBadge status={r.status} />
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <ul className="divide-y divide-line md:hidden">
        {requests.map((r) =>
        <li key={r.ref} className="px-4 py-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold tabular-nums text-ink-500">
                {r.ref} · {r.type}
              </span>
              <SupportStatusBadge status={r.status} />
            </div>
            <p className="mt-1 font-semibold text-ink-900">{r.subject}</p>
            <p className="text-xs text-ink-500">
              {r.clinic} · {format(parseISO(r.date), 'd MMM yyyy')}
            </p>
          </li>
        )}
      </ul>
    </div>);

}
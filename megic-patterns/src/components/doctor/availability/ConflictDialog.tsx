import React, { useState } from 'react';
import { TriangleAlertIcon } from 'lucide-react';
import { doctorPatients } from '../../../data/doctorPortal';
import type { BlockedPeriod, DoctorAppointment } from '../../../types/doctor';
import { apptDateLabel, formatBlockRange } from '../../../utils/doctorSchedule';
import { wait } from '../../../utils/wait';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { StatusBadge } from '../../ui/StatusBadge';

interface Props {
  block: BlockedPeriod | null;
  conflicts: DoctorAppointment[];
  onClose: () => void;
  onBlockAndNotify: () => void;
  onRescheduleFirst: () => void;
}

export function ConflictDialog({ block, conflicts, onClose, onBlockAndNotify, onRescheduleFirst }: Props) {
  const [busy, setBusy] = useState(false);
  const n = conflicts.length;

  return (
    <Modal
      open={Boolean(block)}
      onClose={busy ? () => undefined : onClose}
      title={`${n} booked appointment${n === 1 ? '' : 's'} in this period`}
      description={block ? `${formatBlockRange(block)} · ${block.reason}. Choose what happens to these patients before the time is blocked.` : undefined}
      icon={
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-warning-50 text-warning-600" aria-hidden>
          <TriangleAlertIcon className="h-5 w-5" />
        </span>
      }
      footer={
      <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="outline" onClick={onRescheduleFirst} disabled={busy}>
            Reschedule them first
          </Button>
          <Button
          variant="danger"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            await wait(900);
            setBusy(false);
            onBlockAndNotify();
          }}>
          
            Block and notify patients
          </Button>
        </>
      }>
      
      <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-lg border border-line" aria-label="Affected appointments">
        {conflicts.map((a) => {
          const p = doctorPatients[a.patientId];
          return (
            <li key={a.id} className="flex items-center gap-3 px-4 py-3">
              <div className="w-24 shrink-0">
                <p className="text-sm font-semibold text-ink-900">{apptDateLabel(a)}</p>
                <p className="text-xs tabular-nums text-ink-500">{a.time}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-900">{p?.name}</p>
                <p className="truncate text-xs text-ink-500">{a.reason}</p>
              </div>
              <StatusBadge status={a.status} />
            </li>);

        })}
      </ul>
      <p className="mt-3 text-sm text-ink-600">
        <span className="font-semibold text-ink-900">Block and notify</span> cancels these appointments and sends each patient an SMS and email with a link to rebook.
      </p>
    </Modal>);

}
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BlockedPeriodsCard } from '../../components/doctor/availability/BlockedPeriodsCard';
import { BlockTimeForm } from '../../components/doctor/availability/BlockTimeForm';
import { ConflictDialog } from '../../components/doctor/availability/ConflictDialog';
import { WeeklySchedule } from '../../components/doctor/availability/WeeklySchedule';
import { StaffPage } from '../../components/doctor/StaffPage';
import { PageHeader } from '../../components/patient/PageHeader';
import { useDoctorData } from '../../contexts/DoctorDataContext';
import type { BlockedPeriod, DoctorAppointment } from '../../types/doctor';
import { findConflicts, formatBlockRange } from '../../utils/doctorSchedule';
import { notify } from '../../utils/notify';

export function ManageAvailability() {
  const { appointments, addBlock } = useDoctorData();
  const navigate = useNavigate();
  const [pending, setPending] = useState<BlockedPeriod | null>(null);
  const [conflicts, setConflicts] = useState<DoctorAppointment[]>([]);
  const [resetKey, setResetKey] = useState(0);

  const tryBlock = (block: BlockedPeriod) => {
    const found = findConflicts(block, appointments);
    if (found.length) {
      setConflicts(found);
      setPending(block);
      return;
    }
    addBlock(block);
    setResetKey((k) => k + 1);
    notify({ tone: 'success', title: 'Time blocked', description: `${block.reason} · ${formatBlockRange(block)}` });
  };

  return (
    <StaffPage>
      <PageHeader title="Availability" subtitle="Set when patients can book you, and block time for leave or other commitments." />
      <div className="space-y-6">
        <WeeklySchedule />
        <div className="grid items-start gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
          <BlockTimeForm onSubmit={tryBlock} resetKey={resetKey} />
          <BlockedPeriodsCard />
        </div>
      </div>

      <ConflictDialog
        block={pending}
        conflicts={conflicts}
        onClose={() => setPending(null)}
        onRescheduleFirst={() => {
          if (!pending) return;
          const params = new URLSearchParams({ from: pending.from, to: pending.to });
          setPending(null);
          notify({ tone: 'info', title: 'Reschedule, then block', description: 'Open each appointment and use Reschedule. Come back to block the time once they’ve moved.' });
          navigate(`/doctor/appointments?${params.toString()}`);
        }}
        onBlockAndNotify={() => {
          if (!pending) return;
          addBlock(pending, conflicts.map((c) => c.id));
          notify({ tone: 'success', title: 'Time blocked, patients notified', description: `${conflicts.length} appointment${conflicts.length === 1 ? '' : 's'} cancelled with a rebooking link.` });
          setPending(null);
          setResetKey((k) => k + 1);
        }} />
      
    </StaffPage>);

}
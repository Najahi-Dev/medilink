import React, { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { ArrowRightIcon } from 'lucide-react';
import { DateStrip } from '../../components/patient/DateStrip';
import { PageContainer } from '../../components/patient/PageContainer';
import { PageHeader } from '../../components/patient/PageHeader';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { SlotLegend } from '../../components/ui/SlotLegend';
import { TimeSlotGrid } from '../../components/ui/TimeSlotGrid';
import { CANCELLATION_POLICY } from '../../data/patientPortal';
import { usePatientData } from '../../contexts/PatientDataContext';
import type { TimeSlot } from '../../types/medilink';
import { formatApptDate, hoursUntil, isUpcoming, locationLabel } from '../../utils/appointments';
import { notify } from '../../utils/notify';
import { getSlotsForDate } from '../../utils/schedule';
import { wait } from '../../utils/wait';

export function RescheduleAppointment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { appointments, rescheduleAppointment } = usePatientData();
  const a = appointments.find((x) => x.id === id);
  const [date, setDate] = useState<Date>(a ? parseISO(a.date) : new Date());
  const [time, setTime] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const groups = useMemo(
    () =>
    getSlotsForDate(date).map((g) => ({
      ...g,
      slots: g.slots.map((s): TimeSlot => a && s.time === a.time && format(date, 'yyyy-MM-dd') === a.date ? { ...s, state: 'unavailable' } : s)
    })),
    [date, a]
  );

  if (!a || !isUpcoming(a)) return <Navigate to={a ? `/app/appointments/${a.id}` : '/app/appointments'} replace />;

  const late = hoursUntil(a) < 24;
  const newLabel = time ? `${format(date, 'EEE d MMM')} at ${time}` : '';

  return (
    <PageContainer width="medium">
      <PageHeader title="Reschedule" subtitle={`${a.service} with ${a.doctor}`} backTo={`/app/appointments/${a.id}`} backLabel="Appointment" />

      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-card border border-line bg-white p-4 shadow-card">
            <p className="text-xs font-medium text-ink-500">Current time</p>
            <p className="mt-1 text-base font-semibold text-ink-500 line-through decoration-ink-300">
              {formatApptDate(a)} · {a.time}
            </p>
            <p className="text-sm text-ink-600">{locationLabel(a)}</p>
          </div>
          <div className="rounded-card border border-primary-200 bg-primary-50 p-4" aria-live="polite">
            <p className="text-xs font-medium text-primary-800">New time</p>
            <p className="mt-1 text-base font-semibold text-ink-900">{time ? newLabel : 'Choose below'}</p>
            <p className="text-sm text-ink-600">Same doctor and clinic</p>
          </div>
        </div>

        <section className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6" aria-label="Choose a new time">
          <DateStrip
            selected={date}
            onSelect={(d) => {
              setDate(d);
              setTime(null);
            }} />
          
          <div className="mb-3 mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-semibold text-ink-900">{format(date, 'EEEE, d MMMM')}</p>
            <SlotLegend />
          </div>
          <TimeSlotGrid groups={groups} selected={time} onSelect={setTime} />
        </section>

        <Alert tone={late ? 'warning' : 'info'} title={late ? 'Late change: a $10 fee may apply' : 'Free to reschedule'}>
          {CANCELLATION_POLICY} Rescheduled visits need clinic confirmation again.
        </Alert>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 flex justify-end gap-3 border-t border-line bg-white px-4 py-3 md:static md:mt-6 md:border-0 md:bg-transparent md:p-0">
        <Button variant="outline" onClick={() => navigate(`/app/appointments/${a.id}`)}>
          Keep current time
        </Button>
        <Button disabled={!time} onClick={() => setConfirmOpen(true)} rightIcon={<ArrowRightIcon />}>
          Confirm new time
        </Button>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Move your appointment?"
        description={`From ${formatApptDate(a)} at ${a.time} to ${newLabel}. The clinic will reconfirm, usually within 2 hours.`}
        confirmLabel="Reschedule"
        onConfirm={async () => {
          await wait(800);
          rescheduleAppointment(a.id, format(date, 'yyyy-MM-dd'), time ?? a.time);
          notify({ tone: 'success', title: 'Appointment rescheduled', description: `New time: ${newLabel}.` });
          navigate(`/app/appointments/${a.id}`);
        }} />
      
    </PageContainer>);

}
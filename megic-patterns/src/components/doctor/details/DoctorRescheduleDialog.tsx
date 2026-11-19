import React, { useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarClockIcon } from 'lucide-react';
import { TODAY } from '../../../data/clinic';
import { useDoctorData } from '../../../contexts/DoctorDataContext';
import type { DoctorAppointment } from '../../../types/doctor';
import type { TimeSlot } from '../../../types/medilink';
import { isActive, isDateBlocked } from '../../../utils/doctorSchedule';
import { getSlotsForDate } from '../../../utils/schedule';
import { wait } from '../../../utils/wait';
import { DateStrip } from '../../patient/DateStrip';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { TimeSlotGrid } from '../../ui/TimeSlotGrid';

interface Props {
  appointment: DoctorAppointment | null;
  patientName: string;
  onClose: () => void;
  onDone: (date: string, time: string) => void;
}

export function DoctorRescheduleDialog({ appointment, patientName, onClose, onDone }: Props) {
  const { appointments, blocks, reschedule } = useDoctorData();
  const [date, setDate] = useState<Date>(TODAY);
  const [time, setTime] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (appointment) {
      setDate(TODAY);
      setTime(null);
    }
  }, [appointment]);

  const key = format(date, 'yyyy-MM-dd');
  const blocked = isDateBlocked(date, blocks);
  const groups = useMemo(
    () =>
    getSlotsForDate(date).map((g) => ({
      ...g,
      slots: g.slots.map((s): TimeSlot =>
      blocked ? { ...s, state: 'unavailable' } : appointments.some((a) => a.date === key && a.time === s.time && isActive(a)) ? { ...s, state: 'booked' } : s
      )
    })),
    [date, key, blocked, appointments]
  );

  const confirm = async () => {
    if (!appointment || !time) return;
    setBusy(true);
    await wait(700);
    reschedule(appointment.id, key, time, `${format(parseISO(appointment.date), 'EEE d MMM')}, ${appointment.time}`);
    setBusy(false);
    onDone(key, time);
  };

  return (
    <Modal
      open={Boolean(appointment)}
      onClose={busy ? () => undefined : onClose}
      title="Reschedule appointment"
      description={appointment ? `${patientName} · currently ${format(parseISO(appointment.date), 'EEE d MMM')} at ${appointment.time}` : undefined}
      icon={
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-600" aria-hidden>
          <CalendarClockIcon className="h-5 w-5" />
        </span>
      }
      footer={
      <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Back
          </Button>
          <Button onClick={confirm} loading={busy} disabled={!time}>
            {time ? `Move to ${format(date, 'EEE d MMM')}, ${time}` : 'Choose a time'}
          </Button>
        </>
      }>
      
      <div className="max-h-[55vh] space-y-4 overflow-y-auto pb-1">
        <DateStrip
          selected={date}
          onSelect={(d) => {
            setDate(d);
            setTime(null);
          }} />
        
        {blocked && <p className="rounded-lg bg-cancelled-bg px-3 py-2 text-sm font-medium text-cancelled-fg">You’ve blocked this day ({blocked.reason}).</p>}
        <TimeSlotGrid groups={groups} selected={time} onSelect={setTime} />
        <p className="text-xs text-ink-500">The patient gets an SMS and email with the new time. It stays confirmed.</p>
      </div>
    </Modal>);

}
import React, { useEffect, useState } from 'react';
import { CalendarXIcon } from 'lucide-react';
import { CANCELLATION_POLICY, cancelReasons } from '../../data/patientPortal';
import { usePatientData } from '../../contexts/PatientDataContext';
import type { PatientAppointment } from '../../types/medilink';
import { formatApptDate, hoursUntil } from '../../utils/appointments';
import { notify } from '../../utils/notify';
import { wait } from '../../utils/wait';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Textarea';

export function CancelAppointmentDialog({ appointment, onClose }: {appointment: PatientAppointment | null;onClose: () => void;}) {
  const { cancelAppointment } = usePatientData();
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<PatientAppointment | null>(appointment);

  useEffect(() => {
    if (appointment) {
      setShown(appointment);
      setReason('');
      setComment('');
      setError('');
    }
  }, [appointment]);

  const late = shown ? hoursUntil(shown) < 24 : false;

  const confirm = async () => {
    if (!shown) return;
    if (!reason) {
      setError('Choose a reason so the clinic can plan around it.');
      return;
    }
    setBusy(true);
    await wait(800);
    cancelAppointment(shown.id, reason);
    setBusy(false);
    notify({ tone: 'success', title: 'Appointment cancelled', description: `${shown.service} on ${formatApptDate(shown)} has been cancelled.` });
    onClose();
  };

  return (
    <Modal
      open={Boolean(appointment)}
      onClose={busy ? () => undefined : onClose}
      size="sm"
      title="Cancel this appointment?"
      description={shown ? `${shown.service} with ${shown.doctor}, ${formatApptDate(shown, 'EEE d MMM')} at ${shown.time}.` : undefined}
      icon={
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-danger-50 text-danger-600" aria-hidden>
          <CalendarXIcon className="h-5 w-5" />
        </span>
      }
      footer={
      <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Keep appointment
          </Button>
          <Button variant="danger" onClick={confirm} loading={busy}>
            Cancel appointment
          </Button>
        </>
      }>
      
      <div className="space-y-4">
        <div>
          <Select
            label="Reason for cancelling *"
            options={cancelReasons}
            value={reason}
            onChange={(v) => {
              setReason(v);
              setError('');
            }}
            placeholder="Select a reason" />
          
          {error && <p className="mt-1.5 text-xs font-medium text-danger-700">{error}</p>}
        </div>
        <Textarea label="Comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} rows={3} placeholder="Anything the clinic should know" />
        <Alert tone={late ? 'warning' : 'info'} title={late ? 'A $10 late-cancellation fee applies' : 'No cancellation fee'}>
          {CANCELLATION_POLICY}
        </Alert>
      </div>
    </Modal>);

}
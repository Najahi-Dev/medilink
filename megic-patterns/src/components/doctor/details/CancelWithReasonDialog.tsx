import React, { useEffect, useState } from 'react';
import { CalendarXIcon } from 'lucide-react';
import { doctorCancelReasons } from '../../../data/doctorPortal';
import { wait } from '../../../utils/wait';
import { Button } from '../../ui/Button';
import { Checkbox } from '../../ui/Checkbox';
import { Modal } from '../../ui/Modal';
import { Select } from '../../ui/Select';
import { Textarea } from '../../ui/Textarea';

interface Props {
  open: boolean;
  summary: string;
  onClose: () => void;
  onConfirm: (reason: string, note: string) => void;
}

export function CancelWithReasonDialog({ open, summary, onClose, onConfirm }: Props) {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [offerRebook, setOfferRebook] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setReason('');
      setNote('');
      setError('');
      setOfferRebook(true);
    }
  }, [open]);

  const submit = async () => {
    if (!reason) {
      setError('Choose a reason. The patient will see it in their notification.');
      return;
    }
    setBusy(true);
    await wait(700);
    setBusy(false);
    onConfirm(reason, offerRebook ? [note, 'Rebooking link sent'].filter(Boolean).join(' · ') : note);
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      size="sm"
      title="Cancel this appointment?"
      description={summary}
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
          <Button variant="danger" onClick={submit} loading={busy}>
            Cancel appointment
          </Button>
        </>
      }>
      
      <div className="space-y-4">
        <div>
          <Select
            label="Reason *"
            options={doctorCancelReasons}
            value={reason}
            onChange={(v) => {
              setReason(v);
              setError('');
            }}
            placeholder="Select a reason" />
          
          {error &&
          <p className="mt-1.5 text-xs font-medium text-danger-700" role="alert">
              {error}
            </p>
          }
        </div>
        <Textarea label="Note to patient (optional)" rows={3} maxLength={240} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Called into theatre. Reception will offer you the next free slot." />
        <Checkbox checked={offerRebook} onChange={setOfferRebook} label="Send the patient a link to rebook" />
      </div>
    </Modal>);

}
import React, { useState } from 'react';
import { CheckIcon } from 'lucide-react';
import { branches } from '../../../data/clinic';
import { supportTypeOptions } from '../../../data/patientPortal';
import { usePatientData } from '../../../contexts/PatientDataContext';
import type { SupportType } from '../../../types/medilink';
import { formatApptDate } from '../../../utils/appointments';
import { cn } from '../../../utils/cn';
import { notify } from '../../../utils/notify';
import { wait } from '../../../utils/wait';
import { Button } from '../../ui/Button';
import { FileAttachment } from '../../ui/FileAttachment';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { StarRating } from '../../ui/StarRating';
import { Textarea } from '../../ui/Textarea';

interface SupportRequestFormProps {
  initialType?: SupportType;
  initialAppointment?: string;
  onSubmitted: () => void;
}

export function SupportRequestForm({ initialType, initialAppointment, onSubmitted }: SupportRequestFormProps) {
  const { appointments, addSupportRequest, profile } = usePatientData();
  const linked = appointments.find((a) => a.id === initialAppointment);
  const [type, setType] = useState<SupportType | ''>(initialType ?? '');
  const [clinic, setClinic] = useState(linked?.branchId ?? profile.preferredClinic ?? '');
  const [appointmentId, setAppointmentId] = useState(initialAppointment ?? '');
  const [subject, setSubject] = useState(linked && initialType === 'Feedback' ? `Feedback on ${linked.service} with ${linked.doctor}` : '');
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [rating, setRating] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const appointmentOptions = [
  { value: '', label: 'Not related to an appointment' },
  ...appointments.map((a) => ({ value: a.id, label: `${a.service} · ${formatApptDate(a)}`, description: `${a.doctor} · ${a.id}` }))];


  const clear = (k: string) => setErrors((e) => ({ ...e, [k]: '' }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!type) found.type = 'Choose a request type.';
    if (!clinic) found.clinic = 'Choose the clinic this is about.';
    if (subject.trim().length < 4) found.subject = 'Add a short subject.';
    if (message.trim().length < 10) found.message = 'Tell us a little more (at least 10 characters).';
    if (type === 'Feedback' && !rating) found.rating = 'Choose a star rating.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSubmitting(true);
    await wait(900);
    const req = addSupportRequest({
      type: type as SupportType,
      clinic: branches.find((b) => b.value === clinic)?.label ?? clinic,
      subject: subject.trim(),
      message: message.trim(),
      appointmentId: appointmentId || undefined,
      rating: type === 'Feedback' ? rating : undefined
    });
    setSubmitting(false);
    notify({ tone: 'success', title: `Request ${req.ref} submitted`, description: 'We usually reply within one working day.' });
    onSubmitted();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink-800">
          Type<span className="ml-0.5 text-danger-600" aria-hidden>*</span>
        </legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {supportTypeOptions.map((o) => {
            const selected = type === o.value;
            return (
              <label
                key={o.value}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-card border p-4 transition-colors duration-150 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-primary-500/25',
                  selected ? 'border-primary-600 bg-primary-50' : errors.type ? 'border-danger-600' : 'border-line-strong hover:border-ink-300'
                )}>
                
                <input
                  type="radio"
                  name="support-type"
                  checked={selected}
                  onChange={() => {
                    setType(o.value as SupportType);
                    clear('type');
                  }}
                  className="sr-only" />
                
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-ink-900">{o.label}</span>
                  <span className="block text-xs text-ink-600">{o.description}</span>
                </span>
                <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2', selected ? 'border-primary-600 bg-primary-600 text-white' : 'border-line-strong')} aria-hidden>
                  {selected && <CheckIcon className="h-3 w-3" strokeWidth={3} />}
                </span>
              </label>);

          })}
        </div>
        {errors.type && <p className="mt-1.5 text-xs font-medium text-danger-700">{errors.type}</p>}
      </fieldset>

      {type === 'Feedback' && <StarRating value={rating} onChange={(v) => {setRating(v);clear('rating');}} error={errors.rating || undefined} />}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Select label="Clinic *" options={branches} value={clinic} onChange={(v) => {setClinic(v);clear('clinic');}} placeholder="Select a clinic" />
          {errors.clinic && <p className="mt-1.5 text-xs font-medium text-danger-700">{errors.clinic}</p>}
        </div>
        <Select label="Related appointment" options={appointmentOptions} value={appointmentId} onChange={setAppointmentId} />
      </div>
      <Input label="Subject" required maxLength={100} value={subject} onChange={(e) => {setSubject(e.target.value);clear('subject');}} error={errors.subject || undefined} placeholder="e.g. Question about my prescription" />
      <Textarea label="Message" required maxLength={1000} rows={5} value={message} onChange={(e) => {setMessage(e.target.value);clear('message');}} error={errors.message || undefined} placeholder="Share as much detail as you can." />
      <FileAttachment label="Attachment (optional)" files={files} onChange={setFiles} maxFiles={2} />
      <Button type="submit" size="lg" loading={submitting} className="w-full sm:w-auto">
        Submit request
      </Button>
    </form>);

}
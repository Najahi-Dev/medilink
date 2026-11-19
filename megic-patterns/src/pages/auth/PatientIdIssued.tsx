import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRightIcon, CheckIcon, CircleCheckIcon, MailIcon, MessageSquareIcon } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { PatientIdCard } from '../../components/auth/PatientIdCard';
import { Button } from '../../components/ui/Button';
import { registeredPatients } from '../../data/accounts';
import type { PatientRecord } from '../../types/medilink';
import { firstName, maskEmail, maskMobile } from '../../utils/validation';

export function PatientIdIssued() {
  const location = useLocation();
  const navigate = useNavigate();
  const patient: PatientRecord = (location.state as {patient?: PatientRecord;} | null)?.patient ?? registeredPatients[0];

  const sentTo = [
  { icon: MailIcon, text: `Emailed to ${maskEmail(patient.email)}` },
  { icon: MessageSquareIcon, text: `Sent by SMS to ${maskMobile(patient.mobile)}` }];


  return (
    <AuthLayout audience="patient">
      <div className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-50 text-success-600" aria-hidden>
          <CircleCheckIcon className="h-7 w-7" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink-900">You're registered, {firstName(patient.name)}</h1>
        <p className="mt-1.5 text-sm text-ink-600">This is your unique Patient ID. You'll use it with a one-time code to sign in. There's no password.</p>
      </div>

      <div className="mt-6">
        <PatientIdCard id={patient.id} />
      </div>

      <ul className="mt-5 space-y-2.5">
        {sentTo.map(({ icon: Icon, text }) =>
        <li key={text} className="flex items-center gap-3 text-sm text-ink-700">
            <Icon className="h-4 w-4 shrink-0 text-ink-400" aria-hidden />
            <span className="flex-1 tabular-nums">{text}</span>
            <CheckIcon className="h-4 w-4 text-success-600" aria-label="Sent" />
          </li>
        )}
      </ul>
      <p className="mt-5 rounded-lg bg-canvas px-4 py-3 text-sm text-ink-600">
        Keep it somewhere safe. If you forget it, you can recover it with your NIC and date of birth.
      </p>

      <Button size="lg" fullWidth className="mt-6" rightIcon={<ArrowRightIcon />} onClick={() => navigate('/login', { state: { patientId: patient.id } })}>
        Continue to login
      </Button>
    </AuthLayout>);

}
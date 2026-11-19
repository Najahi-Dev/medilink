import React from 'react';
import { MailIcon, PhoneIcon, TriangleAlertIcon } from 'lucide-react';
import type { DoctorPatient } from '../../../types/doctor';
import { Avatar, initialsOf } from '../../ui/Avatar';

export function PatientCard({ patient }: {patient: DoctorPatient;}) {
  return (
    <section className="rounded-card border border-line bg-white p-5 shadow-card" aria-labelledby="patient-title">
      <div className="flex items-center gap-4">
        <Avatar initials={initialsOf(patient.name)} size="lg" />
        <div className="min-w-0">
          <h2 id="patient-title" className="truncate text-lg font-semibold text-ink-900">
            {patient.name}
          </h2>
          <p className="text-sm text-ink-600">
            {patient.age} yrs · {patient.gender}
            {patient.bloodGroup && ` · ${patient.bloodGroup}`}
          </p>
          <p className="text-xs tabular-nums text-ink-500">Patient ID {patient.id}</p>
        </div>
      </div>

      {patient.allergies.length > 0 &&
      <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-danger-50 px-3 py-2.5 text-sm text-danger-700">
          <TriangleAlertIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <span className="font-semibold">Allergies:</span> {patient.allergies.join(', ')}
          </span>
        </div>
      }

      <dl className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
        <div>
          <dt className="text-ink-500">Known conditions</dt>
          <dd className="font-medium text-ink-900">{patient.conditions.length ? patient.conditions.join(', ') : 'None recorded'}</dd>
        </div>
        <div>
          <dt className="text-ink-500">Previous visits with you</dt>
          <dd className="font-medium text-ink-900">{patient.visits === 0 ? 'First visit' : patient.visits}</dd>
        </div>
      </dl>

      <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
        <a href={`tel:${patient.phone.replace(/\s/g, '')}`} className="flex items-center gap-2.5 font-medium text-ink-900 hover:text-primary-700">
          <PhoneIcon className="h-4 w-4 text-primary-600" aria-hidden />
          {patient.phone}
        </a>
        <a href={`mailto:${patient.email}`} className="flex items-center gap-2.5 font-medium text-ink-900 hover:text-primary-700">
          <MailIcon className="h-4 w-4 text-primary-600" aria-hidden />
          <span className="truncate">{patient.email}</span>
        </a>
      </div>
    </section>);

}
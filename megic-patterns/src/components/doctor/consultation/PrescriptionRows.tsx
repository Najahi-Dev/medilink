import React from 'react';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { frequencyOptions } from '../../../data/doctorPortal';
import type { ConsultationFormState } from '../../../hooks/useConsultationForm';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';

export function PrescriptionRows({ f }: {f: ConsultationFormState;}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink-900">Prescription</legend>
      <p className="text-xs text-ink-500">Leave empty if no medicine is prescribed.</p>

      <div className="mt-3 hidden grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_44px] gap-3 px-1 text-xs font-medium text-ink-500 lg:grid" aria-hidden>
        <span>Medicine</span>
        <span>Dose</span>
        <span>Frequency</span>
        <span>Duration</span>
        <span />
      </div>

      <ol className="mt-2 space-y-3">
        {f.rows.map((r, i) =>
        <li key={r.id} className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_44px] lg:border-0 lg:p-0">
            <div className="sm:col-span-2 lg:col-span-1">
              <Input aria-label={`Medicine ${i + 1}`} placeholder="e.g. Amlodipine" value={r.medicine} onChange={(e) => f.updateRow({ ...r, medicine: e.target.value })} />
            </div>
            <Input aria-label={`Dose ${i + 1}`} placeholder="5 mg" value={r.dose} onChange={(e) => f.updateRow({ ...r, dose: e.target.value })} />
            <Select label={`Frequency ${i + 1}`} hideLabel options={frequencyOptions} value={r.frequency} onChange={(v) => f.updateRow({ ...r, frequency: v })} placeholder="Frequency" />
            <Input aria-label={`Duration ${i + 1}`} placeholder="30 days" value={r.duration} onChange={(e) => f.updateRow({ ...r, duration: e.target.value })} />
            <button
            type="button"
            onClick={() => f.removeRow(r.id)}
            aria-label={`Remove medicine ${i + 1}`}
            className="grid h-11 w-11 place-items-center justify-self-end rounded-lg text-ink-500 transition-colors duration-150 hover:bg-danger-50 hover:text-danger-700">
            
              <Trash2Icon className="h-4 w-4" />
            </button>
          </li>
        )}
      </ol>
      {f.errors.prescriptions &&
      <p className="mt-2 text-xs font-medium text-danger-700" role="alert">
          {f.errors.prescriptions}
        </p>
      }
      <Button variant="ghost" size="sm" className="mt-2 text-primary-700" leftIcon={<PlusIcon />} onClick={f.addRow}>
        Add medicine
      </Button>
    </fieldset>);

}
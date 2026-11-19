import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import type { DoctorAppointment, DoctorConsultation, PrescriptionRow } from '../types/doctor';
import { nowStamp } from '../utils/doctorSchedule';

export type ConsultErrors = Partial<Record<'findings' | 'advice' | 'followUpDate' | 'prescriptions', string>>;

let rowSeq = 0;
export const emptyRow = (): PrescriptionRow => ({ id: `rx-new-${++rowSeq}`, medicine: '', dose: '', frequency: '', duration: '' });

export function useConsultationForm(appointment: DoctorAppointment | undefined) {
  const initial = appointment?.consultation;
  const [findings, setFindings] = useState(initial?.findings ?? '');
  const [advice, setAdvice] = useState(initial?.advice ?? '');
  const [rows, setRows] = useState<PrescriptionRow[]>(initial?.prescriptions.length ? initial.prescriptions : [emptyRow()]);
  const [tests, setTests] = useState<string[]>(initial?.tests ?? []);
  const [followUp, setFollowUp] = useState(initial?.followUp ?? false);
  const [followUpDate, setFollowUpDate] = useState<Date | null>(initial?.followUpDate ? parseISO(initial.followUpDate) : null);
  const [visibleToPatient, setVisibleToPatient] = useState(initial?.visibleToPatient ?? true);
  const [errors, setErrors] = useState<ConsultErrors>({});
  const [dirty, setDirty] = useState(false);

  const touch = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setDirty(true);
  };

  const build = (submitted: boolean): DoctorConsultation => ({
    findings: findings.trim(),
    advice: advice.trim(),
    prescriptions: rows.filter((r) => r.medicine.trim()),
    tests,
    followUp,
    followUpDate: followUp && followUpDate ? format(followUpDate, 'yyyy-MM-dd') : null,
    visibleToPatient,
    updatedAt: nowStamp(),
    submitted
  });

  const validate = () => {
    const e: ConsultErrors = {};
    if (findings.trim().length < 5) e.findings = 'Add the findings or diagnosis.';
    if (advice.trim().length < 5) e.advice = 'Add advice and notes for the record.';
    if (followUp && !followUpDate) e.followUpDate = 'Choose a follow-up date or turn follow-up off.';
    if (rows.some((r) => r.medicine.trim() && (!r.dose.trim() || !r.frequency || !r.duration.trim()))) e.prescriptions = 'Complete dose, frequency and duration for each medicine.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  return {
    findings,
    setFindings: touch((v: string) => {
      setFindings(v);
      setErrors((x) => ({ ...x, findings: undefined }));
    }),
    advice,
    setAdvice: touch((v: string) => {
      setAdvice(v);
      setErrors((x) => ({ ...x, advice: undefined }));
    }),
    rows,
    updateRow: touch((next: PrescriptionRow) => {
      setRows((list) => list.map((r) => r.id === next.id ? next : r));
      setErrors((x) => ({ ...x, prescriptions: undefined }));
    }),
    addRow: () => {
      setRows((list) => [...list, emptyRow()]);
      setDirty(true);
    },
    removeRow: (id: string) => {
      setRows((list) => list.length === 1 ? [emptyRow()] : list.filter((r) => r.id !== id));
      setDirty(true);
    },
    tests,
    setTests: touch(setTests),
    followUp,
    setFollowUp: touch((v: boolean) => {
      setFollowUp(v);
      setErrors((x) => ({ ...x, followUpDate: undefined }));
    }),
    followUpDate,
    setFollowUpDate: touch((d: Date) => {
      setFollowUpDate(d);
      setErrors((x) => ({ ...x, followUpDate: undefined }));
    }),
    visibleToPatient,
    setVisibleToPatient: touch(setVisibleToPatient),
    errors,
    dirty,
    setDirty,
    validate,
    build,
    wasSubmitted: Boolean(initial?.submitted)
  };
}

export type ConsultationFormState = ReturnType<typeof useConsultationForm>;
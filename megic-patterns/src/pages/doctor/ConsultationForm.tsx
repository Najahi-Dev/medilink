import React, { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { addDays } from 'date-fns';
import { PreviousNotesPanel } from '../../components/doctor/consultation/PreviousNotesPanel';
import { PrescriptionRows } from '../../components/doctor/consultation/PrescriptionRows';
import { TestsInput } from '../../components/doctor/consultation/TestsInput';
import { StaffPage } from '../../components/doctor/StaffPage';
import { PageHeader } from '../../components/patient/PageHeader';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DatePicker } from '../../components/ui/DatePicker';
import { Switch } from '../../components/ui/Switch';
import { Textarea } from '../../components/ui/Textarea';
import { TODAY } from '../../data/clinic';
import { doctorPatients } from '../../data/doctorPortal';
import { useDoctorData } from '../../contexts/DoctorDataContext';
import { useConsultationForm } from '../../hooks/useConsultationForm';
import { apptDateLabel } from '../../utils/doctorSchedule';
import { notify } from '../../utils/notify';
import { wait } from '../../utils/wait';

export function ConsultationForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { appointments, saveConsultation } = useDoctorData();
  const a = appointments.find((x) => x.id === id);
  const f = useConsultationForm(a);
  const [saving, setSaving] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);

  if (!a || a.status !== 'confirmed' && a.status !== 'completed') return <Navigate to={a ? `/doctor/appointments/${a.id}` : '/doctor/appointments'} replace />;
  const patient = doctorPatients[a.patientId];

  const saveDraft = async () => {
    setSaving(true);
    await wait(600);
    saveConsultation(a.id, f.build(false));
    f.setDirty(false);
    setSaving(false);
    notify({ tone: 'success', title: 'Draft saved', description: 'Only you can see it until you submit.' });
  };

  const requestSubmit = () => {
    if (!f.validate()) {
      document.getElementById('consult-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setSubmitOpen(true);
  };

  return (
    <StaffPage>
      <PageHeader
        title="Consultation information"
        subtitle={`${patient.name} · ${a.service} · ${apptDateLabel(a, 'EEE d MMM')} at ${a.time}`}
        backTo={`/doctor/appointments/${a.id}`}
        backLabel="Appointment" />
      

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <form
          id="consult-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            requestSubmit();
          }}
          className="min-w-0 rounded-card border border-line bg-white shadow-card">
          
          <div className="space-y-6 p-5 sm:p-6">
            {f.wasSubmitted &&
            <Alert tone="info" title="Editing submitted notes">
                Changes are logged and, if visible, the patient will see the updated version.
              </Alert>
            }
            {patient.allergies.length > 0 &&
            <Alert tone="warning" title={`Allergies: ${patient.allergies.join(', ')}`}>
                Check prescriptions against recorded allergies.
              </Alert>
            }
            <Textarea
              label="Findings / diagnosis"
              required
              rows={4}
              maxLength={1500}
              value={f.findings}
              onChange={(e) => f.setFindings(e.target.value)}
              error={f.errors.findings}
              placeholder="Examination findings, vitals, working diagnosis…" />
            
            <Textarea
              label="Advice and notes"
              required
              rows={4}
              maxLength={1500}
              value={f.advice}
              onChange={(e) => f.setAdvice(e.target.value)}
              error={f.errors.advice}
              placeholder="Lifestyle advice, warning signs, plan…" />
            
            <div className="border-t border-line pt-6">
              <PrescriptionRows f={f} />
            </div>
            <div className="border-t border-line pt-6">
              <TestsInput value={f.tests} onChange={f.setTests} />
            </div>
            <div className="grid gap-6 border-t border-line pt-6 md:grid-cols-2">
              <div className="space-y-3">
                <Switch checked={f.followUp} onChange={f.setFollowUp} label="Follow-up needed" description="Reception will contact the patient to book it." />
                {f.followUp &&
                <div className="pl-14">
                    <DatePicker label="Follow-up date" value={f.followUpDate} onChange={f.setFollowUpDate} isDisabled={(d) => d < addDays(TODAY, 1)} placeholder="Choose a date" />
                    {f.errors.followUpDate && <p className="mt-1.5 text-xs font-medium text-danger-700">{f.errors.followUpDate}</p>}
                  </div>
                }
              </div>
              <Switch
                checked={f.visibleToPatient}
                onChange={f.setVisibleToPatient}
                label="Visible to patient"
                description={f.visibleToPatient ? 'Summary, advice, prescription and tests appear in the patient app.' : 'Kept in the clinical record only.'} />
              
            </div>
          </div>

          <div className="sticky bottom-0 flex flex-col-reverse gap-2 rounded-b-card border-t border-line bg-white px-5 py-4 sm:flex-row sm:items-center sm:px-6">
            <p className="text-xs text-ink-500 sm:mr-auto" aria-live="polite">
              {f.dirty ? 'Unsaved changes' : a.consultation ? `Last saved ${a.consultation.updatedAt}` : 'Not saved yet'}
            </p>
            <Button variant="outline" onClick={saveDraft} loading={saving} disabled={!f.dirty && Boolean(a.consultation)}>
              Save draft
            </Button>
            <Button type="submit">{f.wasSubmitted ? 'Update and submit' : 'Submit'}</Button>
          </div>
        </form>

        <aside className="xl:sticky xl:top-6">
          <PreviousNotesPanel patientKey={a.patientId} excludeDate={a.date} />
        </aside>
      </div>

      <ConfirmDialog
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Submit consultation information?"
        description={
        f.visibleToPatient ?
        `${patient.name} will be notified and can view the summary in the MediLink app.${a.status === 'confirmed' ? ' The visit will be marked as completed.' : ''}` :
        `Saved to the clinical record only.${a.status === 'confirmed' ? ' The visit will be marked as completed.' : ''}`
        }
        confirmLabel="Submit"
        onConfirm={async () => {
          await wait(800);
          saveConsultation(a.id, f.build(true));
          notify({ tone: 'success', title: 'Consultation submitted', description: f.visibleToPatient ? `${patient.name} has been notified.` : 'Saved to the clinical record.' });
          navigate(`/doctor/appointments/${a.id}`);
        }} />
      
    </StaffPage>);

}
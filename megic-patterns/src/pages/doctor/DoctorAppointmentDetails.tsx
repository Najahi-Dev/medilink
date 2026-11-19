import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarCheckIcon, CalendarClockIcon, CircleCheckIcon, ClipboardListIcon, PaperclipIcon, SearchXIcon } from 'lucide-react';
import { CancelWithReasonDialog } from '../../components/doctor/details/CancelWithReasonDialog';
import { DoctorRescheduleDialog } from '../../components/doctor/details/DoctorRescheduleDialog';
import { ConsultationPreview } from '../../components/doctor/details/ConsultationPreview';
import { PatientCard } from '../../components/doctor/details/PatientCard';
import { StatusHistory } from '../../components/doctor/details/StatusHistory';
import { ConsultTypeBadge } from '../../components/doctor/ConsultTypeBadge';
import { StaffPage } from '../../components/doctor/StaffPage';
import { PageHeader } from '../../components/patient/PageHeader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { LinkButton } from '../../components/ui/LinkButton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { doctorPatients } from '../../data/doctorPortal';
import { useDoctorData } from '../../contexts/DoctorDataContext';
import { TODAY_KEY, apptDateLabel, endTime, isActive } from '../../utils/doctorSchedule';
import { notify } from '../../utils/notify';
import { wait } from '../../utils/wait';

export function DoctorAppointmentDetails() {
  const { id } = useParams();
  const { appointments, confirm, complete, cancel } = useDoctorData();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const a = appointments.find((x) => x.id === id);

  if (!a) {
    return (
      <StaffPage width="medium">
        <div className="rounded-card border border-line bg-white shadow-card">
          <EmptyState icon={SearchXIcon} title="Appointment not found" description="It may have been removed. Go back to your appointments." action={<LinkButton to="/doctor/appointments">Appointments</LinkButton>} />
        </div>
      </StaffPage>);

  }

  const patient = doctorPatients[a.patientId];
  const summary = `${patient.name} · ${apptDateLabel(a, 'EEE d MMM')} at ${a.time}`;
  const canComplete = a.status === 'confirmed' && a.date <= TODAY_KEY;
  const canConsult = a.status === 'confirmed' || a.status === 'completed';
  const consultLabel = !a.consultation ? 'Add consultation information' : a.consultation.submitted ? 'Edit consultation' : 'Continue draft';
  const card = 'rounded-card border border-line bg-white p-5 shadow-card sm:p-6';

  return (
    <StaffPage>
      <PageHeader
        title={`${a.service} · ${patient.name}`}
        subtitle={
        <span className="inline-flex flex-wrap items-center gap-2">
            <span className="tabular-nums">Ref {a.id}</span>
            <StatusBadge status={a.status} />
          </span>
        }
        backTo="/doctor/appointments"
        backLabel="Appointments" />
      

      <div className="mb-6 flex flex-wrap gap-2 rounded-card border border-line bg-white p-3 shadow-card" role="toolbar" aria-label="Appointment actions">
        {a.status === 'pending' &&
        <Button
          leftIcon={<CalendarCheckIcon />}
          onClick={() => {
            confirm(a.id);
            notify({ tone: 'success', title: 'Appointment confirmed', description: `${patient.name} has been notified by SMS.` });
          }}>
          
            Confirm
          </Button>
        }
        {canConsult &&
        <LinkButton to={`/doctor/appointments/${a.id}/consultation`} variant={a.status === 'pending' ? 'outline' : 'primary'} leftIcon={<ClipboardListIcon />}>
            {consultLabel}
          </LinkButton>
        }
        {canComplete &&
        <Button variant="outline" leftIcon={<CircleCheckIcon />} onClick={() => setCompleteOpen(true)}>
            Mark completed
          </Button>
        }
        {isActive(a) &&
        <Button variant="outline" leftIcon={<CalendarClockIcon />} onClick={() => setRescheduleOpen(true)}>
            Reschedule
          </Button>
        }
        {isActive(a) &&
        <Button variant="ghost" className="text-danger-700 hover:bg-danger-50 hover:text-danger-700 sm:ml-auto" onClick={() => setCancelOpen(true)}>
            Cancel appointment
          </Button>
        }
        {!isActive(a) && !canConsult && <p className="px-2 py-2 text-sm text-ink-600">No actions available for a {a.status === 'noShow' ? 'missed' : 'cancelled'} appointment.</p>}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_320px]">
        <PatientCard patient={patient} />

        <div className="min-w-0 space-y-6">
          <section className={card} aria-labelledby="visit-title">
            <h2 id="visit-title" className="text-base font-semibold text-ink-900">
              Visit
            </h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-ink-500">Date</dt>
                <dd className="font-medium text-ink-900">{apptDateLabel(a, 'EEEE, d MMM yyyy')}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Time</dt>
                <dd className="font-medium tabular-nums text-ink-900">
                  {a.time}–{endTime(a)} <span className="text-ink-500">({a.duration} min)</span>
                </dd>
              </div>
              <div>
                <dt className="text-ink-500">Type</dt>
                <dd className="mt-0.5">
                  <ConsultTypeBadge type={a.type} />
                </dd>
              </div>
            </dl>
            <div className="mt-5 border-t border-line pt-5">
              <h3 className="text-sm font-semibold text-ink-900">Reason for visit</h3>
              <p className="mt-1 text-sm text-ink-800">{a.reason}</p>
              {a.notes &&
              <blockquote className="mt-3 rounded-lg bg-canvas px-4 py-3 text-sm italic text-ink-700">“{a.notes}”</blockquote>
              }
              {a.attachments && a.attachments.length > 0 &&
              <ul className="mt-3 flex flex-wrap gap-2">
                  {a.attachments.map((f) =>
                <li key={f}>
                      <button
                    type="button"
                    onClick={() => notify({ tone: 'info', title: 'Opening attachment', description: f })}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm font-medium text-ink-800 hover:bg-canvas">
                    
                        <PaperclipIcon className="h-4 w-4 text-ink-500" aria-hidden />
                        {f}
                      </button>
                    </li>
                )}
                </ul>
              }
            </div>
          </section>

          <section className={card} aria-labelledby="consult-title">
            <h2 id="consult-title" className="mb-4 text-base font-semibold text-ink-900">
              Consultation information
            </h2>
            {a.consultation ?
            <ConsultationPreview record={a.consultation} /> :

            <p className="rounded-lg bg-canvas px-4 py-3 text-sm text-ink-600">
                {canConsult ? 'Nothing recorded yet. Add findings, advice and prescriptions during or after the visit.' : a.status === 'pending' ? 'Confirm the appointment to start recording consultation notes.' : 'No consultation took place.'}
              </p>
            }
          </section>
        </div>

        <section className={`${card} lg:col-span-2 xl:col-span-1`} aria-labelledby="history-title">
          <h2 id="history-title" className="mb-4 text-base font-semibold text-ink-900">
            Status history
          </h2>
          <StatusHistory events={a.history} />
        </section>
      </div>

      <CancelWithReasonDialog
        open={cancelOpen}
        summary={summary}
        onClose={() => setCancelOpen(false)}
        onConfirm={(reason, note) => {
          cancel(a.id, reason, note);
          setCancelOpen(false);
          notify({ tone: 'success', title: 'Appointment cancelled', description: `${patient.name} has been notified by SMS and email.` });
        }} />
      
      <DoctorRescheduleDialog
        appointment={rescheduleOpen ? a : null}
        patientName={patient.name}
        onClose={() => setRescheduleOpen(false)}
        onDone={(date, time) => {
          setRescheduleOpen(false);
          notify({ tone: 'success', title: 'Appointment moved', description: `${patient.name} · ${apptDateLabel({ date })} at ${time}. Patient notified.` });
        }} />
      
      <ConfirmDialog
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        title="Mark as completed?"
        description={a.consultation?.submitted ? `${summary}.` : `${summary}. You can still add consultation information afterwards.`}
        confirmLabel="Mark completed"
        onConfirm={async () => {
          await wait(600);
          complete(a.id);
          notify({ tone: 'success', title: 'Visit completed', description: patient.name });
        }} />
      
    </StaffPage>);

}
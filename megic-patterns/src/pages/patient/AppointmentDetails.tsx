import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ClipboardListIcon, MapPinIcon, PhoneIcon, RotateCcwIcon, SearchXIcon, StarIcon, VideoIcon } from 'lucide-react';
import { AppointmentTimeline } from '../../components/patient/AppointmentTimeline';
import { CancelAppointmentDialog } from '../../components/patient/CancelAppointmentDialog';
import { ConsultationSummary } from '../../components/patient/ConsultationSummary';
import { PageContainer } from '../../components/patient/PageContainer';
import { PageHeader } from '../../components/patient/PageHeader';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { LinkButton } from '../../components/ui/LinkButton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { branchDetails } from '../../data/branchDetails';
import { publicDoctors } from '../../data/publicDoctors';
import { usePatientData } from '../../contexts/PatientDataContext';
import { formatApptDate, isUpcoming } from '../../utils/appointments';
import { downloadIcs } from '../../utils/calendar';

export function AppointmentDetails() {
  const { id } = useParams();
  const { appointments } = usePatientData();
  const [cancelOpen, setCancelOpen] = useState(false);
  const a = appointments.find((x) => x.id === id);

  if (!a) {
    return (
      <PageContainer width="narrow">
        <div className="rounded-card border border-line bg-white shadow-card">
          <EmptyState icon={SearchXIcon} title="Appointment not found" description="Check the reference number or open it from your appointments." action={<LinkButton to="/app/appointments">My appointments</LinkButton>} />
        </div>
      </PageContainer>);

  }

  const doctor = publicDoctors.find((d) => d.id === a.doctorId);
  const branch = branchDetails.find((b) => b.id === a.branchId);
  const upcoming = isUpcoming(a);
  const card = 'rounded-card border border-line bg-white p-5 shadow-card sm:p-6';

  return (
    <PageContainer>
      <PageHeader
        title={a.service}
        subtitle={
        <span className="inline-flex flex-wrap items-center gap-2">
            Ref <span className="font-semibold tabular-nums text-ink-900">{a.id}</span> <StatusBadge status={a.status} />
          </span>
        }
        backTo="/app/appointments"
        backLabel="My appointments" />
      

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className={card} aria-labelledby="visit-title">
            <h2 id="visit-title" className="text-base font-semibold text-ink-900">
              Visit
            </h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              {[
              ['Date', formatApptDate(a, 'EEEE, d MMMM yyyy')],
              ['Time', a.time],
              ['Consultation', a.consultType === 'online' ? 'Online video' : 'In-person'],
              ['Fee', a.fee],
              ['Reason', a.reason],
              ['Attachments', a.attachments?.length ? a.attachments.join(', ') : 'None']].
              map(([k, v]) =>
              <div key={k}>
                  <dt className="text-ink-500">{k}</dt>
                  <dd className="font-medium text-ink-900">{v}</dd>
                </div>
              )}
              {a.notes &&
              <div className="sm:col-span-2">
                  <dt className="text-ink-500">Your notes</dt>
                  <dd className="text-ink-800">{a.notes}</dd>
                </div>
              }
            </dl>
            {upcoming &&
            <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-5">
                <LinkButton to={`/app/appointments/${a.id}/reschedule`} variant="outline">
                  Reschedule
                </LinkButton>
                <Button variant="ghost" className="text-danger-700 hover:bg-danger-50 hover:text-danger-700" onClick={() => setCancelOpen(true)}>
                  Cancel appointment
                </Button>
                <Button variant="ghost" className="sm:ml-auto" onClick={() => downloadIcs(a)}>
                  Add to calendar
                </Button>
              </div>
            }
            {!upcoming &&
            <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-5">
                <LinkButton to={`/app/book?doctor=${a.doctorId}`} leftIcon={<RotateCcwIcon />}>
                  Book again
                </LinkButton>
                {a.status === 'completed' &&
              <LinkButton to={`/app/support?type=Feedback&appointment=${a.id}`} variant="outline" leftIcon={<StarIcon />}>
                    Give feedback
                  </LinkButton>
              }
              </div>
            }
          </section>

          <section className={card} aria-labelledby="consult-title">
            <h2 id="consult-title" className="mb-4 flex items-center gap-2 text-base font-semibold text-ink-900">
              <ClipboardListIcon className="h-5 w-5 text-primary-600" aria-hidden />
              Consultation information
            </h2>
            {a.consultation ?
            <ConsultationSummary record={a.consultation} doctorId={a.doctorId} /> :

            <p className="rounded-lg bg-canvas px-4 py-3 text-sm text-ink-600">
                {a.status === 'cancelled' || a.status === 'noShow' ?
              'No consultation took place for this appointment.' :
              'Your doctor’s summary, advice, prescriptions and follow-up plan will appear here after the visit.'}
              </p>
            }
          </section>
        </div>

        <div className="space-y-6">
          <section className={card} aria-labelledby="status-title">
            <h2 id="status-title" className="mb-4 text-base font-semibold text-ink-900">
              Status
            </h2>
            <AppointmentTimeline appointment={a} />
          </section>

          <section className={card} aria-labelledby="doctor-title">
            <h2 id="doctor-title" className="sr-only">
              Doctor and clinic
            </h2>
            <div className="flex items-center gap-3">
              {doctor && <img src={doctor.photo} alt="" className="h-14 w-14 rounded-full object-cover object-top" />}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink-900">{a.doctor}</p>
                <p className="text-sm text-ink-600">{a.specialty}</p>
              </div>
              <Link to={`/app/doctors/${a.doctorId}`} className="text-sm font-semibold text-primary-700 hover:underline">
                Profile
              </Link>
            </div>
            <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
              {a.consultType === 'online' ?
              <p className="flex items-start gap-2.5 text-ink-700">
                  <VideoIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden />
                  Video link sent by SMS 15 minutes before the start time.
                </p> :

              branch &&
              <>
                    <p className="font-semibold text-ink-900">{branch.name}</p>
                    <p className="flex items-start gap-2.5 text-ink-700">
                      <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden />
                      {branch.address}
                    </p>
                    <a href={`tel:${branch.phone.replace(/\s/g, '')}`} className="flex items-center gap-2.5 font-medium text-ink-900 hover:text-primary-700">
                      <PhoneIcon className="h-4 w-4 text-primary-600" aria-hidden />
                      {branch.phone}
                    </a>
                    <a href={branch.mapUrl} target="_blank" rel="noreferrer" className="inline-block pt-1 font-semibold text-primary-700 hover:underline">
                      Get directions
                    </a>
                  </>

              }
            </div>
          </section>
        </div>
      </div>

      <CancelAppointmentDialog appointment={cancelOpen ? a : null} onClose={() => setCancelOpen(false)} />
    </PageContainer>);

}
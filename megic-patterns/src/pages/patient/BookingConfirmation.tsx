import React from 'react';
import { useParams } from 'react-router-dom';
import { CalendarPlusIcon, CircleCheckIcon, ClockIcon, HomeIcon, SearchXIcon } from 'lucide-react';
import { PageContainer } from '../../components/patient/PageContainer';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { LinkButton } from '../../components/ui/LinkButton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { usePatientData } from '../../contexts/PatientDataContext';
import { formatApptDate, locationLabel } from '../../utils/appointments';
import { downloadIcs } from '../../utils/calendar';
import { maskMobile } from '../../utils/validation';

export function BookingConfirmation() {
  const { id } = useParams();
  const { appointments, profile } = usePatientData();
  const a = appointments.find((x) => x.id === id);

  if (!a) {
    return (
      <PageContainer width="narrow">
        <div className="rounded-card border border-line bg-white shadow-card">
          <EmptyState icon={SearchXIcon} title="Booking not found" description="It may have been cancelled. Check your appointments." action={<LinkButton to="/app/appointments">My appointments</LinkButton>} />
        </div>
      </PageContainer>);

  }

  const pending = a.status === 'pending';

  return (
    <PageContainer width="narrow">
      <div className="rounded-card border border-line bg-white p-6 text-center shadow-card sm:p-8">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success-50 text-success-600" aria-hidden>
          <CircleCheckIcon className="h-8 w-8" />
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink-900">{pending ? 'Booking received' : 'Appointment confirmed'}</h1>
        <p className="mt-1.5 text-sm text-ink-600">
          {pending ? 'The clinic will confirm within 2 hours.' : 'You’re all set.'} We’ve sent the details to {maskMobile(profile.mobile)} and {profile.email}.
        </p>

        <div className="mt-6 rounded-card border border-primary-200 bg-primary-50 px-4 py-4">
          <p className="text-xs font-medium text-primary-800">Reference number</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-wider text-ink-900">{a.id}</p>
        </div>

        <dl className="mt-6 divide-y divide-line rounded-lg border border-line text-left text-sm">
          {[
          ['Doctor', `${a.doctor} · ${a.specialty}`],
          ['When', `${formatApptDate(a, 'EEEE, d MMMM yyyy')} · ${a.time}`],
          ['Where', locationLabel(a)],
          ['Reason', a.reason],
          ['Fee', `${a.fee}${a.confirmedAt && !pending ? ' · Paid' : ' · Pay at clinic'}`]].
          map(([k, v]) =>
          <div key={k} className="flex gap-3 px-4 py-3">
              <dt className="w-20 shrink-0 text-ink-500">{k}</dt>
              <dd className="font-medium text-ink-900">{v}</dd>
            </div>
          )}
          <div className="flex items-center gap-3 px-4 py-3">
            <dt className="w-20 shrink-0 text-ink-500">Status</dt>
            <dd>
              <StatusBadge status={a.status} />
            </dd>
          </div>
        </dl>

        {a.consultType === 'in-person' &&
        <p className="mt-4 flex items-center justify-center gap-2 text-xs text-ink-500">
            <ClockIcon className="h-3.5 w-3.5" aria-hidden />
            Please arrive 10 minutes early with your NIC.
          </p>
        }

        <div className="mt-6 grid gap-2 sm:grid-cols-3">
          <Button variant="outline" leftIcon={<CalendarPlusIcon />} onClick={() => downloadIcs(a)}>
            Add to calendar
          </Button>
          <LinkButton to={`/app/appointments/${a.id}`} variant="secondary">
            View appointment
          </LinkButton>
          <LinkButton to="/app" leftIcon={<HomeIcon />}>
            Home
          </LinkButton>
        </div>
      </div>
    </PageContainer>);

}
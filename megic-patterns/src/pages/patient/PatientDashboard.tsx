import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { CalendarOffIcon, CalendarPlusIcon, ChevronRightIcon, LifeBuoyIcon, MessageCircleIcon, SearchIcon } from 'lucide-react';
import { CancelAppointmentDialog } from '../../components/patient/CancelAppointmentDialog';
import { AppointmentListItem } from '../../components/patient/AppointmentListItem';
import { NextAppointmentCard } from '../../components/patient/NextAppointmentCard';
import { NotificationItem } from '../../components/patient/NotificationItem';
import { PageContainer } from '../../components/patient/PageContainer';
import { EmptyState } from '../../components/ui/EmptyState';
import { LinkButton } from '../../components/ui/LinkButton';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { NOW } from '../../data/clinic';
import { servicesCatalog } from '../../data/services';
import { usePatientData } from '../../contexts/PatientDataContext';
import type { PatientAppointment } from '../../types/medilink';
import { splitAppointments } from '../../utils/appointments';
import { profileCompletion } from '../../utils/profile';
import { firstName } from '../../utils/validation';

const quickActions = [
{ label: 'Book', to: '/app/book', icon: CalendarPlusIcon },
{ label: 'Search', to: '/app/search', icon: SearchIcon },
{ label: 'Support', to: '/app/support', icon: LifeBuoyIcon },
{ label: 'Chat', to: '/app/chat', icon: MessageCircleIcon }];


function SectionHeading({ title, to, linkLabel = 'View all' }: {title: string;to?: string;linkLabel?: string;}) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-base font-semibold text-ink-900">{title}</h2>
      {to &&
      <Link to={to} className="inline-flex items-center gap-0.5 rounded-md text-sm font-semibold text-primary-700 hover:underline">
          {linkLabel}
          <ChevronRightIcon className="h-4 w-4" aria-hidden />
        </Link>
      }
    </div>);

}

export function PatientDashboard() {
  const { profile, appointments, notifications, markNotificationRead } = usePatientData();
  const navigate = useNavigate();
  const [cancelling, setCancelling] = useState<PatientAppointment | null>(null);
  const { upcoming, previous } = splitAppointments(appointments);
  const [next, ...laterUpcoming] = upcoming;
  const completion = profileCompletion(profile);
  const hour = NOW.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const card = 'rounded-card border border-line bg-white p-5 shadow-card';

  return (
    <PageContainer>
      <p className="text-sm text-ink-500">{format(NOW, 'EEEE, d MMMM')}</p>
      <h1 className="text-2xl font-semibold tracking-tight text-ink-900 sm:text-3xl">
        {greeting}, {firstName(profile.name)}
      </h1>

      <nav aria-label="Quick actions" className="mt-5 grid grid-cols-4 gap-2 sm:gap-3 lg:max-w-xl">
        {quickActions.map(({ label, to, icon: Icon }) =>
        <Link
          key={label}
          to={to}
          className="flex flex-col items-center gap-2 rounded-card border border-line bg-white px-2 py-3 text-sm font-medium text-ink-800 shadow-card transition-colors duration-150 hover:border-primary-300 hover:bg-primary-50">
          
            <span className="grid h-10 w-10 place-items-center rounded-full bg-primary-50 text-primary-600" aria-hidden>
              <Icon className="h-5 w-5" />
            </span>
            {label}
          </Link>
        )}
      </nav>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {next ?
          <NextAppointmentCard appointment={next} onCancel={() => setCancelling(next)} /> :

          <div className="rounded-card border border-line bg-white shadow-card">
              <EmptyState
              icon={CalendarOffIcon}
              title="No upcoming appointments"
              description="Find a doctor and pick a time that suits you. It takes under a minute."
              action={<LinkButton to="/app/book" leftIcon={<CalendarPlusIcon />}>Book an appointment</LinkButton>} />
            
            </div>
          }

          {laterUpcoming.length > 0 &&
          <section className={card} aria-labelledby="upcoming-title">
              <div id="upcoming-title">
                <SectionHeading title="Also coming up" to="/app/appointments" />
              </div>
              <ul className="divide-y divide-line">
                {laterUpcoming.map((a) =>
              <AppointmentListItem key={a.id} appointment={a} variant="compact" />
              )}
              </ul>
            </section>
          }

          <section className={card} aria-labelledby="previous-title">
            <div id="previous-title">
              <SectionHeading title="Previous visits" to={previous.length ? '/app/appointments?tab=previous' : undefined} />
            </div>
            {previous.length === 0 ?
            <p className="py-4 text-sm text-ink-500">Your completed visits and their summaries will show here.</p> :

            <ul className="divide-y divide-line">
                {previous.slice(0, 3).map((a) =>
              <AppointmentListItem key={a.id} appointment={a} variant="compact" />
              )}
              </ul>
            }
          </section>
        </div>

        <div className="space-y-6">
          {completion < 100 &&
          <section className={card} aria-labelledby="completion-title">
              <div className="flex items-center justify-between">
                <h2 id="completion-title" className="text-base font-semibold text-ink-900">
                  Complete your profile
                </h2>
                <span className="text-sm font-semibold tabular-nums text-primary-700">{completion}%</span>
              </div>
              <ProgressBar value={completion} label="Profile completion" className="mt-3" />
              <p className="mt-2 text-sm text-ink-600">Add an emergency contact and address for faster check-in.</p>
              <LinkButton to="/app/complete-profile?mode=edit" variant="secondary" size="sm" className="mt-4">
                Finish profile
              </LinkButton>
            </section>
          }

          <section className={card} aria-labelledby="notif-title">
            <div id="notif-title">
              <SectionHeading title="Notifications" to="/app/notifications" />
            </div>
            <ul className="-mx-2">
              {notifications.slice(0, 3).map((n) =>
              <NotificationItem
                key={n.id}
                notification={n}
                compact
                onOpen={() => {
                  markNotificationRead(n.id);
                  if (n.link) navigate(n.link);
                }} />

              )}
            </ul>
          </section>
        </div>
      </div>

      <section className="mt-8" aria-labelledby="services-strip-title">
        <div id="services-strip-title">
          <SectionHeading title="Explore services" to="/app/search?tab=services" />
        </div>
        <div className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
          <ul className="flex gap-3 pb-1">
            {servicesCatalog.slice(0, 8).map(({ id, name, price, icon: Icon, specialization }) =>
            <li key={id}>
                <Link
                to={`/app/search?tab=doctors&specialization=${encodeURIComponent(specialization)}`}
                className="flex h-full w-44 flex-col gap-3 rounded-card border border-line bg-white p-4 shadow-card transition-colors duration-150 hover:border-primary-300">
                
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary-50 text-primary-600" aria-hidden>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-semibold text-ink-900">{name}</span>
                  <span className="mt-auto text-xs text-ink-500">{price}</span>
                </Link>
              </li>
            )}
          </ul>
        </div>
      </section>

      <CancelAppointmentDialog appointment={cancelling} onClose={() => setCancelling(null)} />
    </PageContainer>);

}
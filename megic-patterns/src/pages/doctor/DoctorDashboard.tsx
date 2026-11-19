import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { CalendarClockIcon, CalendarDaysIcon, CalendarXIcon, HourglassIcon, UsersIcon } from 'lucide-react';
import { ActivityFeed } from '../../components/doctor/dashboard/ActivityFeed';
import { MiniCalendarCard } from '../../components/doctor/dashboard/MiniCalendarCard';
import { TodaySchedule } from '../../components/doctor/dashboard/TodaySchedule';
import { WeeklyAppointmentsChart } from '../../components/doctor/dashboard/WeeklyAppointmentsChart';
import { StaffPage } from '../../components/doctor/StaffPage';
import { PageHeader } from '../../components/patient/PageHeader';
import { LinkButton } from '../../components/ui/LinkButton';
import { StatCard } from '../../components/ui/StatCard';
import { NOW, TODAY } from '../../data/clinic';
import { doctorPatients } from '../../data/doctorPortal';
import { useDoctorData } from '../../contexts/DoctorDataContext';
import type { DoctorAppointment } from '../../types/doctor';
import { notify } from '../../utils/notify';
import { TODAY_KEY, isActive, sortByDateTime, toMinutes, weekDays } from '../../utils/doctorSchedule';

export function DoctorDashboard() {
  const { appointments, blocks, confirm } = useDoctorData();
  const week = weekDays(TODAY);
  const weekStart = format(week[0], 'yyyy-MM-dd');
  const weekEnd = format(week[6], 'yyyy-MM-dd');

  const today = useMemo(() => appointments.filter((a) => a.date === TODAY_KEY).sort(sortByDateTime), [appointments]);
  const todayActive = today.filter((a) => a.status !== 'cancelled');
  const nowMin = NOW.getHours() * 60 + NOW.getMinutes();
  const next = today.find((a) => isActive(a) && toMinutes(a.time) > nowMin);
  const upcomingWeek = appointments.filter((a) => isActive(a) && a.date > TODAY_KEY && a.date <= weekEnd).length;
  const pending = appointments.filter((a) => a.status === 'pending' && a.date >= TODAY_KEY).length;
  const cancellations = appointments.filter((a) => a.status === 'cancelled' && a.date >= weekStart && a.date <= weekEnd).length;

  const handleConfirm = (a: DoctorAppointment) => {
    confirm(a.id);
    notify({ tone: 'success', title: 'Appointment confirmed', description: `${doctorPatients[a.patientId]?.name} · ${a.time}. The patient has been notified.` });
  };

  return (
    <StaffPage>
      <PageHeader
        title="Good morning, Dr. Hart"
        subtitle={`${format(TODAY, 'EEEE, d MMMM')} · ${todayActive.length} patients today${next ? `, next at ${next.time} with ${doctorPatients[next.patientId]?.name}` : ''}`}
        actions={
        <div className="flex gap-2">
            <LinkButton to="/doctor/availability" variant="outline" leftIcon={<CalendarClockIcon />}>
              Availability
            </LinkButton>
            <LinkButton to="/doctor/appointments" leftIcon={<CalendarDaysIcon />}>
              All appointments
            </LinkButton>
          </div>
        } />
      

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard featured label="Today" value={String(todayActive.length)} delta={14} deltaLabel="vs last Monday" icon={UsersIcon} />
        <StatCard label="Upcoming this week" value={String(upcomingWeek)} delta={8} deltaLabel="vs last week" icon={CalendarDaysIcon} />
        <StatCard label="Pending confirmations" value={String(pending)} deltaLabel="" icon={HourglassIcon} />
        <StatCard label="Cancellations this week" value={String(cancellations)} delta={-33} deltaLabel="vs last week" icon={CalendarXIcon} invertTrend />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <TodaySchedule appointments={today} onConfirm={handleConfirm} />
          <WeeklyAppointmentsChart appointments={appointments} />
        </div>
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-1">
          <MiniCalendarCard appointments={appointments} blocks={blocks} />
          <ActivityFeed />
        </div>
      </div>
    </StaffPage>);

}
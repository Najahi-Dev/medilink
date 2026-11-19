import React from 'react';
import { CalendarDaysIcon, ListIcon } from 'lucide-react';
import { AppointmentFilters } from '../../components/doctor/appointments/AppointmentFilters';
import { AppointmentsCalendar } from '../../components/doctor/appointments/AppointmentsCalendar';
import { DoctorAppointmentsTable } from '../../components/doctor/appointments/DoctorAppointmentsTable';
import { StaffPage } from '../../components/doctor/StaffPage';
import { PageHeader } from '../../components/patient/PageHeader';
import { doctorPatients } from '../../data/doctorPortal';
import { useDoctorData } from '../../contexts/DoctorDataContext';
import { useDoctorAppointments } from '../../hooks/useDoctorAppointments';
import type { DoctorAppointment } from '../../types/doctor';
import { cn } from '../../utils/cn';
import { notify } from '../../utils/notify';

export function DoctorAppointments() {
  const s = useDoctorAppointments();
  const { confirm } = useDoctorData();

  const onConfirm = (a: DoctorAppointment) => {
    confirm(a.id);
    notify({ tone: 'success', title: 'Appointment confirmed', description: `${doctorPatients[a.patientId]?.name} has been notified by SMS.` });
  };

  const views = [
  { id: 'list' as const, label: 'List', icon: ListIcon },
  { id: 'calendar' as const, label: 'Calendar', icon: CalendarDaysIcon }];


  return (
    <StaffPage>
      <PageHeader
        title="Appointments"
        subtitle="Your bookings at MediLink Riverside and online."
        actions={
        <div role="radiogroup" aria-label="View" className="inline-flex gap-1 rounded-card border border-line bg-white p-1 shadow-card">
            {views.map(({ id, label, icon: Icon }) =>
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={s.view === id}
            onClick={() => s.setView(id)}
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors duration-150',
              s.view === id ? 'bg-primary-600 text-white' : 'text-ink-600 hover:bg-canvas hover:text-ink-900'
            )}>
            
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </button>
          )}
          </div>
        } />
      
      <AppointmentFilters s={s} />
      <div className="mt-5">{s.view === 'list' ? <DoctorAppointmentsTable s={s} onConfirm={onConfirm} /> : <AppointmentsCalendar s={s} />}</div>
    </StaffPage>);

}
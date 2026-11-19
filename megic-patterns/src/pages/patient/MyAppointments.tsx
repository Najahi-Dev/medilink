import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarOffIcon, CalendarPlusIcon, HistoryIcon, SearchXIcon } from 'lucide-react';
import { AppointmentListItem } from '../../components/patient/AppointmentListItem';
import { CancelAppointmentDialog } from '../../components/patient/CancelAppointmentDialog';
import { PageContainer } from '../../components/patient/PageContainer';
import { PageHeader } from '../../components/patient/PageHeader';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { LinkButton } from '../../components/ui/LinkButton';
import { Select } from '../../components/ui/Select';
import { Tabs } from '../../components/ui/Tabs';
import { branchSearchOptions } from '../../data/branchDetails';
import { usePatientData } from '../../contexts/PatientDataContext';
import type { PatientAppointment } from '../../types/medilink';
import { splitAppointments } from '../../utils/appointments';

type TabId = 'upcoming' | 'previous' | 'cancelled';

const typeOptions = [
{ value: '', label: 'All types' },
{ value: 'in-person', label: 'In-person' },
{ value: 'online', label: 'Online' }];


const empty: Record<TabId, {icon: typeof CalendarOffIcon;title: string;description: string;}> = {
  upcoming: { icon: CalendarOffIcon, title: 'No upcoming appointments', description: 'Book a visit and it will appear here with reminders.' },
  previous: { icon: HistoryIcon, title: 'No previous visits yet', description: 'Completed visits, with doctor’s notes, will appear here.' },
  cancelled: { icon: CalendarOffIcon, title: 'Nothing cancelled', description: 'Appointments you or the clinic cancel will appear here.' }
};

export function MyAppointments() {
  const { appointments } = usePatientData();
  const [params, setParams] = useSearchParams();
  const tab = (['upcoming', 'previous', 'cancelled'].includes(params.get('tab') ?? '') ? params.get('tab') : 'upcoming') as TabId;
  const [branchId, setBranchId] = useState('');
  const [type, setType] = useState('');
  const [cancelling, setCancelling] = useState<PatientAppointment | null>(null);

  const groups = useMemo(() => splitAppointments(appointments), [appointments]);
  const list = groups[tab].filter((a) => (!branchId || a.branchId === branchId) && (!type || a.consultType === type));
  const filtered = Boolean(branchId || type);
  const E = empty[tab];

  return (
    <PageContainer width="medium">
      <PageHeader title="My appointments" actions={<LinkButton to="/app/book" leftIcon={<CalendarPlusIcon />} className="hidden sm:inline-flex">Book appointment</LinkButton>} />
      <Tabs
        ariaLabel="Appointment lists"
        value={tab}
        onChange={(id) => setParams({ tab: id })}
        tabs={[
        { id: 'upcoming', label: 'Upcoming', count: groups.upcoming.length },
        { id: 'previous', label: 'Previous', count: groups.previous.length },
        { id: 'cancelled', label: 'Cancelled', count: groups.cancelled.length }]
        } />
      
      <div className="mt-4 grid grid-cols-2 gap-3 sm:flex">
        <Select label="Clinic" hideLabel options={branchSearchOptions} value={branchId} onChange={setBranchId} className="sm:w-56" />
        <Select label="Consultation type" hideLabel options={typeOptions} value={type} onChange={setType} className="sm:w-44" />
      </div>

      {list.length === 0 ?
      <div className="mt-5 rounded-card border border-line bg-white shadow-card">
          {filtered ?
        <EmptyState
          icon={SearchXIcon}
          title="No appointments match these filters"
          description="Try another clinic or consultation type."
          action={
          <Button
            variant="outline"
            onClick={() => {
              setBranchId('');
              setType('');
            }}>
            
                  Clear filters
                </Button>
          } /> :


        <EmptyState icon={E.icon} title={E.title} description={E.description} action={tab !== 'cancelled' ? <LinkButton to="/app/book">Book an appointment</LinkButton> : undefined} />
        }
        </div> :

      <ul className="mt-5 space-y-3">
          {list.map((a) =>
        <AppointmentListItem key={a.id} appointment={a} onCancel={setCancelling} />
        )}
        </ul>
      }

      <CancelAppointmentDialog appointment={cancelling} onClose={() => setCancelling(null)} />
    </PageContainer>);

}
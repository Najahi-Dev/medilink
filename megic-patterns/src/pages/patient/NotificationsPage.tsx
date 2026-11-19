import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellOffIcon, CheckCheckIcon } from 'lucide-react';
import { NotificationItem } from '../../components/patient/NotificationItem';
import { PageContainer } from '../../components/patient/PageContainer';
import { PageHeader } from '../../components/patient/PageHeader';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Tabs } from '../../components/ui/Tabs';
import { usePatientData } from '../../contexts/PatientDataContext';

export function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = usePatientData();
  const navigate = useNavigate();
  const [tab, setTab] = useState('all');
  const unread = notifications.filter((n) => n.unread);
  const list = tab === 'unread' ? unread : notifications;
  const groups = [
  { label: 'Today', items: list.filter((n) => n.today) },
  { label: 'Earlier', items: list.filter((n) => !n.today) }].
  filter((g) => g.items.length);

  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Notifications"
        backTo="/app"
        backLabel="Home"
        actions={
        <Button variant="ghost" size="sm" leftIcon={<CheckCheckIcon />} disabled={unread.length === 0} onClick={markAllNotificationsRead}>
            Mark all read
          </Button>
        } />
      
      <Tabs
        ariaLabel="Notification filter"
        value={tab}
        onChange={setTab}
        tabs={[
        { id: 'all', label: 'All', count: notifications.length },
        { id: 'unread', label: 'Unread', count: unread.length }]
        } />
      
      {groups.length === 0 ?
      <div className="mt-5 rounded-card border border-line bg-white shadow-card">
          <EmptyState icon={BellOffIcon} title="You’re all caught up" description="New reminders, results and booking updates will appear here." />
        </div> :

      <div className="mt-5 space-y-5">
          {groups.map((g) =>
        <section key={g.label} aria-label={g.label}>
              <h2 className="mb-2 text-sm font-semibold text-ink-500">{g.label}</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-white shadow-card">
                {g.items.map((n) =>
            <NotificationItem
              key={n.id}
              notification={n}
              onOpen={() => {
                markNotificationRead(n.id);
                if (n.link) navigate(n.link);
              }} />

            )}
              </ul>
            </section>
        )}
        </div>
      }
    </PageContainer>);

}
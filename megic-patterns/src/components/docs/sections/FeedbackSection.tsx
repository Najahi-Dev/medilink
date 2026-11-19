import React, { useState } from 'react';
import { CalendarClockIcon, CalendarOffIcon, CalendarPlusIcon, SearchXIcon } from 'lucide-react';
import { timeOptions } from '../../../data/clinic';
import { isDateUnavailable } from '../../../utils/schedule';
import { notify } from '../../../utils/notify';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { DatePicker } from '../../ui/DatePicker';
import { EmptyState } from '../../ui/EmptyState';
import { Modal } from '../../ui/Modal';
import { Select } from '../../ui/Select';
import { Skeleton } from '../../ui/Skeleton';
import { ToastCard } from '../../ui/ToastCard';
import { DocSection } from '../DocSection';
import { Specimen } from '../Specimen';

const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

export function FeedbackSection() {
  const [dialog, setDialog] = useState<'cancel' | 'confirm' | 'reschedule' | null>(null);
  const [newDate, setNewDate] = useState<Date | null>(new Date(2026, 10, 13));
  const [newTime, setNewTime] = useState('10:30');
  const close = () => setDialog(null);

  const summary =
  <dl className="grid grid-cols-[88px_1fr] gap-y-2 rounded-lg border border-line bg-canvas p-4 text-sm">
      <dt className="text-ink-500">Patient</dt>
      <dd className="font-medium text-ink-900">Isabella Rossi</dd>
      <dt className="text-ink-500">Service</dt>
      <dd className="font-medium text-ink-900">Echocardiogram · Dr. Amelia Hart</dd>
      <dt className="text-ink-500">When</dt>
      <dd className="font-medium text-ink-900">Wed, 11 Nov 2026 · 10:30</dd>
    </dl>;


  return (
    <DocSection
      id="feedback"
      title="Feedback & states"
      description="Dialogs confirm consequential actions, toasts confirm everything else. Every list and table defines its loading and empty state.">
      
      <Specimen title="Modals & confirmation dialogs" description="Destructive actions use the danger tone and state the consequence. Escape or the backdrop closes; focus returns to the trigger.">
        <div className="flex flex-wrap gap-3">
          <Button variant="danger" onClick={() => setDialog('cancel')}>
            Cancel appointment
          </Button>
          <Button onClick={() => setDialog('confirm')}>Confirm booking</Button>
          <Button variant="outline" leftIcon={<CalendarClockIcon />} onClick={() => setDialog('reschedule')}>
            Reschedule
          </Button>
        </div>
      </Specimen>

      <Specimen title="Toasts" description="Top-right on desktop, top on mobile. Auto-dismiss after 4.5s; errors include a recovery action." bare>
        <div className="grid gap-4 md:grid-cols-2">
          <ToastCard tone="success" title="Appointment confirmed" description="Dr. Amelia Hart · Wed 11 Nov, 10:30" />
          <ToastCard tone="error" title="Payment failed" description="Card ending 4417 was declined." actionLabel="Try another card" />
          <ToastCard tone="info" title="Reminder sent" description="SMS sent to Oliver Grant for tomorrow, 09:15." />
          <ToastCard tone="warning" title="Doctor running late" description="Dr. Rahul Menon is about 15 minutes behind." />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => notify({ tone: 'success', title: 'Appointment confirmed', description: 'Dr. Amelia Hart · Wed 11 Nov, 10:30' })}>
            Trigger success
          </Button>
          <Button variant="outline" size="sm" onClick={() => notify({ tone: 'error', title: 'Payment failed', description: 'Card ending 4417 was declined.', actionLabel: 'Try another card', onAction: () => undefined })}>
            Trigger error
          </Button>
          <Button variant="outline" size="sm" onClick={() => notify({ tone: 'warning', title: 'Doctor running late', description: 'Dr. Rahul Menon is about 15 minutes behind.' })}>
            Trigger warning
          </Button>
        </div>
      </Specimen>

      <div className="grid gap-10 xl:grid-cols-2">
        <Specimen title="Empty states" description="Explain why it's empty and offer the next step." bare>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-card border border-line bg-white shadow-card">
              <EmptyState
                icon={CalendarOffIcon}
                title="No upcoming visits"
                description="When you book an appointment, it'll show up here."
                action={<Button leftIcon={<CalendarPlusIcon />}>Book now</Button>} />
              
            </div>
            <div className="rounded-card border border-line bg-white shadow-card">
              <EmptyState
                icon={SearchXIcon}
                title="No patients found"
                description='Nothing matches "Rossi" at Northgate.'
                action={<Button variant="outline">Clear search</Button>} />
              
            </div>
          </div>
        </Specimen>

        <Specimen title="Loading skeletons" description="Mirror the final layout so nothing jumps when data arrives." bare>
          <div className="grid gap-4 sm:grid-cols-2" role="status" aria-label="Loading">
            <div className="rounded-card border border-line bg-white p-5 shadow-card">
              <div className="flex justify-between">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-9 w-9 rounded-lg" />
              </div>
              <Skeleton className="mt-3 h-7 w-20" />
              <Skeleton className="mt-4 h-3 w-36" />
            </div>
            <div className="rounded-card border border-line bg-white p-5 shadow-card">
              <div className="flex items-center gap-3">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="mt-4 h-3 w-full" />
              <Skeleton className="mt-2 h-3 w-3/4" />
            </div>
            <div className="space-y-3 rounded-card border border-line bg-white p-5 shadow-card sm:col-span-2">
              {[0, 1, 2].map((i) =>
              <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-3.5 w-10" />
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <Skeleton className="h-3.5 flex-1" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              )}
            </div>
          </div>
        </Specimen>
      </div>

      <ConfirmDialog
        open={dialog === 'cancel'}
        onClose={close}
        tone="danger"
        title="Cancel this appointment?"
        description="The patient will be notified by SMS and email. Cancelling within 24 hours may incur a $25 fee."
        confirmLabel="Cancel appointment"
        cancelLabel="Keep appointment"
        onConfirm={async () => {
          await wait(900);
          notify({ tone: 'success', title: 'Appointment cancelled', description: 'Isabella Rossi has been notified.', actionLabel: 'Undo', onAction: () => undefined });
        }}>
        
        {summary}
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === 'confirm'}
        onClose={close}
        title="Confirm this booking?"
        description="The slot is held for 10 minutes. A $20 deposit is charged now and deducted from the final bill."
        confirmLabel="Confirm & pay $20"
        onConfirm={async () => {
          await wait(900);
          notify({ tone: 'success', title: 'Booking confirmed', description: 'Wed 11 Nov at 10:30 with Dr. Amelia Hart.' });
        }}>
        
        {summary}
      </ConfirmDialog>

      <Modal
        open={dialog === 'reschedule'}
        onClose={close}
        title="Reschedule appointment"
        description="Echocardiogram with Dr. Amelia Hart, currently Wed 11 Nov at 10:30."
        footer={
        <>
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button
            onClick={() => {
              close();
              notify({ tone: 'success', title: 'Appointment moved', description: `New time: ${newTime} on ${newDate?.toDateString() ?? ''}.` });
            }}>
            
              Save new time
            </Button>
          </>
        }>
        
        <div className="grid gap-4 sm:grid-cols-2">
          <DatePicker label="New date" value={newDate} onChange={setNewDate} isDisabled={isDateUnavailable} />
          <Select label="New time" options={timeOptions} value={newTime} onChange={setNewTime} />
        </div>
      </Modal>
    </DocSection>);

}
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { initialDoctorAppointments } from '../data/doctorAppointments';
import { initialBlockedPeriods, initialDoctorAccount, initialDoctorNotifications, initialWeeklySchedule } from '../data/doctorPortal';
import type { AppNotification } from '../types/medilink';
import type { BlockedPeriod, DoctorAccount, DoctorAppointment, DoctorConsultation, StatusEvent, WeeklyDay } from '../types/doctor';
import { nowStamp } from '../utils/doctorSchedule';

interface DoctorDataValue {
  appointments: DoctorAppointment[];
  notifications: AppNotification[];
  weekly: WeeklyDay[];
  blocks: BlockedPeriod[];
  account: DoctorAccount;
  confirm: (id: string) => void;
  complete: (id: string) => void;
  cancel: (id: string, reason: string, note?: string) => void;
  reschedule: (id: string, date: string, time: string, previous: string) => void;
  saveConsultation: (id: string, record: DoctorConsultation) => void;
  setWeekly: (days: WeeklyDay[]) => void;
  addBlock: (block: BlockedPeriod, cancelIds?: string[]) => void;
  removeBlock: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateAccount: (a: DoctorAccount) => void;
}

const DoctorDataContext = createContext<DoctorDataValue | null>(null);

const ME = 'Dr. Amelia Hart';

export function DoctorDataProvider({ children }: {children: React.ReactNode;}) {
  const [appointments, setAppointments] = useState(initialDoctorAppointments);
  const [notifications, setNotifications] = useState(initialDoctorNotifications);
  const [weekly, setWeekly] = useState(initialWeeklySchedule);
  const [blocks, setBlocks] = useState(initialBlockedPeriods);
  const [account, setAccount] = useState(initialDoctorAccount);

  const push = useCallback((ids: string[], patch: Partial<DoctorAppointment>, event: Omit<StatusEvent, 'at'>) => {
    setAppointments((list) =>
    list.map((a) => ids.includes(a.id) ? { ...a, ...patch, history: [...a.history, { ...event, at: nowStamp() }] } : a)
    );
  }, []);

  const value = useMemo<DoctorDataValue>(
    () => ({
      appointments,
      notifications,
      weekly,
      blocks,
      account,
      confirm: (id) => push([id], { status: 'confirmed' }, { label: 'Confirmed', status: 'confirmed', by: ME }),
      complete: (id) => push([id], { status: 'completed' }, { label: 'Completed', status: 'completed', by: ME }),
      cancel: (id, reason, note) =>
      push([id], { status: 'cancelled' }, { label: 'Cancelled', status: 'cancelled', by: ME, note: [reason, note].filter(Boolean).join(' · ') + ' · Patient notified by SMS & email' }),
      reschedule: (id, date, time, previous) =>
      push([id], { date, time, status: 'confirmed' }, { label: 'Rescheduled', status: 'rescheduled', by: ME, note: `Moved from ${previous} · Patient notified by SMS & email` }),
      saveConsultation: (id, record) => {
        const target = appointments.find((a) => a.id === id);
        setAppointments((list) => list.map((a) => a.id === id ? { ...a, consultation: record } : a));
        if (record.submitted && target?.status === 'confirmed') {
          push([id], { status: 'completed' }, { label: 'Completed', status: 'completed', by: ME, note: 'Consultation information submitted' });
        }
      },
      setWeekly,
      addBlock: (block, cancelIds = []) => {
        setBlocks((list) => [...list, block].sort((a, b) => a.from.localeCompare(b.from)));
        if (cancelIds.length) {
          push(cancelIds, { status: 'cancelled' }, { label: 'Cancelled', status: 'cancelled', by: ME, note: `Doctor unavailable (${block.reason}) · Patient notified by SMS & email with rebooking link` });
        }
      },
      removeBlock: (id) => setBlocks((list) => list.filter((b) => b.id !== id)),
      markNotificationRead: (id) => setNotifications((list) => list.map((n) => n.id === id ? { ...n, unread: false } : n)),
      markAllNotificationsRead: () => setNotifications((list) => list.map((n) => ({ ...n, unread: false }))),
      updateAccount: setAccount
    }),
    [appointments, notifications, weekly, blocks, account, push]
  );

  return <DoctorDataContext.Provider value={value}>{children}</DoctorDataContext.Provider>;
}

export function useDoctorData() {
  const ctx = useContext(DoctorDataContext);
  if (!ctx) throw new Error('useDoctorData must be used inside DoctorDataProvider');
  return ctx;
}
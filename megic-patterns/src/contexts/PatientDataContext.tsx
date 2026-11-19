import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { demoConversations, demoPatientAppointments, demoPatientNotifications, demoSupportRequests } from '../data/patientPortal';
import type { AppNotification, Conversation, PatientAppointment, PatientProfile, PatientRecord, SupportRequest } from '../types/medilink';
import { profileFromRecord } from '../utils/profile';

const DEMO_ID = '20481736';

interface PatientDataValue {
  profile: PatientProfile;
  appointments: PatientAppointment[];
  notifications: AppNotification[];
  supportRequests: SupportRequest[];
  conversations: Conversation[];
  updateProfile: (profile: PatientProfile) => void;
  addAppointment: (a: PatientAppointment) => void;
  cancelAppointment: (id: string, reason: string) => void;
  rescheduleAppointment: (id: string, date: string, time: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addSupportRequest: (r: Omit<SupportRequest, 'ref' | 'date' | 'status'>) => SupportRequest;
  sendMessage: (conversationId: string, text: string, from?: 'patient' | 'staff', author?: string) => void;
  markConversationRead: (id: string) => void;
}

const PatientDataContext = createContext<PatientDataValue | null>(null);

const stamp = () => format(new Date(), 'd MMM yyyy, HH:mm');

export function PatientDataProvider({ patient, children }: {patient: PatientRecord | null;children: React.ReactNode;}) {
  const demo = patient?.id === DEMO_ID;
  const [profile, setProfile] = useState<PatientProfile>(() =>
  patient ? profileFromRecord(patient, demo) : profileFromRecord({ id: '', name: '', email: '', nic: '', mobile: '' }, false)
  );
  const [appointments, setAppointments] = useState<PatientAppointment[]>(demo ? demoPatientAppointments : []);
  const [notifications, setNotifications] = useState<AppNotification[]>(
    demo ?
    demoPatientNotifications :
    [{ id: 'welcome', kind: 'booking', title: 'Welcome to MediLink', body: 'Your Patient ID is active. Book your first appointment any time.', time: 'Just now', unread: true, today: true, link: '/app/search' }]
  );
  const [supportRequests, setSupportRequests] = useState<SupportRequest[]>(demo ? demoSupportRequests : []);
  const [conversations, setConversations] = useState<Conversation[]>(
    demo ?
    demoConversations :
    [
    {
      id: 'c1',
      title: 'MediLink reception',
      subtitle: 'All branches · Front desk',
      initials: 'MR',
      unread: 1,
      messages: [{ id: 'w1', from: 'staff', author: 'MediLink reception', text: 'Welcome! Message us here with any question about bookings or visits.', day: 'Today', time: format(new Date(), 'HH:mm') }]
    }]

  );

  const updateAppointment = useCallback((id: string, patch: Partial<PatientAppointment>) => {
    setAppointments((list) => list.map((a) => a.id === id ? { ...a, ...patch } : a));
  }, []);

  const addSupportRequest = useCallback((r: Omit<SupportRequest, 'ref' | 'date' | 'status'>) => {
    const request: SupportRequest = { ...r, ref: `SR-${10530 + Math.floor(Math.random() * 400)}`, date: '2026-11-09', status: 'Open' };
    setSupportRequests((list) => [request, ...list]);
    return request;
  }, []);

  const sendMessage = useCallback((conversationId: string, text: string, from: 'patient' | 'staff' = 'patient', author = 'You') => {
    setConversations((list) =>
    list.map((c) =>
    c.id === conversationId ?
    { ...c, messages: [...c.messages, { id: `m${Date.now()}`, from, author, text, day: 'Today', time: format(new Date(), 'HH:mm') }] } :
    c
    )
    );
  }, []);

  const value = useMemo<PatientDataValue>(
    () => ({
      profile,
      appointments,
      notifications,
      supportRequests,
      conversations,
      updateProfile: setProfile,
      addAppointment: (a) => setAppointments((list) => [a, ...list]),
      cancelAppointment: (id, reason) => updateAppointment(id, { status: 'cancelled', cancelledAt: stamp(), cancelReason: reason }),
      rescheduleAppointment: (id, date, time) => {
        const current = appointments.find((a) => a.id === id);
        updateAppointment(id, { date, time, status: 'pending', confirmedAt: undefined, rescheduledFrom: current ? `${current.date} ${current.time}` : undefined });
      },
      markNotificationRead: (id) => setNotifications((list) => list.map((n) => n.id === id ? { ...n, unread: false } : n)),
      markAllNotificationsRead: () => setNotifications((list) => list.map((n) => ({ ...n, unread: false }))),
      addSupportRequest,
      sendMessage,
      markConversationRead: (id) => setConversations((list) => list.map((c) => c.id === id ? { ...c, unread: 0 } : c))
    }),
    [profile, appointments, notifications, supportRequests, conversations, updateAppointment, addSupportRequest, sendMessage]
  );

  return <PatientDataContext.Provider value={value}>{children}</PatientDataContext.Provider>;
}

export function usePatientData() {
  const ctx = useContext(PatientDataContext);
  if (!ctx) throw new Error('usePatientData must be used within PatientDataProvider');
  return ctx;
}
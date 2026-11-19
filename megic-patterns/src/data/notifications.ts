import type { AppNotification } from '../types/medilink';

export const patientNotifications: AppNotification[] = [
{ id: 'n1', kind: 'reminder', title: 'Appointment in 2 days', body: 'Echocardiogram with Dr. Amelia Hart, Wed 11 Nov at 10:30.', time: '10 min ago', unread: true },
{ id: 'n2', kind: 'result', title: 'Lab results ready', body: 'Your blood test panel from 20 Oct is available in Records.', time: '2 h ago', unread: true },
{ id: 'n3', kind: 'booking', title: 'Booking received', body: 'Skin screening on Thu 19 Nov is awaiting confirmation.', time: 'Yesterday', unread: false },
{ id: 'n4', kind: 'cancellation', title: 'Physiotherapy cancelled', body: 'Your 21 Sep session was cancelled. No fee was charged.', time: '21 Sep', unread: false }];


export const staffNotifications: AppNotification[] = [
{ id: 's1', kind: 'booking', title: 'New booking request', body: 'Isabella Rossi requested an echocardiogram, Wed 11 Nov 10:30.', time: '4 min ago', unread: true },
{ id: 's2', kind: 'cancellation', title: 'Appointment cancelled', body: 'Chloe Bennett cancelled her 11:30 skin screening.', time: '25 min ago', unread: true },
{ id: 's3', kind: 'reminder', title: 'Patient waiting', body: 'Oliver Grant checked in for 09:15 and is in the waiting room.', time: '38 min ago', unread: true },
{ id: 's4', kind: 'result', title: 'Report shared', body: 'October branch utilisation report is ready to download.', time: 'Yesterday', unread: false }];
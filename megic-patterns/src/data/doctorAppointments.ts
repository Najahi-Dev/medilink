import type { AppointmentStatus, ConsultType } from '../types/medilink';
import type { DoctorAppointment, DoctorConsultation, StatusEvent } from '../types/doctor';

const RECEPTION = 'Kumari Jayawardena (Reception)';
const DOCTOR = 'Dr. Amelia Hart';

interface Seed {
  id: string;
  patientId: string;
  date: string;
  time: string;
  type?: ConsultType;
  service: string;
  reason: string;
  status: AppointmentStatus;
  bookedAt: string;
  notes?: string;
  attachments?: string[];
  duration?: number;
  cancelNote?: string;
  rescheduledFrom?: string;
  consultation?: DoctorConsultation;
}

function build(s: Seed): DoctorAppointment {
  const day = s.date.split('-')[2].replace(/^0/, '');
  const history: StatusEvent[] = [{ label: 'Booked', status: 'booked', at: s.bookedAt, by: 'Patient · MediLink app' }];
  if (s.rescheduledFrom) history.push({ label: 'Rescheduled', status: 'rescheduled', at: s.bookedAt, by: 'Patient · MediLink app', note: `Moved from ${s.rescheduledFrom}` });
  if (['confirmed', 'completed', 'noShow'].includes(s.status)) history.push({ label: 'Confirmed', status: 'confirmed', at: s.bookedAt.replace(/\d\d:\d\d$/, '16:20'), by: RECEPTION });
  if (s.status === 'completed') history.push({ label: 'Completed', status: 'completed', at: `${day} Nov 2026, ${s.time}`, by: DOCTOR });
  if (s.status === 'noShow') history.push({ label: 'No-show', status: 'noShow', at: `${day} Nov 2026, ${s.time}`, by: RECEPTION, note: 'Patient did not arrive within 20 minutes' });
  if (s.status === 'cancelled') history.push({ label: 'Cancelled', status: 'cancelled', at: '9 Nov 2026, 07:52', by: 'Patient · MediLink app', note: s.cancelNote });
  return {
    id: s.id,
    patientId: s.patientId,
    date: s.date,
    time: s.time,
    duration: s.duration ?? 30,
    type: s.type ?? 'in-person',
    service: s.service,
    reason: s.reason,
    notes: s.notes,
    attachments: s.attachments,
    status: s.status,
    history,
    consultation: s.consultation
  };
}

const seeds: Seed[] = [
// Past week
{ id: 'APT-23960', patientId: 'P-7730', date: '2026-11-04', time: '09:00', service: 'Cardiac check-up', reason: 'Routine check-up', status: 'completed', bookedAt: '28 Oct 2026, 11:04' },
{ id: 'APT-23971', patientId: 'P-6618', date: '2026-11-05', time: '10:30', service: 'Echocardiogram', reason: 'Test results review', status: 'completed', bookedAt: '29 Oct 2026, 09:12' },
{ id: 'APT-23988', patientId: 'P-5521', date: '2026-11-06', time: '09:30', service: 'Cardiology consultation', reason: 'Follow-up visit', status: 'noShow', bookedAt: '30 Oct 2026, 14:40' },
{
  id: 'APT-23994', patientId: 'P-4410', date: '2026-11-06', time: '11:00', service: 'Hypertension review', reason: 'Follow-up visit', status: 'completed', bookedAt: '1 Nov 2026, 08:15',
  consultation: {
    findings: 'BP 132/84. Mild bilateral ankle oedema, no pitting above the ankle. Chest clear.',
    advice: 'Reduce salt. Elevate legs in the evening. Repeat electrolytes before next review.',
    prescriptions: [{ id: 'rx-a1', medicine: 'Losartan', dose: '50 mg', frequency: 'Once daily (morning)', duration: '30 days' }],
    tests: ['Serum electrolytes'],
    followUp: true,
    followUpDate: '2026-11-18',
    visibleToPatient: true,
    updatedAt: '6 Nov 2026, 11:40',
    submitted: false
  }
},

// Today · Mon 9 Nov
{
  id: 'APT-24081', patientId: '20481736', date: '2026-11-09', time: '08:30', service: 'Cardiac check-up', reason: 'Routine check-up', status: 'completed', bookedAt: '2 Nov 2026, 19:22',
  consultation: {
    findings: 'BP 124/80, HR 72 regular. Heart sounds normal, no murmurs. Resting ECG: sinus rhythm, no ischaemic changes.',
    advice: 'Continue regular exercise (30 min brisk walking, 5 days a week). Reduce salt and caffeine. Book echo to rule out structural cause of evening palpitations.',
    prescriptions: [{ id: 'rx1', medicine: 'Magnesium glycinate', dose: '200 mg', frequency: 'Once daily (night)', duration: '30 days' }],
    tests: ['Echocardiogram', 'Thyroid function (TSH)'],
    followUp: true,
    followUpDate: '2026-11-11',
    visibleToPatient: true,
    updatedAt: '9 Nov 2026, 09:05',
    submitted: true
  }
},
{ id: 'APT-24084', patientId: '31570928', date: '2026-11-09', time: '09:15', service: 'Follow-up consultation', reason: 'Follow-up visit', status: 'confirmed', bookedAt: '27 Oct 2026, 10:00', notes: 'BP readings at home attached. Morning dizziness twice last week.', attachments: ['home-bp-log-oct.pdf'] },
{ id: 'APT-24086', patientId: 'P-3307', date: '2026-11-09', time: '10:00', service: 'Cardiology consultation', reason: 'New symptoms', status: 'confirmed', bookedAt: '5 Nov 2026, 13:41', duration: 45, notes: 'Chest tightness when climbing stairs, about 3 weeks. No pain at rest.' },
{ id: 'APT-24088', patientId: 'P-2291', date: '2026-11-09', time: '10:45', type: 'online', service: 'ECG review', reason: 'Test results review', status: 'pending', bookedAt: '8 Nov 2026, 21:10', attachments: ['ecg-holter-summary.pdf'] },
{ id: 'APT-24090', patientId: 'P-4410', date: '2026-11-09', time: '11:30', service: 'Hypertension review', reason: 'Prescription renewal', status: 'confirmed', bookedAt: '3 Nov 2026, 08:02' },
{ id: 'APT-24093', patientId: 'P-1188', date: '2026-11-09', time: '14:00', service: 'Cardiology consultation', reason: 'Second opinion', status: 'pending', bookedAt: '9 Nov 2026, 08:31', rescheduledFrom: 'Tue 10 Nov, 15:00' },
{ id: 'APT-24095', patientId: 'P-9042', date: '2026-11-09', time: '14:45', service: 'Follow-up consultation', reason: 'Follow-up visit', status: 'cancelled', bookedAt: '1 Nov 2026, 17:45', cancelNote: 'Patient: feeling better, will rebook if needed' },
{ id: 'APT-24097', patientId: 'P-8120', date: '2026-11-09', time: '15:30', type: 'online', service: 'Medication review', reason: 'Prescription renewal', status: 'confirmed', bookedAt: '4 Nov 2026, 12:12' },
{ id: 'APT-24099', patientId: 'P-6702', date: '2026-11-09', time: '16:15', service: 'Cardiology consultation', reason: 'New symptoms', status: 'pending', bookedAt: '9 Nov 2026, 09:29', notes: 'Fluttering in chest after coffee.' },

// Rest of the week
{ id: 'APT-24104', patientId: 'P-5630', date: '2026-11-10', time: '09:00', service: 'Cardiac check-up', reason: 'Routine check-up', status: 'confirmed', bookedAt: '2 Nov 2026, 10:10', duration: 45 },
{ id: 'APT-24106', patientId: 'P-7015', date: '2026-11-10', time: '10:30', service: 'Cardiology consultation', reason: 'New symptoms', status: 'pending', bookedAt: '8 Nov 2026, 18:03' },
{ id: 'APT-24109', patientId: 'P-2840', date: '2026-11-10', time: '14:00', type: 'online', service: 'Follow-up consultation', reason: 'Follow-up visit', status: 'confirmed', bookedAt: '3 Nov 2026, 15:30' },
{ id: 'APT-24120', patientId: '20481736', date: '2026-11-11', time: '10:30', service: 'Echocardiogram', reason: 'Follow-up visit', status: 'confirmed', bookedAt: '9 Nov 2026, 09:08', duration: 45 },
{ id: 'APT-24122', patientId: 'P-3951', date: '2026-11-11', time: '11:30', service: 'Cardiology consultation', reason: 'New symptoms', status: 'pending', bookedAt: '7 Nov 2026, 20:44' },
{ id: 'APT-24124', patientId: 'P-6618', date: '2026-11-11', time: '15:00', service: 'Follow-up consultation', reason: 'Test results review', status: 'confirmed', bookedAt: '5 Nov 2026, 11:00' },
{ id: 'APT-24127', patientId: 'P-4802', date: '2026-11-12', time: '09:30', service: 'Cardiac check-up', reason: 'Routine check-up', status: 'confirmed', bookedAt: '4 Nov 2026, 09:20' },
{ id: 'APT-24129', patientId: 'P-1975', date: '2026-11-12', time: '10:15', service: 'Cardiology consultation', reason: 'Follow-up visit', status: 'cancelled', bookedAt: '2 Nov 2026, 14:00', cancelNote: 'Patient: travelling for work' },
{ id: 'APT-24131', patientId: 'P-5214', date: '2026-11-12', time: '14:30', service: 'Cardiology consultation', reason: 'Second opinion', status: 'pending', bookedAt: '8 Nov 2026, 16:16' },
{ id: 'APT-24135', patientId: 'P-7730', date: '2026-11-13', time: '09:00', service: 'Follow-up consultation', reason: 'Test results review', status: 'confirmed', bookedAt: '4 Nov 2026, 10:30' },
{ id: 'APT-24137', patientId: 'P-3388', date: '2026-11-13', time: '09:45', service: 'Hypertension review', reason: 'Prescription renewal', status: 'confirmed', bookedAt: '5 Nov 2026, 08:48' },
{ id: 'APT-24139', patientId: 'P-8811', date: '2026-11-13', time: '11:00', type: 'online', service: 'Cardiology consultation', reason: 'New symptoms', status: 'pending', bookedAt: '9 Nov 2026, 07:40' },
{ id: 'APT-24142', patientId: 'P-2056', date: '2026-11-13', time: '15:00', service: 'Cardiac check-up', reason: 'Routine check-up', status: 'confirmed', bookedAt: '6 Nov 2026, 13:15', duration: 45 },
{ id: 'APT-24146', patientId: 'P-6044', date: '2026-11-14', time: '09:30', service: 'Cardiology consultation', reason: 'Follow-up visit', status: 'confirmed', bookedAt: '6 Nov 2026, 17:50' },

// Next week
{ id: 'APT-24151', patientId: 'P-3307', date: '2026-11-16', time: '10:00', service: 'Follow-up consultation', reason: 'Test results review', status: 'pending', bookedAt: '8 Nov 2026, 12:22' },
{ id: 'APT-24156', patientId: 'P-4410', date: '2026-11-18', time: '11:00', service: 'Hypertension review', reason: 'Follow-up visit', status: 'confirmed', bookedAt: '6 Nov 2026, 09:00' },
{ id: 'APT-24163', patientId: 'P-5630', date: '2026-11-24', time: '09:30', service: 'Echocardiogram', reason: 'Test results review', status: 'confirmed', bookedAt: '7 Nov 2026, 11:45', duration: 45 }];


export const initialDoctorAppointments: DoctorAppointment[] = seeds.map(build);
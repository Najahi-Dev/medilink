import type { AppNotification } from '../types/medilink';
import type { BlockedPeriod, DoctorAccount, DoctorActivity, DoctorPatient, PreviousNote, WeeklyDay } from '../types/doctor';

export const doctorPatients: Record<string, DoctorPatient> = {
  '20481736': { id: '20481736', name: 'Hannah Lim', age: 34, gender: 'Female', phone: '077 123 4567', email: 'hannah.lim@gmail.com', bloodGroup: 'O+', allergies: ['Penicillin'], conditions: [], visits: 4 },
  '31570928': { id: '31570928', name: 'Ruwan Perera', age: 40, gender: 'Male', phone: '071 234 5678', email: 'ruwan.perera@outlook.com', bloodGroup: 'B+', allergies: [], conditions: ['Hypertension', 'Type 2 diabetes'], visits: 7 },
  'P-3307': { id: '30719954', name: 'Nimali Fernando', age: 52, gender: 'Female', phone: '076 552 1043', email: 'nimali.f@gmail.com', bloodGroup: 'A+', allergies: ['Aspirin'], conditions: ['High cholesterol'], visits: 0 },
  'P-2291': { id: '22914408', name: 'Tharindu Jayasinghe', age: 45, gender: 'Male', phone: '070 881 2290', email: 'tharindu.j@yahoo.com', allergies: [], conditions: ['Atrial fibrillation (paroxysmal)'], visits: 2 },
  'P-4410': { id: '44103379', name: 'Aisha Rahman', age: 61, gender: 'Female', phone: '077 410 9921', email: 'aisha.rahman@gmail.com', bloodGroup: 'O-', allergies: [], conditions: ['Hypertension'], visits: 11 },
  'P-1188': { id: '11885201', name: 'Kasun Wijesinghe', age: 38, gender: 'Male', phone: '075 118 8007', email: 'kasun.w@gmail.com', allergies: ['Sulfa drugs'], conditions: [], visits: 0 },
  'P-9042': { id: '90426615', name: 'Malini Gunawardena', age: 57, gender: 'Female', phone: '071 904 2213', email: 'malini.g@hotmail.com', allergies: [], conditions: ['Mitral valve prolapse'], visits: 5 },
  'P-8120': { id: '81204437', name: 'David Chen', age: 66, gender: 'Male', phone: '077 812 0450', email: 'david.chen@gmail.com', bloodGroup: 'AB+', allergies: [], conditions: ['Heart failure (HFrEF)', 'CKD stage 2'], visits: 14 },
  'P-6702': { id: '67023318', name: 'Priyanka Silva', age: 29, gender: 'Female', phone: '076 670 2281', email: 'priyanka.silva@gmail.com', allergies: [], conditions: [], visits: 0 },
  'P-5630': { id: '56301192', name: 'Sanjay Patel', age: 49, gender: 'Male', phone: '070 563 0019', email: 'sanjay.patel@outlook.com', allergies: [], conditions: ['Hypertension'], visits: 3 },
  'P-7015': { id: '70157740', name: 'Dilani Rajapaksa', age: 42, gender: 'Female', phone: '077 701 5532', email: 'dilani.r@gmail.com', allergies: ['Latex'], conditions: [], visits: 0 },
  'P-2840': { id: '28406613', name: 'Ishara de Silva', age: 36, gender: 'Female', phone: '071 284 0067', email: 'ishara.ds@gmail.com', allergies: [], conditions: ['Supraventricular tachycardia'], visits: 2 },
  'P-3951': { id: '39518804', name: 'Mohamed Rizwan', age: 55, gender: 'Male', phone: '075 395 1120', email: 'm.rizwan@gmail.com', allergies: [], conditions: ['Type 2 diabetes'], visits: 0 },
  'P-6618': { id: '66187725', name: 'Chamari Atapattu', age: 47, gender: 'Female', phone: '076 661 8840', email: 'chamari.a@yahoo.com', allergies: [], conditions: [], visits: 3 },
  'P-4802': { id: '48022251', name: 'Lakshan Mendis', age: 33, gender: 'Male', phone: '077 480 2219', email: 'lakshan.m@gmail.com', allergies: [], conditions: [], visits: 1 },
  'P-1975': { id: '19758836', name: 'Fathima Nazeer', age: 44, gender: 'Female', phone: '071 197 5503', email: 'fathima.n@gmail.com', allergies: [], conditions: ['Anaemia'], visits: 2 },
  'P-5214': { id: '52141197', name: 'Roshan Abeysekera', age: 58, gender: 'Male', phone: '070 521 4408', email: 'roshan.a@gmail.com', allergies: [], conditions: ['Prior stent (LAD, 2021)'], visits: 0 },
  'P-7730': { id: '77306642', name: 'Anjali Kumar', age: 51, gender: 'Female', phone: '077 773 0091', email: 'anjali.kumar@gmail.com', allergies: [], conditions: ['High cholesterol'], visits: 6 },
  'P-3388': { id: '33884410', name: 'Nuwan Dissanayake', age: 63, gender: 'Male', phone: '076 338 8125', email: 'nuwan.d@gmail.com', allergies: ['Ibuprofen'], conditions: ['Hypertension'], visits: 9 },
  'P-8811': { id: '88117029', name: 'Sarah Thompson', age: 39, gender: 'Female', phone: '077 881 1460', email: 'sarah.t@outlook.com', allergies: [], conditions: [], visits: 0 },
  'P-2056': { id: '20563378', name: 'Gayan Herath', age: 46, gender: 'Male', phone: '071 205 6634', email: 'gayan.herath@gmail.com', allergies: [], conditions: [], visits: 1 },
  'P-6044': { id: '60449912', name: 'Kavindi Perera', age: 27, gender: 'Female', phone: '075 604 4170', email: 'kavindi.p@gmail.com', allergies: [], conditions: [], visits: 1 },
  'P-5521': { id: '55216603', name: 'Ayesha Perera', age: 31, gender: 'Female', phone: '077 552 1180', email: 'ayesha.p@gmail.com', allergies: [], conditions: [], visits: 1 }
};

export const previousNotes: PreviousNote[] = [
{ id: 'pn-h1', patientId: '20481736', date: '2026-09-30', doctor: 'Dr. Rahul Menon', title: 'General check-up', summary: 'Healthy adult. Mild vitamin D deficiency. Advised supplements and sunlight exposure.', medicines: ['Vitamin D3 1000 IU, daily, 3 months'] },
{ id: 'pn-h2', patientId: '20481736', date: '2026-11-09', doctor: 'Dr. Amelia Hart', title: 'Cardiac check-up', summary: 'Normal exam and ECG. Evening palpitations, likely benign. Echo and TSH ordered.', medicines: ['Magnesium glycinate 200 mg, night, 30 days'] },
{ id: 'pn-r1', patientId: '31570928', date: '2026-10-12', doctor: 'Dr. Amelia Hart', title: 'Hypertension follow-up', summary: 'BP 148/94 on amlodipine 5 mg. Increased to 10 mg. Review in 4 weeks with home BP log.', medicines: ['Amlodipine 10 mg, morning, 30 days', 'Metformin 500 mg, twice daily, ongoing'] },
{ id: 'pn-r2', patientId: '31570928', date: '2026-08-20', doctor: 'Dr. Amelia Hart', title: 'Initial consultation', summary: 'New diagnosis of stage 1 hypertension. Lifestyle advice given. HbA1c 7.1%.', medicines: ['Amlodipine 5 mg, morning, 60 days'] },
{ id: 'pn-a1', patientId: 'P-4410', date: '2026-10-09', doctor: 'Dr. Amelia Hart', title: 'Hypertension review', summary: 'Well controlled, BP 128/82. Continue losartan. Kidney function normal.', medicines: ['Losartan 50 mg, morning, 30 days'] },
{ id: 'pn-a2', patientId: 'P-4410', date: '2026-11-06', doctor: 'Dr. Amelia Hart', title: 'Hypertension review', summary: 'Ankle swelling mild. BP 132/84. Reduce salt; repeat electrolytes.', medicines: ['Losartan 50 mg, morning, 30 days'] },
{ id: 'pn-d1', patientId: 'P-8120', date: '2026-10-21', doctor: 'Dr. Amelia Hart', title: 'Heart failure review', summary: 'NYHA II, stable. EF 38% on last echo. Weight stable. Continue current regimen.', medicines: ['Sacubitril/valsartan 49/51 mg, twice daily', 'Bisoprolol 5 mg, daily', 'Dapagliflozin 10 mg, daily'] },
{ id: 'pn-t1', patientId: 'P-2291', date: '2026-09-14', doctor: 'Dr. Amelia Hart', title: 'Palpitations', summary: 'Paroxysmal AF suspected. 48-hour Holter arranged. CHA₂DS₂-VASc 0.', medicines: [] }];


export const doctorActivity: DoctorActivity[] = [
{ id: 'ac1', kind: 'booked', patient: 'Priyanka Silva', text: 'booked a new consultation for today, 16:15', time: '12 min ago', appointmentId: 'APT-24099' },
{ id: 'ac2', kind: 'rescheduled', patient: 'Kasun Wijesinghe', text: 'moved from Tue 10 Nov, 15:00 to today, 14:00', time: '1 h ago', appointmentId: 'APT-24093' },
{ id: 'ac3', kind: 'cancelled', patient: 'Malini Gunawardena', text: 'cancelled today, 14:45 · “Feeling better”', time: '1 h ago', appointmentId: 'APT-24095' },
{ id: 'ac4', kind: 'booked', patient: 'Sarah Thompson', text: 'booked an online consultation for Fri 13 Nov, 11:00', time: '2 h ago', appointmentId: 'APT-24139' },
{ id: 'ac5', kind: 'confirmed', patient: 'Hannah Lim', text: 'echo on Wed 11 Nov, 10:30 confirmed by reception', time: '2 h ago', appointmentId: 'APT-24120' },
{ id: 'ac6', kind: 'booked', patient: 'Tharindu Jayasinghe', text: 'booked an online ECG review for today, 10:45', time: 'Yesterday', appointmentId: 'APT-24088' }];


export const initialDoctorNotifications: AppNotification[] = [
{ id: 'dn1', kind: 'booking', title: 'New booking · Priyanka Silva', body: 'Consultation today at 16:15 is awaiting your confirmation.', time: '12 min ago', unread: true, today: true, link: '/doctor/appointments/APT-24099' },
{ id: 'dn2', kind: 'reminder', title: 'Next patient in 20 minutes', body: 'Nimali Fernando · New symptoms · 10:00, Room 3.', time: '20 min ago', unread: true, today: true, link: '/doctor/appointments/APT-24086' },
{ id: 'dn3', kind: 'cancellation', title: 'Cancelled · Malini Gunawardena', body: 'Today at 14:45. The slot has been released for booking.', time: '1 h ago', unread: true, today: true, link: '/doctor/appointments/APT-24095' },
{ id: 'dn4', kind: 'booking', title: 'Rescheduled · Kasun Wijesinghe', body: 'Moved from Tue 10 Nov 15:00 to today 14:00.', time: '1 h ago', unread: false, today: true, link: '/doctor/appointments/APT-24093' },
{ id: 'dn5', kind: 'result', title: 'Results uploaded · Tharindu Jayasinghe', body: '48-hour Holter summary attached to today’s 10:45 ECG review.', time: 'Yesterday', unread: false, link: '/doctor/appointments/APT-24088' },
{ id: 'dn6', kind: 'reminder', title: 'Draft notes not submitted', body: 'Consultation notes for Aisha Rahman (6 Nov) are still marked as draft.', time: '7 Nov', unread: false, link: '/doctor/appointments/APT-23994' }];


export const weekdayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const initialWeeklySchedule: WeeklyDay[] = [
{ day: 'Monday', enabled: true, start: '08:30', end: '17:00', breakStart: '12:30', breakEnd: '13:30', slot: 45, type: 'both', clinic: 'riverside' },
{ day: 'Tuesday', enabled: true, start: '09:00', end: '17:00', breakStart: '12:30', breakEnd: '13:30', slot: 45, type: 'both', clinic: 'riverside' },
{ day: 'Wednesday', enabled: true, start: '09:00', end: '16:00', breakStart: '12:30', breakEnd: '13:30', slot: 45, type: 'in-person', clinic: 'riverside' },
{ day: 'Thursday', enabled: true, start: '09:00', end: '17:00', breakStart: '12:30', breakEnd: '13:30', slot: 45, type: 'both', clinic: 'riverside' },
{ day: 'Friday', enabled: true, start: '09:00', end: '16:00', breakStart: '12:30', breakEnd: '13:30', slot: 45, type: 'both', clinic: 'riverside' },
{ day: 'Saturday', enabled: true, start: '09:00', end: '12:30', breakStart: '', breakEnd: '', slot: 30, type: 'in-person', clinic: 'harbour' },
{ day: 'Sunday', enabled: false, start: '09:00', end: '12:00', breakStart: '', breakEnd: '', slot: 30, type: 'in-person', clinic: 'riverside' }];


export const initialBlockedPeriods: BlockedPeriod[] = [
{ id: 'bl1', from: '2026-11-23', to: '2026-11-25', allDay: true, startTime: '', endTime: '', reason: 'Conference', note: 'Asia Pacific Cardiology Congress, Singapore' },
{ id: 'bl2', from: '2026-12-04', to: '2026-12-04', allDay: false, startTime: '13:30', endTime: '17:00', reason: 'Personal', note: '' },
{ id: 'bl3', from: '2026-12-24', to: '2027-01-01', allDay: true, startTime: '', endTime: '', reason: 'Annual leave', note: '' }];


export const blockReasonOptions = ['Annual leave', 'Sick leave', 'Conference', 'Training', 'Personal', 'Other'].map((r) => ({ value: r, label: r }));

export const slotDurationOptions = [15, 20, 30, 45, 60].map((m) => ({ value: String(m), label: `${m} min` }));

export const scheduleTypeOptions = [
{ value: 'both', label: 'In-person & online' },
{ value: 'in-person', label: 'In-person only' },
{ value: 'online', label: 'Online only' }];


export const doctorCancelReasons = [
'Doctor unavailable',
'Emergency at hospital',
'Patient requested by phone',
'Duplicate booking',
'Referred to another specialist',
'Other'].
map((r) => ({ value: r, label: r }));

export const frequencyOptions = ['Once daily (morning)', 'Once daily (night)', 'Twice daily', 'Three times daily', 'Every 6 hours', 'As needed', 'Weekly'].map((f) => ({ value: f, label: f }));

export const commonTests = ['ECG', 'Echocardiogram', 'Lipid profile', 'HbA1c', 'Troponin', 'Thyroid function (TSH)', 'Full blood count', 'Serum electrolytes', 'Holter monitor (24h)', 'Treadmill stress test'];

export const initialDoctorAccount: DoctorAccount = {
  name: 'Dr. Amelia Hart',
  initials: 'AH',
  specialty: 'Consultant Cardiologist',
  registration: 'SLMC 21874',
  email: 'a.hart@medilink.health',
  phone: '077 245 8810',
  clinic: 'MediLink Riverside · Room 3',
  photo: "/adbb8484-e8fd-4923-94f1-b7d441f4f2c3.jpg",
  languages: ['English', 'Sinhala'],
  qualifications: ['MBBS (Colombo)', 'MD in Cardiology (PGIM)', 'MRCP (UK)', 'Fellowship in Echocardiography, Royal Brompton Hospital'],
  bio: 'Consultant cardiologist focused on preventive heart care, hypertension and heart-failure management. Runs MediLink’s same-day echo clinic.',
  fees: { inPerson: '$180', online: '$140' },
  prefs: { newBooking: true, cancellations: true, dailySummary: true, sms: false }
};
import type { AppNotification, Conversation, PatientAppointment, SupportRequest } from '../types/medilink';

export const demoPatientAppointments: PatientAppointment[] = [
{
  id: 'APT-24120',
  doctorId: 'd1',
  doctor: 'Dr. Amelia Hart',
  specialty: 'Cardiology',
  service: 'Echocardiogram',
  branchId: 'riverside',
  branch: 'MediLink Riverside',
  date: '2026-11-11',
  time: '10:30',
  status: 'confirmed',
  consultType: 'in-person',
  reason: 'Follow-up visit',
  notes: 'Review of ECG from 9 Nov. Mild shortness of breath when climbing stairs.',
  fee: '$120',
  bookedAt: '9 Nov 2026, 09:05',
  confirmedAt: '9 Nov 2026, 09:20'
},
{
  id: 'APT-24133',
  doctorId: 'd3',
  doctor: 'Dr. Sofia Alvarez',
  specialty: 'Dermatology',
  service: 'Skin screening',
  branchId: 'riverside',
  branch: 'MediLink Riverside',
  date: '2026-11-19',
  time: '15:00',
  status: 'pending',
  consultType: 'in-person',
  reason: 'Routine check-up',
  fee: '$120',
  bookedAt: '8 Nov 2026, 18:42'
},
{
  id: 'APT-24141',
  doctorId: 'd2',
  doctor: 'Dr. Rahul Menon',
  specialty: 'General Practice',
  service: 'General consultation',
  branchId: 'northgate',
  branch: 'MediLink Northgate',
  date: '2026-11-24',
  time: '09:00',
  status: 'confirmed',
  consultType: 'online',
  reason: 'Test results review',
  fee: '$50',
  bookedAt: '6 Nov 2026, 11:10',
  confirmedAt: '6 Nov 2026, 11:10'
},
{
  id: 'APT-24081',
  doctorId: 'd1',
  doctor: 'Dr. Amelia Hart',
  specialty: 'Cardiology',
  service: 'Cardiac check-up',
  branchId: 'riverside',
  branch: 'MediLink Riverside',
  date: '2026-11-09',
  time: '08:30',
  status: 'completed',
  consultType: 'in-person',
  reason: 'New symptoms',
  notes: 'Occasional palpitations in the evening.',
  fee: '$120',
  bookedAt: '2 Nov 2026, 14:12',
  confirmedAt: '2 Nov 2026, 14:30',
  completedAt: '9 Nov 2026, 09:02',
  consultation: {
    summary: 'Blood pressure 138/86. Resting ECG shows normal sinus rhythm with occasional ectopic beats, which are usually harmless. An echocardiogram has been booked to rule out structural causes.',
    advice: ['Limit coffee to one cup a day and avoid energy drinks.', 'Walk 30 minutes, five days a week.', 'Record your blood pressure each morning for two weeks and bring the log.'],
    prescriptions: [{ name: 'Bisoprolol 2.5 mg', dosage: 'One tablet each morning', duration: '30 days' }],
    followUp: 'Echocardiogram on Wed 11 Nov, then review in 4 weeks.'
  }
},
{
  id: 'APT-23964',
  doctorId: 'd2',
  doctor: 'Dr. Rahul Menon',
  specialty: 'General Practice',
  service: 'Blood test panel',
  branchId: 'northgate',
  branch: 'MediLink Northgate',
  date: '2026-10-20',
  time: '08:15',
  status: 'completed',
  consultType: 'in-person',
  reason: 'Routine check-up',
  fee: '$45',
  bookedAt: '15 Oct 2026, 10:02',
  confirmedAt: '15 Oct 2026, 10:15',
  completedAt: '20 Oct 2026, 08:40',
  consultation: {
    summary: 'Full blood count and thyroid function normal. LDL cholesterol slightly raised at 3.6 mmol/L.',
    advice: ['Reduce fried food and full-fat dairy.', 'Repeat lipid panel in 3 months.'],
    prescriptions: [],
    followUp: 'Repeat lipid panel in January 2027.'
  }
},
{
  id: 'APT-23871',
  doctorId: 'd2',
  doctor: 'Dr. Rahul Menon',
  specialty: 'General Practice',
  service: 'General consultation',
  branchId: 'northgate',
  branch: 'MediLink Northgate',
  date: '2026-10-02',
  time: '11:00',
  status: 'noShow',
  consultType: 'in-person',
  reason: 'New symptoms',
  fee: '$65',
  bookedAt: '30 Sep 2026, 16:20',
  confirmedAt: '30 Sep 2026, 16:35'
},
{
  id: 'APT-23790',
  doctorId: 'd5',
  doctor: 'Dr. Grace Okafor',
  specialty: 'Orthopedics',
  service: 'Physiotherapy session',
  branchId: 'northgate',
  branch: 'MediLink Northgate',
  date: '2026-09-21',
  time: '17:00',
  status: 'cancelled',
  consultType: 'in-person',
  reason: 'Follow-up visit',
  fee: '$110',
  bookedAt: '14 Sep 2026, 12:00',
  confirmedAt: '14 Sep 2026, 12:20',
  cancelledAt: '19 Sep 2026, 08:15',
  cancelReason: 'Schedule conflict'
}];


export const demoPatientNotifications: AppNotification[] = [
{ id: 'pn1', kind: 'reminder', title: 'Appointment in 2 days', body: 'Echocardiogram with Dr. Amelia Hart, Wed 11 Nov at 10:30.', time: '10 min ago', unread: true, today: true, link: '/app/appointments/APT-24120' },
{ id: 'pn2', kind: 'result', title: 'Visit summary available', body: 'Dr. Hart added notes and a prescription from this morning’s check-up.', time: '35 min ago', unread: true, today: true, link: '/app/appointments/APT-24081' },
{ id: 'pn3', kind: 'booking', title: 'Booking received', body: 'Skin screening on Thu 19 Nov is awaiting clinic confirmation.', time: 'Yesterday', unread: false, link: '/app/appointments/APT-24133' },
{ id: 'pn4', kind: 'booking', title: 'Online consultation confirmed', body: 'Dr. Rahul Menon, Tue 24 Nov at 09:00. The video link arrives 15 minutes before.', time: '6 Nov', unread: false, link: '/app/appointments/APT-24141' },
{ id: 'pn5', kind: 'result', title: 'Lab results ready', body: 'Your blood test panel from 20 Oct is available.', time: '21 Oct', unread: false, link: '/app/appointments/APT-23964' },
{ id: 'pn6', kind: 'cancellation', title: 'Physiotherapy cancelled', body: 'Your 21 Sep session was cancelled. No fee was charged.', time: '19 Sep', unread: false, link: '/app/appointments/APT-23790' }];


export const demoSupportRequests: SupportRequest[] = [
{ ref: 'SR-10520', type: 'Feedback', clinic: 'MediLink Riverside', subject: 'Quick and friendly check-in', message: 'Reception had me seen within 5 minutes.', date: '2026-11-08', status: 'Open', rating: 5 },
{ ref: 'SR-10511', type: 'Inquiry', clinic: 'MediLink Northgate', subject: 'Paying for online consultations', message: 'Can I pay for the online visit with my insurance card?', date: '2026-11-07', status: 'In progress' },
{ ref: 'SR-10482', type: 'Appointment request', clinic: 'MediLink Riverside', subject: 'Earlier slot with Dr. Hart', message: 'Is there anything available this week?', date: '2026-11-05', status: 'Resolved', appointmentId: 'APT-24120' },
{ ref: 'SR-10377', type: 'Complaint', clinic: 'MediLink Northgate', subject: 'Long wait for blood draw', message: 'Waited 50 minutes past my slot.', date: '2026-10-20', status: 'Closed', appointmentId: 'APT-23964' }];


export const demoConversations: Conversation[] = [
{
  id: 'c1',
  title: 'Riverside reception',
  subtitle: 'MediLink Riverside · Front desk',
  initials: 'RR',
  unread: 1,
  messages: [
  { id: 'm1', from: 'patient', author: 'You', text: 'Hi, do I need to fast before the echocardiogram on Wednesday?', day: 'Today', time: '08:52' },
  { id: 'm2', from: 'staff', author: 'Nethmi · Reception', text: 'Good morning Hannah! No fasting needed. Please wear a two-piece outfit and arrive 10 minutes early.', day: 'Today', time: '09:04' },
  { id: 'm3', from: 'staff', author: 'Nethmi · Reception', text: 'Bring your blood pressure log if you’ve started one.', day: 'Today', time: '09:05' }]

},
{
  id: 'c2',
  title: 'Dr. Hart’s care team',
  subtitle: 'Cardiology · Riverside',
  initials: 'AH',
  unread: 0,
  messages: [
  { id: 'm4', from: 'staff', author: 'Nurse Kamala', text: 'Your prescription for Bisoprolol has been sent to the Riverside pharmacy.', day: 'Today', time: '09:15' },
  { id: 'm5', from: 'patient', author: 'You', text: 'Thank you, I’ll pick it up after work.', day: 'Today', time: '09:18' }]

},
{
  id: 'c3',
  title: 'Billing & insurance',
  subtitle: 'All branches',
  initials: 'BI',
  unread: 0,
  messages: [
  { id: 'm6', from: 'patient', author: 'You', text: 'Can I claim the online consultation on my insurance?', day: 'Sat 7 Nov', time: '17:30' },
  { id: 'm7', from: 'staff', author: 'Ravi · Billing', text: 'Yes. We’ll email an itemised receipt after the call that you can submit to your insurer.', day: 'Sat 7 Nov', time: '18:02' }]

}];


export const visitReasons = [
{ value: 'New symptoms', label: 'New symptoms' },
{ value: 'Follow-up visit', label: 'Follow-up visit' },
{ value: 'Routine check-up', label: 'Routine check-up' },
{ value: 'Test results review', label: 'Test results review' },
{ value: 'Prescription renewal', label: 'Prescription renewal' },
{ value: 'Other', label: 'Other' }];


export const cancelReasons = [
{ value: 'Schedule conflict', label: 'Schedule conflict' },
{ value: 'Feeling better', label: 'Feeling better' },
{ value: 'Booked with another doctor', label: 'Booked with another doctor' },
{ value: 'Cost', label: 'Cost' },
{ value: 'Travel or transport issue', label: 'Travel or transport issue' },
{ value: 'Other', label: 'Other' }];


export const languageOptions = [
{ value: 'English', label: 'English' },
{ value: 'Sinhala', label: 'Sinhala' },
{ value: 'Tamil', label: 'Tamil' }];


export const supportTypeOptions = [
{ value: 'Inquiry', label: 'Inquiry', description: 'A question about services, fees or opening hours' },
{ value: 'Complaint', label: 'Complaint', description: 'Something went wrong during a visit' },
{ value: 'Feedback', label: 'Feedback', description: 'Tell us how we did' },
{ value: 'Appointment request', label: 'Appointment request', description: 'Ask reception to find or change a slot' }];


export const CANCELLATION_POLICY = 'Free cancellation or rescheduling up to 24 hours before your visit. Later changes or missed visits may incur a $10 fee.';
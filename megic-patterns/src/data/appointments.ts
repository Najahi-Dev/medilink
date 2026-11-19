import type { Appointment } from '../types/medilink';

export const appointments: Appointment[] = [
{ id: 'APT-24081', patient: 'Hannah Lim', patientId: 'P-10342', doctor: 'Dr. Amelia Hart', specialty: 'Cardiology', service: 'Cardiac check-up', branch: 'Riverside', date: 'Mon, 9 Nov 2026', time: '08:30', status: 'completed' },
{ id: 'APT-24082', patient: 'Oliver Grant', patientId: 'P-10211', doctor: 'Dr. Amelia Hart', specialty: 'Cardiology', service: 'ECG & consultation', branch: 'Riverside', date: 'Mon, 9 Nov 2026', time: '09:15', status: 'confirmed' },
{ id: 'APT-24083', patient: 'Aisha Rahman', patientId: 'P-10498', doctor: 'Dr. Rahul Menon', specialty: 'General Practice', service: 'General consultation', branch: 'Northgate', date: 'Mon, 9 Nov 2026', time: '09:30', status: 'confirmed' },
{ id: 'APT-24084', patient: 'Lucas Moreau', patientId: 'P-10077', doctor: 'Dr. Amelia Hart', specialty: 'Cardiology', service: 'Follow-up consultation', branch: 'Riverside', date: 'Mon, 9 Nov 2026', time: '10:00', status: 'pending' },
{ id: 'APT-24085', patient: 'Mei Tanaka', patientId: 'P-10533', doctor: 'Dr. Kenji Watanabe', specialty: 'Pediatrics', service: 'Child wellness visit', branch: 'Harbour Point', date: 'Mon, 9 Nov 2026', time: '10:30', status: 'confirmed' },
{ id: 'APT-24086', patient: 'Samuel Osei', patientId: 'P-10189', doctor: 'Dr. Grace Okafor', specialty: 'Orthopedics', service: 'Physiotherapy session', branch: 'Northgate', date: 'Mon, 9 Nov 2026', time: '11:00', status: 'noShow' },
{ id: 'APT-24087', patient: 'Chloe Bennett', patientId: 'P-10612', doctor: 'Dr. Sofia Alvarez', specialty: 'Dermatology', service: 'Skin screening', branch: 'Riverside', date: 'Mon, 9 Nov 2026', time: '11:30', status: 'cancelled' },
{ id: 'APT-24088', patient: 'Arjun Patel', patientId: 'P-10254', doctor: 'Dr. Amelia Hart', specialty: 'Cardiology', service: 'Cardiac check-up', branch: 'Riverside', date: 'Mon, 9 Nov 2026', time: '13:30', status: 'confirmed' },
{ id: 'APT-24089', patient: 'Emily Novak', patientId: 'P-10390', doctor: 'Dr. Rahul Menon', specialty: 'General Practice', service: 'Blood test panel', branch: 'Northgate', date: 'Tue, 10 Nov 2026', time: '08:45', status: 'pending' },
{ id: 'APT-24090', patient: 'Daniel Kim', patientId: 'P-10701', doctor: 'Dr. Sofia Alvarez', specialty: 'Dermatology', service: 'Acne treatment review', branch: 'Riverside', date: 'Tue, 10 Nov 2026', time: '14:00', status: 'confirmed' },
{ id: 'APT-24091', patient: 'Fatima Zahra', patientId: 'P-10155', doctor: 'Dr. Kenji Watanabe', specialty: 'Pediatrics', service: 'Vaccination', branch: 'Harbour Point', date: 'Tue, 10 Nov 2026', time: '15:30', status: 'pending' },
{ id: 'APT-24092', patient: 'George Whitfield', patientId: 'P-10044', doctor: 'Dr. Grace Okafor', specialty: 'Orthopedics', service: 'Knee assessment', branch: 'Northgate', date: 'Wed, 11 Nov 2026', time: '09:00', status: 'confirmed' },
{ id: 'APT-24093', patient: 'Isabella Rossi', patientId: 'P-10587', doctor: 'Dr. Amelia Hart', specialty: 'Cardiology', service: 'Echocardiogram', branch: 'Riverside', date: 'Wed, 11 Nov 2026', time: '10:30', status: 'pending' },
{ id: 'APT-24094', patient: 'Noah Fischer', patientId: 'P-10320', doctor: 'Dr. Rahul Menon', specialty: 'General Practice', service: 'General consultation', branch: 'Northgate', date: 'Fri, 6 Nov 2026', time: '16:00', status: 'completed' }];


export const patientAppointments: Appointment[] = [
{ id: 'APT-24120', patient: 'Hannah Lim', patientId: 'P-10342', doctor: 'Dr. Amelia Hart', specialty: 'Cardiology', service: 'Echocardiogram', branch: 'Riverside', date: 'Wed, 11 Nov 2026', time: '10:30', status: 'confirmed' },
{ id: 'APT-24133', patient: 'Hannah Lim', patientId: 'P-10342', doctor: 'Dr. Sofia Alvarez', specialty: 'Dermatology', service: 'Skin screening', branch: 'Riverside', date: 'Thu, 19 Nov 2026', time: '15:00', status: 'pending' },
{ id: 'APT-24081', patient: 'Hannah Lim', patientId: 'P-10342', doctor: 'Dr. Amelia Hart', specialty: 'Cardiology', service: 'Cardiac check-up', branch: 'Riverside', date: 'Mon, 9 Nov 2026', time: '08:30', status: 'completed' },
{ id: 'APT-23964', patient: 'Hannah Lim', patientId: 'P-10342', doctor: 'Dr. Rahul Menon', specialty: 'General Practice', service: 'Blood test panel', branch: 'Northgate', date: 'Tue, 20 Oct 2026', time: '08:15', status: 'completed' },
{ id: 'APT-23871', patient: 'Hannah Lim', patientId: 'P-10342', doctor: 'Dr. Rahul Menon', specialty: 'General Practice', service: 'General consultation', branch: 'Northgate', date: 'Fri, 2 Oct 2026', time: '11:00', status: 'noShow' },
{ id: 'APT-23790', patient: 'Hannah Lim', patientId: 'P-10342', doctor: 'Dr. Grace Okafor', specialty: 'Orthopedics', service: 'Physiotherapy session', branch: 'Northgate', date: 'Mon, 21 Sep 2026', time: '17:00', status: 'cancelled' }];
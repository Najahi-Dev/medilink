import type { PublicDoctor } from '../types/medilink';

export const publicDoctors: PublicDoctor[] = [
{
  id: 'd1',
  name: 'Dr. Amelia Hart',
  specialization: 'Cardiology',
  branchId: 'riverside',
  branch: 'MediLink Riverside',
  photo: "/adbb8484-e8fd-4923-94f1-b7d441f4f2c3.jpg",
  experience: '14 yrs experience',
  fee: '$120',
  consultTypes: ['in-person', 'online'],
  nextSlots: [
  { date: '2026-11-09', label: 'Today', time: '15:00' },
  { date: '2026-11-10', label: 'Tue 10 Nov', time: '09:30' }]

},
{
  id: 'd2',
  name: 'Dr. Rahul Menon',
  specialization: 'General Practice',
  branchId: 'northgate',
  branch: 'MediLink Northgate',
  photo: "/b7903fd8-99aa-4bc5-822e-65fe29a327ae.jpg",
  experience: '18 yrs experience',
  fee: '$65',
  consultTypes: ['in-person', 'online'],
  nextSlots: [
  { date: '2026-11-09', label: 'Today', time: '13:30' },
  { date: '2026-11-09', label: 'Today', time: '14:30' }]

},
{
  id: 'd3',
  name: 'Dr. Sofia Alvarez',
  specialization: 'Dermatology',
  branchId: 'riverside',
  branch: 'MediLink Riverside',
  photo: "/d8ef196f-a597-471c-bdb5-11385ed48e25.jpg",
  experience: '9 yrs experience',
  fee: '$120',
  consultTypes: ['in-person'],
  nextSlots: [
  { date: '2026-11-11', label: 'Wed 11 Nov', time: '09:00' },
  { date: '2026-11-11', label: 'Wed 11 Nov', time: '11:30' }]

},
{
  id: 'd4',
  name: 'Dr. Kenji Watanabe',
  specialization: 'Pediatrics',
  branchId: 'harbour',
  branch: 'MediLink Harbour Point',
  photo: "/23026534-47f4-49c5-acf7-45da961013e2.jpg",
  experience: '22 yrs experience',
  fee: '$90',
  consultTypes: ['in-person', 'online'],
  nextSlots: [
  { date: '2026-11-09', label: 'Today', time: '16:00' },
  { date: '2026-11-10', label: 'Tue 10 Nov', time: '10:00' }]

},
{
  id: 'd5',
  name: 'Dr. Grace Okafor',
  specialization: 'Orthopedics',
  branchId: 'northgate',
  branch: 'MediLink Northgate',
  photo: "/43ae81dc-c9f1-4cc0-b244-93be3afbfb7f.jpg",
  experience: '16 yrs experience',
  fee: '$140',
  consultTypes: ['in-person'],
  nextSlots: [
  { date: '2026-11-10', label: 'Tue 10 Nov', time: '14:00' },
  { date: '2026-11-13', label: 'Fri 13 Nov', time: '09:30' }]

}];


export const heroImage = "/7654f268-92df-409e-bc52-3d9b33636a11.jpg";
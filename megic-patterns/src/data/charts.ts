import type { AppointmentStatus } from '../types/medilink';

export const chartColors = {
  primary: '#0E7285',
  secondary: '#72C2D1',
  bar: '#14879C',
  barStrong: '#0B5C6C',
  grid: '#E2E8EE',
  axis: '#5D6C7B'
};

export const weeklyAppointments = [
{ day: 'Tue 3', booked: 148, completed: 131 },
{ day: 'Wed 4', booked: 162, completed: 149 },
{ day: 'Thu 5', booked: 155, completed: 140 },
{ day: 'Fri 6', booked: 171, completed: 158 },
{ day: 'Sat 7', booked: 96, completed: 88 },
{ day: 'Sun 8', booked: 0, completed: 0 },
{ day: 'Mon 9', booked: 184, completed: 126 }];


export const specialtyVolume = [
{ specialty: 'General Practice', value: 342 },
{ specialty: 'Cardiology', value: 218 },
{ specialty: 'Pediatrics', value: 196 },
{ specialty: 'Dermatology', value: 164 },
{ specialty: 'Orthopedics', value: 141 },
{ specialty: 'Physiotherapy', value: 112 }];


export const statusBreakdown: {status: AppointmentStatus;value: number;}[] = [
{ status: 'completed', value: 612 },
{ status: 'confirmed', value: 214 },
{ status: 'pending', value: 86 },
{ status: 'cancelled', value: 48 },
{ status: 'noShow', value: 27 }];
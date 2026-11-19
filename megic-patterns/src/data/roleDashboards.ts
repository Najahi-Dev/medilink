import {
  ActivityIcon,
  Building2Icon,
  CalendarCheckIcon,
  CalendarXIcon,
  ClockIcon,
  DollarSignIcon,
  HourglassIcon,
  StethoscopeIcon,
  UserCheckIcon,
  UserXIcon,
  UsersIcon } from
'lucide-react';
import type { RoleDashboard, StaffRole } from '../types/medilink';

export const roleDashboards: Record<StaffRole, RoleDashboard> = {
  doctor: {
    greeting: 'Good morning, Dr. Hart',
    subtitle: 'Monday, 9 November · MediLink Riverside',
    cta: 'Add note',
    kpis: [
    { label: "Today's patients", value: '14', delta: 16, deltaLabel: 'vs last Monday', icon: UsersIcon },
    { label: 'Remaining today', value: '9', icon: HourglassIcon },
    { label: 'Avg. consult time', value: '18 min', delta: -6, deltaLabel: 'vs last week', icon: ClockIcon, invertTrend: true }],

    listTitle: "Today's schedule",
    doctorFilter: 'Dr. Amelia Hart'
  },
  reception: {
    greeting: 'Front desk',
    subtitle: 'Monday, 9 November · MediLink Northgate',
    cta: 'Book for patient',
    kpis: [
    { label: 'Checked in', value: '32 / 47', delta: 8, deltaLabel: 'vs last Monday', icon: UserCheckIcon },
    { label: 'Waiting now', value: '4', icon: HourglassIcon },
    { label: 'No-shows', value: '2', delta: -33, deltaLabel: 'vs last Monday', icon: UserXIcon, invertTrend: true }],

    listTitle: 'Upcoming arrivals'
  },
  clinicAdmin: {
    greeting: 'Riverside overview',
    subtitle: 'Week of 9 November · 12 doctors on roster',
    cta: 'Add doctor',
    kpis: [
    { label: 'Appointments this week', value: '412', delta: 8.4, deltaLabel: 'vs last week', icon: CalendarCheckIcon },
    { label: 'Doctor utilisation', value: '86%', delta: 3, deltaLabel: 'vs last week', icon: StethoscopeIcon },
    { label: 'Cancellation rate', value: '4.1%', delta: -1.2, deltaLabel: 'vs last week', icon: CalendarXIcon, invertTrend: true }],

    listTitle: 'Latest appointments'
  },
  superAdmin: {
    greeting: 'Network overview',
    subtitle: 'All 3 branches · November 2026',
    cta: 'Add branch',
    kpis: [
    { label: 'Revenue this month', value: '$115,250', delta: 6.2, deltaLabel: 'vs October', icon: DollarSignIcon },
    { label: 'Total appointments', value: '1,284', delta: 4.8, deltaLabel: 'vs October', icon: ActivityIcon },
    { label: 'Active branches', value: '3', icon: Building2Icon }],

    listTitle: 'Latest across branches'
  }
};
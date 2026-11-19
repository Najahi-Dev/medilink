import {
  BellIcon,
  Building2Icon,
  CalendarClockIcon,
  CalendarDaysIcon,
  CalendarPlusIcon,
  ChartColumnIcon,
  ClipboardListIcon,
  CreditCardIcon,
  FileTextIcon,
  HeartPulseIcon,
  HomeIcon,
  LayoutDashboardIcon,
  MessageCircleIcon,
  ScrollTextIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
  UserCheckIcon,
  UserCogIcon,
  UserIcon,
  UsersIcon } from
'lucide-react';
import type { NavItem, Role, RoleProfile } from '../types/medilink';

export const roleOrder: Role[] = ['patient', 'doctor', 'reception', 'clinicAdmin', 'superAdmin'];

export const roleProfiles: Record<Role, RoleProfile> = {
  patient: {
    label: 'Patient',
    name: 'Hannah Lim',
    email: 'hannah.lim@gmail.com',
    initials: 'HL',
    workspace: 'Personal account',
    description: 'Mobile-first. Five destinations in a bottom tab bar on phones; they move into the top navbar from 768px up.'
  },
  doctor: {
    label: 'Doctor',
    name: 'Dr. Amelia Hart',
    email: 'a.hart@medilink.health',
    initials: 'AH',
    workspace: 'MediLink Riverside',
    description: 'Their own schedule, patients and clinical notes. No billing or branch settings.'
  },
  reception: {
    label: 'Reception Staff',
    name: 'Marcus Bell',
    email: 'm.bell@medilink.health',
    initials: 'MB',
    workspace: 'MediLink Northgate',
    description: 'Front-desk tools: check-in queue, booking on behalf of patients and payments, limited to one branch.'
  },
  clinicAdmin: {
    label: 'Clinic Admin',
    name: 'Priya Nair',
    email: 'p.nair@medilink.health',
    initials: 'PN',
    workspace: 'MediLink Riverside',
    description: 'Runs a single branch: doctors, staff, services, schedules and branch-level reports.'
  },
  superAdmin: {
    label: 'Super Admin',
    name: 'Daniel Ortiz',
    email: 'd.ortiz@medilink.health',
    initials: 'DO',
    workspace: 'All branches (3)',
    description: 'Network-wide control: branches, clinic admins, roles, the shared service catalog and audit log.'
  }
};

export const roleMenus: Record<Role, NavItem[]> = {
  patient: [
  { label: 'Home', icon: HomeIcon },
  { label: 'Search', icon: SearchIcon },
  { label: 'Appointments', icon: CalendarDaysIcon },
  { label: 'Chat', icon: MessageCircleIcon, badge: 1 },
  { label: 'Profile', icon: UserIcon }],

  doctor: [
  { label: 'Dashboard', icon: LayoutDashboardIcon },
  { label: 'Appointments', icon: CalendarDaysIcon, badge: 6 },
  { label: 'Availability', icon: CalendarClockIcon },
  { label: 'Notifications', icon: BellIcon, badge: 3 },
  { label: 'Profile', icon: UserIcon }],

  reception: [
  { label: 'Dashboard', icon: LayoutDashboardIcon },
  { label: 'Check-in queue', icon: UserCheckIcon, badge: 4 },
  { label: 'Appointments', icon: CalendarDaysIcon },
  { label: 'Book for patient', icon: CalendarPlusIcon },
  { label: 'Patients', icon: UsersIcon },
  { label: 'Payments', icon: CreditCardIcon }],

  clinicAdmin: [
  { label: 'Dashboard', icon: LayoutDashboardIcon },
  { label: 'Appointments', icon: CalendarDaysIcon },
  { label: 'Doctors', icon: StethoscopeIcon },
  { label: 'Staff', icon: UsersIcon },
  { label: 'Services', icon: HeartPulseIcon },
  { label: 'Schedules', icon: CalendarClockIcon },
  { label: 'Reports', icon: ChartColumnIcon },
  { label: 'Branch settings', icon: SettingsIcon }],

  superAdmin: [
  { label: 'Overview', icon: LayoutDashboardIcon },
  { label: 'Branches', icon: Building2Icon },
  { label: 'Clinic admins', icon: UserCogIcon },
  { label: 'Users & roles', icon: ShieldCheckIcon },
  { label: 'Services catalog', icon: HeartPulseIcon },
  { label: 'Reports', icon: ChartColumnIcon },
  { label: 'Audit log', icon: ScrollTextIcon },
  { label: 'System settings', icon: SettingsIcon }]

};
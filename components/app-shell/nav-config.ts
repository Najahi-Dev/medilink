import {
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  FileClock,
  HeartPulse,
  House,
  LayoutDashboard,
  LifeBuoy,
  MessagesSquare,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserCog,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/types";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Build phase from docs/system-workflow.md; shown on placeholder screens. */
  phase: number | string;
};

export const NAV: Record<Role, NavItem[]> = {
  patient: [
    { href: "/patient", label: "Home", icon: House, phase: 2 },
    { href: "/patient/doctors", label: "Find a doctor", icon: Search, phase: 2 },
    { href: "/patient/appointments", label: "My appointments", icon: CalendarDays, phase: 2 },
    { href: "/patient/support", label: "Support", icon: LifeBuoy, phase: 5 },
    { href: "/patient/chat", label: "Chat", icon: MessagesSquare, phase: 5 },
    { href: "/patient/notifications", label: "Notifications", icon: Bell, phase: 2 },
    { href: "/patient/profile", label: "Profile", icon: UserRound, phase: 2 },
  ],
  doctor: [
    { href: "/doctor", label: "Today", icon: LayoutDashboard, phase: 3 },
    { href: "/doctor/appointments", label: "Appointments", icon: CalendarDays, phase: 3 },
    { href: "/doctor/availability", label: "Availability", icon: CalendarClock, phase: 3 },
    { href: "/doctor/notifications", label: "Notifications", icon: Bell, phase: 3 },
    { href: "/doctor/profile", label: "Profile", icon: UserRound, phase: 3 },
  ],
  reception: [
    { href: "/reception", label: "Clinic schedule", icon: CalendarDays, phase: "RC-1" },
    { href: "/reception/patients", label: "Patients", icon: Users, phase: "RC-2" },
    { href: "/reception/book", label: "Book appointment", icon: CalendarPlus, phase: "RC-4" },
    { href: "/reception/chat", label: "Chat & requests", icon: MessagesSquare, phase: "RC-6" },
    { href: "/reception/reports", label: "Reports", icon: BarChart3, phase: "RC-7" },
    { href: "/reception/profile", label: "Profile", icon: UserRound, phase: "RC-0" },
  ],
  clinic_admin: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, phase: "CA-0" },
    { href: "/admin/doctors", label: "Doctors", icon: Stethoscope, phase: "CA-3" },
    { href: "/admin/staff", label: "Reception staff", icon: UserCog, phase: "CA-4" },
    { href: "/admin/patients", label: "Patients", icon: Users, phase: "CA-7" },
    { href: "/admin/clinic", label: "Clinic details", icon: Building2, phase: "CA-1" },
    { href: "/admin/services", label: "Services", icon: HeartPulse, phase: "CA-2" },
    { href: "/admin/schedules", label: "Schedules", icon: CalendarClock, phase: "CA-5" },
    { href: "/admin/appointments", label: "Appointments", icon: CalendarDays, phase: "CA-6" },
    { href: "/admin/tickets", label: "Complaints & inquiries", icon: ClipboardList, phase: "CA-10" },
    { href: "/admin/chat", label: "Chat", icon: MessagesSquare, phase: "CA-10" },
    { href: "/admin/reports", label: "Reports", icon: BarChart3, phase: "CA-9" },
    { href: "/admin/settings", label: "Clinic settings", icon: Settings, phase: "CA-8" },
    { href: "/admin/notifications", label: "Notifications", icon: Bell, phase: "CA-0" },
    { href: "/admin/profile", label: "Profile", icon: UserRound, phase: "CA-0" },
  ],
  super_admin: [
    { href: "/super-admin", label: "Overview", icon: LayoutDashboard, phase: "SA-6" },
    { href: "/super-admin/clinics", label: "Clinics", icon: Building2, phase: "SA-2" },
    { href: "/super-admin/clinic-admins", label: "Clinic admins", icon: UserCog, phase: "SA-3" },
    { href: "/super-admin/users", label: "Users & roles", icon: Users, phase: "SA-4" },
    { href: "/super-admin/reports", label: "Reports", icon: BarChart3, phase: "SA-7" },
    { href: "/super-admin/audit-logs", label: "Audit logs", icon: FileClock, phase: "SA-5" },
    { href: "/super-admin/settings", label: "System settings", icon: Settings, phase: "SA-8" },
    { href: "/super-admin/profile", label: "Profile & security", icon: ShieldCheck, phase: "SA-1" },
  ],
};

/** The nav item for a path: exact match, else the longest prefix (so /x/y highlights /x/y, not /x). */
export function activeItem(role: Role, pathname: string) {
  const items = NAV[role];
  return (
    items.find((i) => i.href === pathname) ??
    items
      .filter((i) => i.href !== items[0].href && pathname.startsWith(`${i.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]
  );
}

import {
  BarChart3,
  Bell,
  BellRing,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  FileClock,
  FileText,
  HeartPulse,
  House,
  LayoutDashboard,
  LifeBuoy,
  MessagesSquare,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  Trash2,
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
  /** Menu section heading. Items without one sit at the top, ungrouped. */
  group?: string;
  /** Build phase from docs/system-workflow.md; shown on placeholder screens. */
  phase: number | string;
};

// Each role's menu, in sections that follow how that person works. Order matters: items render
// in this order and a new heading appears when the group changes.
export const NAV: Record<Role, NavItem[]> = {
  patient: [
    { href: "/patient", label: "Home", icon: House, phase: "PT-1" },
    { href: "/patient/doctors", label: "Find a doctor", icon: Search, group: "Care", phase: "PT-2" },
    { href: "/patient/appointments", label: "My appointments", icon: CalendarDays, group: "Care", phase: "PT-5" },
    { href: "/patient/records", label: "Visit records", icon: FileText, group: "Care", phase: "PT-6" },
    { href: "/patient/messages", label: "Messages", icon: MessagesSquare, group: "Help", phase: "PT-7" },
    { href: "/patient/support", label: "Support", icon: LifeBuoy, group: "Help", phase: "PT-8" },
    { href: "/patient/notifications", label: "Notifications", icon: Bell, group: "Account", phase: "PT-0" },
    { href: "/patient/profile", label: "Profile", icon: UserRound, group: "Account", phase: "PT-0" },
  ],
  doctor: [
    { href: "/doctor", label: "Today", icon: LayoutDashboard, phase: 3 },
    { href: "/doctor/appointments", label: "Appointments", icon: CalendarDays, group: "Patients", phase: 3 },
    { href: "/doctor/scan", label: "Scan a patient", icon: QrCode, group: "Patients", phase: "QR" },
    { href: "/doctor/availability", label: "Availability", icon: CalendarClock, group: "Schedule", phase: 3 },
    { href: "/doctor/notifications", label: "Notifications", icon: Bell, group: "Account", phase: 3 },
    { href: "/doctor/profile", label: "Profile", icon: UserRound, group: "Account", phase: 3 },
  ],
  reception: [
    { href: "/reception", label: "Today", icon: LayoutDashboard, phase: "RC-1" },
    { href: "/reception/scan", label: "Scan a booking", icon: QrCode, group: "Front desk", phase: "QR" },
    { href: "/reception/book", label: "Book appointment", icon: CalendarPlus, group: "Front desk", phase: "RC-4" },
    { href: "/reception/appointments", label: "Appointments", icon: CalendarDays, group: "Front desk", phase: "RC-5" },
    { href: "/reception/patients", label: "Patients", icon: Users, group: "Front desk", phase: "RC-2" },
    { href: "/reception/chat", label: "Chat", icon: MessagesSquare, group: "Communication", phase: "RC-6" },
    { href: "/reception/requests", label: "Complaints & inquiries", icon: ClipboardList, group: "Communication", phase: "RC-6" },
    { href: "/reception/reports", label: "Daily report", icon: BarChart3, group: "Insights", phase: "RC-7" },
    { href: "/reception/notifications", label: "Notifications", icon: Bell, group: "Account", phase: "RC-0" },
    { href: "/reception/profile", label: "Profile", icon: UserRound, group: "Account", phase: "RC-0" },
  ],
  clinic_admin: [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, phase: "CA-0" },
    { href: "/admin/appointments", label: "Appointments", icon: CalendarDays, group: "Front desk", phase: "CA-6" },
    { href: "/admin/scan", label: "Scan a booking", icon: QrCode, group: "Front desk", phase: "QR" },
    { href: "/admin/patients", label: "Patients", icon: Users, group: "Front desk", phase: "CA-7" },
    { href: "/admin/doctors", label: "Doctors", icon: Stethoscope, group: "Team", phase: "CA-3" },
    { href: "/admin/staff", label: "Reception staff", icon: UserCog, group: "Team", phase: "CA-4" },
    { href: "/admin/schedules", label: "Schedules", icon: CalendarClock, group: "Team", phase: "CA-5" },
    { href: "/admin/clinic", label: "Clinic details", icon: Building2, group: "Clinic", phase: "CA-1" },
    { href: "/admin/services", label: "Services", icon: HeartPulse, group: "Clinic", phase: "CA-2" },
    { href: "/admin/settings", label: "Clinic settings", icon: Settings, group: "Clinic", phase: "CA-8" },
    { href: "/admin/push", label: "Push notifications", icon: BellRing, group: "Clinic", phase: "PUSH" },
    { href: "/admin/tickets", label: "Complaints & inquiries", icon: ClipboardList, group: "Communication", phase: "CA-10" },
    { href: "/admin/chat", label: "Chat", icon: MessagesSquare, group: "Communication", phase: "CA-10" },
    { href: "/admin/reports", label: "Reports", icon: BarChart3, group: "Insights", phase: "CA-9" },
    { href: "/admin/notifications", label: "Notifications", icon: Bell, group: "Account", phase: "CA-0" },
    { href: "/admin/profile", label: "Profile", icon: UserRound, group: "Account", phase: "CA-0" },
  ],
  super_admin: [
    { href: "/super-admin", label: "Overview", icon: LayoutDashboard, phase: "SA-6" },
    { href: "/super-admin/clinics", label: "Clinics", icon: Building2, group: "Network", phase: "SA-2" },
    { href: "/super-admin/clinic-admins", label: "Clinic admins", icon: UserCog, group: "Network", phase: "SA-3" },
    { href: "/super-admin/users", label: "Users & roles", icon: Users, group: "Network", phase: "SA-4" },
    { href: "/super-admin/reports", label: "Reports", icon: BarChart3, group: "Insights", phase: "SA-7" },
    { href: "/super-admin/audit-logs", label: "Audit logs", icon: FileClock, group: "Insights", phase: "SA-5" },
    { href: "/super-admin/settings", label: "System settings", icon: Settings, group: "System", phase: "SA-8" },
    { href: "/super-admin/push", label: "Push notifications", icon: BellRing, group: "System", phase: "PUSH" },
    { href: "/super-admin/delete-records", label: "Delete records", icon: Trash2, group: "System", phase: "SA-9" },
    { href: "/super-admin/profile", label: "Profile & security", icon: ShieldCheck, group: "Account", phase: "SA-1" },
  ],
};

/** One bottom tab (phones). `also` lists other paths that light this tab up. */
export type BottomTab = { href: string; label: string; icon: LucideIcon; also?: string[] };

/**
 * Bottom tab bar below lg (components/app-shell/bottom-tabs.tsx): each role's most used places,
 * labels short enough for five tabs on a 320 px phone. `more` adds a "More" tab that opens the
 * full menu drawer.
 */
export const BOTTOM_TABS: Record<Role, { tabs: BottomTab[]; more: boolean }> = {
  patient: {
    more: false,
    tabs: [
      { href: "/patient", label: "Home", icon: House },
      { href: "/patient/doctors", label: "Doctors", icon: Search, also: ["/patient/book"] },
      { href: "/patient/appointments", label: "Visits", icon: CalendarDays },
      { href: "/patient/messages", label: "Messages", icon: MessagesSquare },
      { href: "/patient/profile", label: "Profile", icon: UserRound },
    ],
  },
  doctor: {
    more: true,
    tabs: [
      { href: "/doctor", label: "Today", icon: LayoutDashboard },
      { href: "/doctor/appointments", label: "Bookings", icon: CalendarDays },
      { href: "/doctor/scan", label: "Scan", icon: QrCode },
      { href: "/doctor/availability", label: "Hours", icon: CalendarClock },
    ],
  },
  reception: {
    more: true,
    tabs: [
      { href: "/reception", label: "Today", icon: LayoutDashboard },
      { href: "/reception/book", label: "Book", icon: CalendarPlus },
      { href: "/reception/scan", label: "Scan", icon: QrCode },
      { href: "/reception/patients", label: "Patients", icon: Users },
    ],
  },
  clinic_admin: {
    more: true,
    tabs: [
      { href: "/admin", label: "Home", icon: LayoutDashboard },
      { href: "/admin/appointments", label: "Bookings", icon: CalendarDays },
      { href: "/admin/patients", label: "Patients", icon: Users },
      { href: "/admin/chat", label: "Chat", icon: MessagesSquare },
    ],
  },
  super_admin: {
    more: true,
    tabs: [
      { href: "/super-admin", label: "Overview", icon: LayoutDashboard },
      { href: "/super-admin/clinics", label: "Clinics", icon: Building2 },
      { href: "/super-admin/users", label: "Users", icon: Users },
      { href: "/super-admin/reports", label: "Reports", icon: BarChart3 },
    ],
  },
};

/** Screens with their own fixed bottom action bar: the tabs step aside there. */
export const TABS_HIDDEN_ON = ["/patient/book", "/reception/book", "/super-admin/users/roles", "/super-admin/push", "/admin/push"];

/** Window event the "More" tab sends to open the menu drawer (MobileNav listens). */
export const OPEN_MENU_EVENT = "medilink:open-menu";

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

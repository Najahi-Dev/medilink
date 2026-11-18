// Clinic week schedule (CA-5, screen C9), as GET /clinic/schedules returns it.

export type Session = { startTime: string; endTime: string; outsideClinicHours: boolean };
export type TimeOff = { id: string; type: "leave" | "block"; startAt: string; endAt: string; reason: string | null; allDay: boolean };
export type Conflict = { type: "outside_hours" | "time_off" | "clinic_closed"; appointmentId: string; startsAt: string; patient: string };

export type ScheduleDay = { date: string; dayOfWeek: number; clinicHours: { open: string; close: string } | null; closure: { reason: string | null } | null; isPast: boolean };

export type DoctorWeek = {
  id: string;
  name: string;
  slotMinutes: number;
  recurring: { dayOfWeek: number; startTime: string; endTime: string }[];
  days: { date: string; sessions: Session[]; timeOff: TimeOff[]; booked: number; conflicts: Conflict[] }[];
  conflictCount: number;
};

export type WeekResponse = {
  timezone: string;
  today: string;
  week: { start: string; end: string; previous: string; next: string };
  days: ScheduleDay[];
  doctors: DoctorWeek[];
  clinicHours: { dayOfWeek: number; open: string; close: string; isClosed: boolean }[];
};

export const CONFLICT_LABEL: Record<Conflict["type"], string> = {
  outside_hours: "Booked outside their hours",
  time_off: "Booked during time off",
  clinic_closed: "Booked while the clinic is closed",
};

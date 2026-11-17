import "server-only";
import { io } from "next/cache";
import { getDb, type MockDb } from "@/lib/mock/db";
import type { Appointment, AppointmentStatus, SessionUser } from "@/lib/types";

// Appointment queries, always scoped to what the signed-in user may see.
// Today this reads the mock DB; later each function becomes a MongoDB query (or a fetch to
// the API) with the same signature, so pages don't change.

export type AppointmentView = Appointment & {
  doctorName: string;
  specialization: string;
  patientName: string;
  clinicName: string;
};

export type AppointmentRange = "today" | "upcoming" | "past" | "all";

const ACTIVE: AppointmentStatus[] = ["booked", "confirmed", "arrived"];

function visibleTo(db: MockDb, user: SessionUser): (a: Appointment) => boolean {
  switch (user.role) {
    case "patient": {
      const patient = db.patients.find((p) => p.userId === user.id);
      return (a) => a.patientId === patient?.id;
    }
    case "doctor": {
      const doctor = db.doctors.find((d) => d.userId === user.id);
      return (a) => a.doctorId === doctor?.id;
    }
    case "reception":
    case "clinic_admin":
      return (a) => a.clinicId === user.clinicId;
    case "super_admin":
      return () => true;
  }
}

function dayBounds(now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start: start.getTime(), end: end.getTime() };
}

function inRange(range: AppointmentRange, now: number) {
  const { start, end } = dayBounds(now);
  return (a: Appointment) => {
    const t = Date.parse(a.startsAt);
    switch (range) {
      case "today":
        return t >= start && t < end;
      case "upcoming":
        return t >= now && ACTIVE.includes(a.status);
      case "past":
        return t < now || !ACTIVE.includes(a.status);
      case "all":
        return true;
    }
  };
}

function toView(db: MockDb, a: Appointment): AppointmentView {
  const doctor = db.doctors.find((d) => d.id === a.doctorId);
  return {
    ...a,
    doctorName: doctor?.name ?? "Unknown doctor",
    specialization: doctor?.specialization ?? "",
    patientName: db.patients.find((p) => p.id === a.patientId)?.name ?? "Unknown patient",
    clinicName: db.clinics.find((c) => c.id === a.clinicId)?.name ?? "",
  };
}

export async function listAppointments(
  user: SessionUser,
  opts: { range?: AppointmentRange; status?: AppointmentStatus[]; clinicId?: string } = {},
): Promise<AppointmentView[]> {
  const db = await getDb();
  await io(); // "today" / "upcoming" depend on the current time: request time only, never prerender
  const now = Date.now();
  const range = opts.range ?? "all";
  const list = db.appointments
    .filter(visibleTo(db, user))
    .filter(inRange(range, now))
    .filter((a) => !opts.status || opts.status.includes(a.status))
    .filter((a) => !opts.clinicId || a.clinicId === opts.clinicId)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  if (range === "past") list.reverse();
  return list.map((a) => toView(db, a));
}

export async function countAppointments(
  user: SessionUser,
  opts: { range?: AppointmentRange; status?: AppointmentStatus[]; clinicId?: string } = {},
) {
  return (await listAppointments(user, opts)).length;
}

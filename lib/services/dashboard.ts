import "server-only";
import { getDb } from "@/lib/mock/db";
import type { Notification, SessionUser, Ticket } from "@/lib/types";
import { countAppointments } from "./appointments";

export async function listNotifications(user: SessionUser, opts: { unreadOnly?: boolean } = {}) {
  const db = await getDb();
  return db.notifications
    .filter((n) => n.userId === user.id && (!opts.unreadOnly || !n.read))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)) as Notification[];
}

export async function listOpenTickets(user: SessionUser): Promise<Ticket[]> {
  const db = await getDb();
  return db.tickets.filter(
    (t) =>
      t.status !== "closed" &&
      t.status !== "resolved" &&
      (user.role === "super_admin" || t.clinicId === user.clinicId),
  );
}

export async function getClinicName(clinicId?: string) {
  if (!clinicId) return null;
  const db = await getDb();
  return db.clinics.find((c) => c.id === clinicId)?.name ?? null;
}

/** One row per clinic for the super-admin overview. */
export async function getClinicsOverview(user: SessionUser) {
  const db = await getDb();
  return Promise.all(
    db.clinics.map(async (clinic) => ({
      clinic,
      today: await countAppointments(user, { range: "today", clinicId: clinic.id }),
      upcoming: await countAppointments(user, { range: "upcoming", clinicId: clinic.id }),
      cancellations: await countAppointments(user, { status: ["cancelled", "no_show"], clinicId: clinic.id }),
      doctors: db.doctors.filter((d) => d.clinicId === clinic.id && d.active).length,
      openTickets: db.tickets.filter((t) => t.clinicId === clinic.id && t.status !== "closed" && t.status !== "resolved").length,
    })),
  );
}

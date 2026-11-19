// CA-5 schedules and CA-6 appointments for the clinic admin, in clinic time (Asia/Colombo).
const assert = require("node:assert/strict");
const { after, before, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.APP_TIMEZONE = "Asia/Colombo";
const models = require("../models");
const auditService = require("../services/auditService");
auditService.writeAudit = async () => {};
const schedules = require("../controllers/clinicScheduleController");
const appointments = require("../controllers/clinicAppointmentsController");

let replicaSet;
const invoke = async (handler, req) => {
  let error;
  const res = {
    statusCode: undefined, body: undefined, headers: {},
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    send(body) { this.body = body; return this; },
    setHeader(k, v) { this.headers[k] = v; },
  };
  await handler({ ip: "127.0.0.1", get: () => "test", headers: {}, params: {}, query: {}, body: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
};

before(async () => {
  replicaSet = await MongoMemoryReplSet.create({ binary: { version: "8.2.6" }, replSet: { count: 1 } });
  await mongoose.connect(replicaSet.getUri(), { dbName: "medilink_clinic_schedules" });
});
beforeEach(() => mongoose.connection.dropDatabase());
after(async () => {
  await mongoose.disconnect();
  await replicaSet.stop();
});

/** Next Monday at least 2 days away, "YYYY-MM-DD". */
const nextMonday = () => {
  const d = new Date(Date.now() + 2 * 86_400_000);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const colombo = (day, hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.parse(`${day}T00:00:00Z`) + (h * 60 + m - 330) * 60_000);
};
const hours = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, open: "08:00", close: "18:00", isClosed: dayOfWeek === 0 }));

const seed = async () => {
  const clinic = await models.Clinic.create({ name: "Central", code: "CEN", timezone: "Asia/Colombo", openingHours: hours });
  const [admin, docUser, patient] = await models.User.create([
    { name: "Ada", email: "ada@example.test", role: "clinic_admin" },
    { name: "Dr Dee", email: "dee@example.test", role: "doctor" },
    { name: "Pat Perera", mobile: "+94770001234", role: "patient", patientId: "12345678" },
  ]);
  const doctor = await models.Doctor.create({ userId: docUser._id, clinicId: clinic._id, consultationDurationMinutes: 30 });
  await models.DoctorAvailability.create({ doctorId: doctor._id, clinicId: clinic._id, type: "weekly", dayOfWeek: 1, startTime: "09:00", endTime: "12:00" });
  const monday = nextMonday();
  const appointment = await models.Appointment.create({
    patientId: patient._id, doctorId: doctor._id, clinicId: clinic._id, startsAt: colombo(monday, "10:00"), endsAt: colombo(monday, "10:30"), status: "confirmed", bookingSource: "reception",
  });
  return { clinic, admin, doctor, patient, appointment, monday };
};
const as = (s, extra) => ({ user: s.admin, clinicId: s.clinic._id, ...extra });

test("week view: sessions, bookings and an appointment outside hours flagged", async () => {
  const s = await seed();
  await models.Appointment.create({ patientId: s.patient._id, doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: colombo(s.monday, "14:00"), endsAt: colombo(s.monday, "14:30"), status: "confirmed" });
  const { res, error } = await invoke(schedules.week, as(s, { query: { week: s.monday } }));
  assert.equal(error, undefined);
  const data = res.body.data;
  assert.equal(data.week.start, s.monday);
  assert.equal(data.days[6].clinicHours, null, "Sunday closed");
  const monday = data.doctors[0].days[0];
  assert.deepEqual(monday.sessions.map((x) => [x.startTime, x.endTime]), [["09:00", "12:00"]]);
  assert.equal(monday.booked, 2);
  assert.deepEqual(monday.conflicts.map((c) => c.type), ["outside_hours"]);
  assert.equal(data.doctors[0].conflictCount, 1);
});

test("replace weekly hours: invalid sessions refused, booked patients listed, then kept or cancelled", async () => {
  const s = await seed();
  const bad = await invoke(schedules.saveWeekly, as(s, { params: { doctorId: String(s.doctor._id) }, body: { rules: [{ dayOfWeek: 1, startTime: "07:00", endTime: "10:00" }, { dayOfWeek: 0, startTime: "09:00", endTime: "10:00" }] } }));
  assert.equal(bad.error.code, "SESSIONS_INVALID");
  assert.equal(bad.error.data.problems.length, 2);

  const rules = [{ dayOfWeek: 2, startTime: "09:00", endTime: "12:00" }];
  const asked = await invoke(schedules.saveWeekly, as(s, { params: { doctorId: String(s.doctor._id) }, body: { rules } }));
  assert.equal(asked.res.statusCode, 409);
  assert.equal(asked.res.body.data.affected[0].patient.name, "Pat Perera");

  const done = await invoke(schedules.saveWeekly, as(s, { params: { doctorId: String(s.doctor._id) }, body: { rules, strategy: "cancel" } }));
  assert.equal(done.res.body.data.cancelled, 1);
  assert.equal((await models.Appointment.findById(s.appointment._id)).status, "cancelled");
  const active = await models.DoctorAvailability.find({ doctorId: s.doctor._id, type: "weekly", isActive: true }).lean();
  assert.deepEqual(active.map((r) => [r.dayOfWeek, r.startTime]), [[2, "09:00"]]);
  assert.ok(done.res.body.data.newSlots > 0, "slots generated for the new hours");
});

test("doctor availability endpoints resolve the signed-in doctor and replace own weekly hours", async () => {
  const s = await seed();
  const doctorReq = {
    user: await models.User.findById(s.doctor.userId).lean(),
    clinicId: s.clinic._id,
  };

  const loaded = await invoke(appointmentApi.myWeeklyAvailability, doctorReq);
  assert.equal(loaded.error, undefined);
  assert.equal(loaded.res.body.data.slotMinutes, 30);
  assert.deepEqual(loaded.res.body.data.rules, [
    { dayOfWeek: 1, startTime: "09:00", endTime: "12:00" },
  ]);

  const saved = await invoke(appointmentApi.saveMyWeeklyAvailability, {
    ...doctorReq,
    body: { rules: [{ dayOfWeek: 2, startTime: "10:00", endTime: "14:00 }] },
  });
  assert.equal(saved.error, undefined);
  assert.equal(saved.res.statusCode, 409, "existing bookings outside the new hours require a strategy");

  const kept = await invoke(appointmentApi.saveMyWeeklyAvailability, {
    ...doctorReq,
    body: {
      rules: [{ dayOfWeek: 2, startTime: "10:00", endTime: "14:00" }],
      strategy: "keep",
    },
  });
  assert.equal(kept.error, undefined);
  assert.equal(kept.res.statusCode, 200);
  assert.equal(await models.DoctorAvailability.countDocuments({ doctorId: s.doctor._id, type: "weekly", isActive: true }), 1);
});

test("time off in clinic time: conflict first, then cancel the clash; removing it works", async () => {
  const s = await seed();
  const body = { doctorId: String(s.doctor._id), type: "leave", allDay: true, startDate: s.monday, endDate: s.monday, reason: "Conference" };
  const asked = await invoke(schedules.addTimeOff, as(s, { body }));
  assert.equal(asked.error.code, "SCHEDULE_CONFLICT");

  const done = await invoke(schedules.addTimeOff, as(s, { body: { ...body, action: "block_cancel" } }));
  assert.equal(done.res.statusCode, 201);
  assert.equal(done.res.body.data.cancelled, 1);
  assert.equal(new Date(done.res.body.data.startAt).toISOString(), colombo(s.monday, "00:00").toISOString(), "starts at clinic midnight");

  const removed = await invoke(schedules.removeTimeOff, as(s, { params: { id: String(done.res.body.data.id) } }));
  assert.equal(removed.error, undefined);
  assert.equal(await models.DoctorAvailability.countDocuments({ type: "leave", isActive: true }), 0);
});

test("appointments list, filters, detail, open slots and CSV", async () => {
  const s = await seed();
  await models.Appointment.create({ patientId: s.patient._id, doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: colombo(s.monday, "11:00"), endsAt: colombo(s.monday, "11:30"), status: "cancelled", cancellationReason: "Feeling better", cancellationRequestedBy: "patient" });
  const range = { from: s.monday, to: s.monday };
  const all = await invoke(appointments.list, as(s, { query: range }));
  assert.equal(all.res.body.data.pagination.total, 2);
  assert.equal(all.res.body.data.items[0].patient.mobile, "•••• 1234", "phone masked in the list");
  assert.deepEqual(all.res.body.data.counts, { confirmed: 1, cancelled: 1 });

  const cancelled = await invoke(appointments.list, as(s, { query: { ...range, view: "cancellations" } }));
  assert.deepEqual(cancelled.res.body.data.items.map((a) => a.cancellation.reason), ["Feeling better"]);
  const search = await invoke(appointments.list, as(s, { query: { ...range, search: "12345678" } }));
  assert.equal(search.res.body.data.pagination.total, 2);
  const none = await invoke(appointments.list, as(s, { query: { ...range, search: "nobody" } }));
  assert.equal(none.res.body.data.pagination.total, 0);

  const detail = await invoke(appointments.detail, as(s, { params: { id: String(s.appointment._id) } }));
  assert.equal(detail.res.body.data.patient.mobile, "+94770001234");
  assert.deepEqual(detail.res.body.data.payments, []);

  await models.TimeSlot.create({ doctorId: s.doctor._id, clinicId: s.clinic._id, startsAt: colombo(s.monday, "09:00"), endsAt: colombo(s.monday, "09:30") });
  const slots = await invoke(appointments.openSlots, as(s, { query: { doctorId: String(s.doctor._id), date: s.monday } }));
  assert.equal(slots.res.body.data.slots.length, 1);

  const csv = await invoke(appointments.exportCsv, as(s, { query: range }));
  const lines = csv.res.body.split("\r\n");
  assert.equal(lines.length, 3);
  assert.match(lines[1], /"Pat Perera","12345678","Dr Dee"/);
});

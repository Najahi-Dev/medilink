// Patient portal (PT-0 to PT-8): what a signed-in patient reads in the app. Every query is scoped to
// req.user (the patient) or to public, active doctors and clinics. Writes reuse the existing routes
// (book, hold, cancel, reschedule, reviews, PayHere, support tickets, messages) except starting a
// chat with a clinic, which needs no staff ids from the patient.
const mongoose = require("mongoose");
const { param, query, body } = require("express-validator");
const {
  Appointment, Clinic, ClinicStaff, ConsultationRecord, Conversation, Doctor, Message, Notification, Payment,
  Review, Service, Specialization, SupportTicket, TimeSlot, User,
} = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { notifyUser } = require("../services/notificationService");
const clinicSettings = require("../services/clinicSettingsService");
const settings = require("../services/settingsService");
const { toDateWithMinutes } = require("../utils/schedule");
const { qrFor } = require("../services/scanService");

const ACTIVE = ["pending", "confirmed", "arrived", "in_progress"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const escape = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const dayKeyIn = (date, timezone) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(date));
const addDays = (key, n) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const dayBounds = (key, timezone) => [toDateWithMinutes(new Date(`${key}T00:00:00Z`), 0, timezone), toDateWithMinutes(new Date(`${addDays(key, 1)}T00:00:00Z`), 0, timezone)];
const typesOf = (doctor) => (doctor.consultationTypes?.length ? doctor.consultationTypes : ["in_person"]);
const servicesOf = (doctor, clinicServices) => clinicServices.filter((s) => String(s.clinicId) === String(doctor.clinicId?._id ?? doctor.clinicId)
  && (!doctor.serviceIds?.length || doctor.serviceIds.some((id) => String(id) === String(s._id))));
const clinicCard = (c) => (c ? { id: c._id, name: c.name, address: c.address ?? null, city: c.city ?? null, phone: c.phone ?? null, timezone: c.timezone || "Asia/Colombo", location: c.location?.lat != null ? c.location : null } : null);

/** Average rating and count per doctor (visible reviews only). */
const ratingsFor = async (doctorIds) => {
  const rows = await Review.aggregate([
    { $match: { doctorId: { $in: doctorIds }, isVisible: true } },
    { $group: { _id: "$doctorId", average: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), { average: Math.round(r.average * 10) / 10, count: r.count }]));
};

/** First `per` open times per doctor from now until `until`. */
const nextSlotsFor = async (doctorIds, until, per = 3) => {
  const rows = await TimeSlot.aggregate([
    { $match: { doctorId: { $in: doctorIds }, status: "available", startsAt: { $gt: new Date(), $lt: until } } },
    { $sort: { startsAt: 1 } },
    { $group: { _id: "$doctorId", slots: { $push: { id: "$_id", startsAt: "$startsAt", endsAt: "$endsAt" } } } },
    { $project: { slots: { $slice: ["$slots", per] } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.slots]));
};

const appointmentRow = (a, extra = {}) => ({
  id: a._id,
  reference: a.bookingReference ? a.bookingReference.slice(0, 8).toUpperCase() : null,
  startsAt: a.startsAt,
  endsAt: a.endsAt ?? null,
  status: a.status,
  consultationType: a.consultationType,
  doctor: a.doctorId ? { id: a.doctorId._id, name: a.doctorId.userId?.name ?? "Doctor" } : null,
  clinic: clinicCard(a.clinicId),
  service: a.serviceId ? { id: a.serviceId._id, name: a.serviceId.name, price: a.serviceId.price ?? 0 } : null,
  ...extra,
});
const populateAppointment = (q) => q
  .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
  .populate("clinicId", "name address city phone timezone location")
  .populate("serviceId", "name price durationMinutes");

/** Online payment is offered when switched on and PayHere credentials are set (S8). */
const onlinePaymentsReady = () => Boolean(
  settings.get("payments.onlineEnabled")
  && settings.get("payments.payhereMerchantId")
  && settings.get("payments.payhereMerchantSecret"),
);

const paidMap = async (appointmentIds) => new Set((await Payment.distinct("appointmentId", { appointmentId: { $in: appointmentIds }, status: "paid" })).map(String));

// ---------------------------------------------------------------------------------------------
// PT-1 Home
// ---------------------------------------------------------------------------------------------

const COMPLETION = [
  ["dateOfBirth", "Date of birth"],
  ["mobile", "Mobile number"],
  ["email", "Email"],
  ["gender", "Gender"],
  ["address", "Address"],
  ["emergencyContact.name", "Emergency contact"],
];
const valueAt = (obj, path) => path.split(".").reduce((v, k) => (v == null ? v : v[k]), obj);

exports.home = asyncHandler(async (req, res) => {
  const me = await User.findById(req.user._id).lean();
  const now = new Date();
  const [upcoming, recent, unreadNotifications, openRequests, conversations] = await Promise.all([
    populateAppointment(Appointment.find({ patientId: me._id, status: { $in: ACTIVE }, startsAt: { $gte: new Date(now.getTime() - 3 * 3_600_000) } }).sort({ startsAt: 1 }).limit(4)).lean(),
    populateAppointment(Appointment.find({ patientId: me._id, status: { $in: ["completed", "no_show"] } }).sort({ startsAt: -1 }).limit(3)).lean(),
    Notification.find({ userId: me._id, readAt: null }).sort({ createdAt: -1 }).limit(3).lean(),
    SupportTicket.countDocuments({ createdBy: me._id, status: { $in: ["open", "in_progress", "waiting"] } }),
    Conversation.find({ participants: me._id, type: "patient_staff" }).select("_id").lean(),
  ]);
  const unreadMessages = await Message.countDocuments({ conversationId: { $in: conversations.map((c) => c._id) }, senderId: { $ne: me._id }, readBy: { $ne: me._id } });
  const missing = COMPLETION.filter(([path]) => !valueAt(me, path)).map(([, label]) => label);
  const reviewed = new Set((await Review.distinct("appointmentId", { appointmentId: { $in: recent.map((a) => a._id) } })).map(String));
  const paid = await paidMap(upcoming.map((a) => a._id));
  return response(res, 200, "Home", {
    name: me.name,
    patientId: me.patientId,
    completion: { percent: Math.round(((COMPLETION.length - missing.length) / COMPLETION.length) * 100), missing },
    upcoming: upcoming.map((a) => appointmentRow(a, { paid: paid.has(String(a._id)) })),
    recent: recent.map((a) => appointmentRow(a, { reviewed: reviewed.has(String(a._id)) })),
    notifications: unreadNotifications.map((n) => ({ id: n._id, title: n.title, body: n.body, data: n.data ?? {}, createdAt: n.createdAt })),
    counts: { unreadMessages, openRequests, unreadNotifications: await Notification.countDocuments({ userId: me._id, readAt: null }) },
    onlinePayments: onlinePaymentsReady(),
  });
});

// ---------------------------------------------------------------------------------------------
// PT-2 Find a doctor
// ---------------------------------------------------------------------------------------------

exports.findDoctors = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
  const clinics = await Clinic.find({ isActive: true }).select("name address city phone timezone location").lean();
  const clinicIds = clinics.map((c) => c._id);
  const filter = { isActive: true, clinicId: { $in: clinicIds } };
  if (req.query.clinicId) filter.clinicId = clinicIds.find((id) => String(id) === String(req.query.clinicId)) ?? new mongoose.Types.ObjectId();
  if (req.query.specializationId) filter.specializations = req.query.specializationId;
  if (req.query.type === "online") filter.consultationTypes = "online";
  if (req.query.type === "in_person") filter.$and = [{ $or: [{ consultationTypes: "in_person" }, { consultationTypes: { $size: 0 } }] }];
  if (req.query.language) filter.languages = { $regex: `^${escape(req.query.language)}$`, $options: "i" };

  const term = String(req.query.search || "").trim();
  if (term.length >= 2) {
    const rx = { $regex: escape(term), $options: "i" };
    const [userIds, specIds, matchClinicIds, services] = await Promise.all([
      User.distinct("_id", { role: "doctor", name: rx }),
      Specialization.distinct("_id", { name: rx }),
      Clinic.distinct("_id", { isActive: true, $or: [{ name: rx }, { city: rx }] }),
      Service.find({ isActive: true, name: rx }).select("_id clinicId").lean(),
    ]);
    (filter.$and ||= []).push({
      $or: [
        { userId: { $in: userIds } },
        { specializations: { $in: specIds } },
        { clinicId: { $in: matchClinicIds } },
        { serviceIds: { $in: services.map((s) => s._id) } },
        { clinicId: { $in: services.map((s) => s.clinicId) }, serviceIds: { $size: 0 } },
      ],
    });
  }

  const doctors = await Doctor.find(filter).populate("userId", "name isActive").populate("specializations", "name").lean();
  const live = doctors.filter((d) => d.userId && d.userId.isActive !== false);
  const ids = live.map((d) => d._id);
  const horizon = req.query.when === "today" ? 1 : req.query.when === "week" ? 7 : 30;
  const [slots, ratings, clinicServices] = await Promise.all([
    nextSlotsFor(ids, new Date(Date.now() + horizon * 86_400_000)),
    ratingsFor(ids),
    Service.find({ isActive: true, clinicId: { $in: clinicIds } }).select("name price clinicId").lean(),
  ]);
  const byClinic = new Map(clinics.map((c) => [String(c._id), c]));
  let items = live.map((d) => {
    const clinic = byClinic.get(String(d.clinicId));
    const fees = servicesOf(d, clinicServices).map((s) => s.price ?? 0).filter((p) => p > 0);
    const next = slots.get(String(d._id)) ?? [];
    // "Today" means the clinic's today, not the next 24 hours.
    const shown = req.query.when === "today" ? next.filter((s) => dayKeyIn(s.startsAt, clinic.timezone) === dayKeyIn(new Date(), clinic.timezone)) : next;
    return {
      id: d._id,
      name: d.userId.name,
      qualifications: d.qualifications ?? null,
      specializations: (d.specializations || []).map((s) => s.name),
      experienceYears: d.experienceYears ?? null,
      languages: d.languages ?? [],
      consultationTypes: typesOf(d),
      clinic: clinicCard(clinic),
      feeFrom: fees.length ? Math.min(...fees) : null,
      rating: ratings.get(String(d._id)) ?? null,
      nextSlots: shown,
    };
  });
  if (req.query.when === "today" || req.query.when === "week") items = items.filter((d) => d.nextSlots.length);

  const sort = req.query.sort || "soonest";
  const first = (d) => (d.nextSlots[0] ? new Date(d.nextSlots[0].startsAt).getTime() : Infinity);
  items.sort((a, b) => {
    if (sort === "rating") return (b.rating?.average ?? 0) - (a.rating?.average ?? 0) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0) || first(a) - first(b);
    if (sort === "fee") return (a.feeFrom ?? Infinity) - (b.feeFrom ?? Infinity) || first(a) - first(b);
    if (sort === "name") return a.name.localeCompare(b.name);
    return first(a) - first(b) || a.name.localeCompare(b.name);
  });

  const [specializations, languages] = await Promise.all([
    Specialization.find({ isActive: { $ne: false }, _id: { $in: await Doctor.distinct("specializations", { isActive: true, clinicId: { $in: clinicIds } }) } }).sort({ name: 1 }).select("name").lean(),
    Doctor.distinct("languages", { isActive: true, clinicId: { $in: clinicIds } }),
  ]);
  const total = items.length;
  return response(res, 200, "Doctors", {
    items: items.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    filters: {
      clinics: clinics.map((c) => ({ id: c._id, name: c.name, city: c.city ?? null })).sort((a, b) => a.name.localeCompare(b.name)),
      specializations: specializations.map((s) => ({ id: s._id, name: s.name })),
      languages: [...new Set(languages.filter(Boolean).map((l) => l.trim()))].sort(),
    },
  });
});

// ---------------------------------------------------------------------------------------------
// PT-3 Doctor profile, open days and times
// ---------------------------------------------------------------------------------------------

const activeDoctor = async (id) => {
  const doctor = await Doctor.findOne({ _id: id, isActive: true })
    .populate("userId", "name isActive")
    .populate("clinicId", "name address city phone email timezone location openingHours holidays isActive")
    .populate("specializations", "name")
    .lean();
  if (!doctor || !doctor.userId || doctor.userId.isActive === false || !doctor.clinicId?.isActive) throw new AppError("This doctor isn't taking bookings right now", 404, "DOCTOR_NOT_FOUND");
  return doctor;
};

exports.doctor = asyncHandler(async (req, res) => {
  const d = await activeDoctor(req.params.id);
  const tz = d.clinicId.timezone || "Asia/Colombo";
  const windowDays = Number(await clinicSettings.get(d.clinicId._id, "bookingWindowDays")) || 30;
  const today = dayKeyIn(new Date(), tz);
  const until = dayBounds(addDays(today, windowDays), tz)[1];
  const [services, reviews, ratings, slots] = await Promise.all([
    Service.find({ clinicId: d.clinicId._id, isActive: true }).sort({ name: 1 }).lean(),
    Review.find({ doctorId: d._id, isVisible: true }).sort({ createdAt: -1 }).limit(10).populate("patientId", "name").lean(),
    ratingsFor([d._id]),
    TimeSlot.find({ doctorId: d._id, status: "available", startsAt: { $gt: new Date(), $lt: until } }).select("startsAt").lean(),
  ]);
  const open = new Map();
  for (const s of slots) {
    const key = dayKeyIn(s.startsAt, tz);
    open.set(key, (open.get(key) ?? 0) + 1);
  }
  const days = Array.from({ length: windowDays + 1 }, (_, i) => addDays(today, i)).map((key) => ({ date: key, open: open.get(key) ?? 0 }));
  const offered = servicesOf(d, services).filter((s) => !s.consultationTypes?.length || s.consultationTypes.some((t) => typesOf(d).includes(t)));
  return response(res, 200, "Doctor", {
    id: d._id,
    name: d.userId.name,
    qualifications: d.qualifications ?? null,
    registrationNumber: d.registrationNumber ?? null,
    biography: d.biography ?? null,
    specializations: (d.specializations || []).map((s) => s.name),
    experienceYears: d.experienceYears ?? null,
    languages: d.languages ?? [],
    consultationTypes: typesOf(d),
    durationMinutes: d.consultationDurationMinutes ?? 30,
    clinic: { ...clinicCard(d.clinicId), email: d.clinicId.email ?? null, openingHours: d.clinicId.openingHours ?? [] },
    services: offered.map((s) => ({ id: s._id, name: s.name, description: s.description ?? null, durationMinutes: s.durationMinutes, price: s.price ?? 0, consultationTypes: s.consultationTypes?.length ? s.consultationTypes : ["in_person", "online"] })),
    rating: ratings.get(String(d._id)) ?? null,
    reviews: reviews.map((r) => ({ id: r._id, rating: r.rating, comment: r.comment ?? null, by: r.patientId?.name ? r.patientId.name.split(" ")[0] : "A patient", createdAt: r.createdAt })),
    today,
    days,
    policy: {
      cancellationCutoffHours: Number(await clinicSettings.get(d.clinicId._id, "cancellationCutoffHours")) || 0,
      autoConfirm: Boolean(await clinicSettings.get(d.clinicId._id, "autoConfirm")),
      onlinePayments: onlinePaymentsReady(),
    },
  });
});

exports.doctorSlots = asyncHandler(async (req, res) => {
  const d = await activeDoctor(req.params.id);
  const tz = d.clinicId.timezone || "Asia/Colombo";
  const [start, end] = dayBounds(req.query.date, tz);
  const slots = await TimeSlot.find({ doctorId: d._id, status: "available", startsAt: { $gte: start > new Date() ? start : new Date(), $lt: end } }).sort({ startsAt: 1 }).select("startsAt endsAt").lean();
  return response(res, 200, "Open times", { date: req.query.date, timezone: tz, slots: slots.map((s) => ({ id: s._id, startsAt: s.startsAt, endsAt: s.endsAt })) });
});

// ---------------------------------------------------------------------------------------------
// PT-5 My appointments
// ---------------------------------------------------------------------------------------------

exports.appointments = asyncHandler(async (req, res) => {
  const view = ["past", "cancelled"].includes(req.query.view) ? req.query.view : "upcoming";
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 20;
  const me = req.user._id;
  const recentStart = new Date(Date.now() - 3 * 3_600_000);
  const filter = view === "upcoming"
    ? { patientId: me, status: { $in: ACTIVE }, startsAt: { $gte: recentStart } }
    : view === "past"
      ? { patientId: me, $or: [{ status: { $in: ["completed", "no_show"] } }, { status: { $in: ACTIVE }, startsAt: { $lt: recentStart } }] }
      : { patientId: me, status: "cancelled" };
  const [items, total, counts] = await Promise.all([
    populateAppointment(Appointment.find(filter).sort({ startsAt: view === "upcoming" ? 1 : -1 }).skip((page - 1) * limit).limit(limit)).lean(),
    Appointment.countDocuments(filter),
    Promise.all([
      Appointment.countDocuments({ patientId: me, status: { $in: ACTIVE }, startsAt: { $gte: recentStart } }),
      Appointment.countDocuments({ patientId: me, status: "cancelled" }),
    ]),
  ]);
  const [paid, reviewed] = await Promise.all([paidMap(items.map((a) => a._id)), Review.distinct("appointmentId", { appointmentId: { $in: items.map((a) => a._id) } })]);
  const reviewedSet = new Set(reviewed.map(String));
  return response(res, 200, "Appointments", {
    view,
    items: items.map((a) => appointmentRow(a, { paid: paid.has(String(a._id)), reviewed: reviewedSet.has(String(a._id)), cancellationReason: a.cancellationReason ?? null })),
    counts: { upcoming: counts[0], cancelled: counts[1] },
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
  });
});

exports.appointment = asyncHandler(async (req, res) => {
  const a = await populateAppointment(Appointment.findOne({ _id: req.params.id, patientId: req.user._id }))
    .populate("statusHistory.by", "name role")
    .lean();
  if (!a) throw new AppError("Appointment not found", 404);
  const [payments, review, record] = await Promise.all([
    Payment.find({ appointmentId: a._id }).sort({ createdAt: -1 }).lean(),
    Review.findOne({ appointmentId: a._id }).lean(),
    ConsultationRecord.findOne({ appointmentId: a._id, visibleToPatient: true, status: "submitted" }).lean(),
  ]);
  const cutoff = Number(await clinicSettings.get(a.clinicId?._id, "cancellationCutoffHours")) || 0;
  const active = ACTIVE.includes(a.status) && ["pending", "confirmed"].includes(a.status);
  const hoursLeft = (new Date(a.startsAt).getTime() - Date.now()) / 3_600_000;
  const withinCutoff = hoursLeft < cutoff;
  const paid = payments.some((p) => p.status === "paid");
  const price = a.serviceId?.price ?? 0;
  const who = (h) => (!h.by ? null : String(h.by._id) === String(req.user._id) ? "You" : h.by.role === "doctor" ? "Your doctor" : "The clinic");
  return response(res, 200, "Appointment", {
    ...appointmentRow(a),
    reason: a.reason ?? null,
    bookingSource: a.bookingSource,
    checkedInAt: a.checkedInAt ?? null,
    cancellation: a.status === "cancelled" ? { reason: a.cancellationReason ?? null, requestedBy: a.cancellationRequestedBy ?? null } : null,
    rescheduleReason: a.rescheduleReason ?? null,
    history: (a.statusHistory || []).map((h) => ({ status: h.status, at: h.at, note: h.note ?? null, by: who(h) })),
    payments: payments.map((p) => ({ id: p._id, amount: p.amount, currency: p.currency, method: p.method, status: p.status, paidAt: p.paidAt ?? null, createdAt: p.createdAt })),
    paid,
    payable: !paid && price > 0 && !["cancelled", "no_show"].includes(a.status) && onlinePaymentsReady(),
    review: review ? { rating: review.rating, comment: review.comment ?? null, createdAt: review.createdAt } : null,
    canReview: a.status === "completed" && !review,
    record: record ? {
      diagnosis: record.diagnosis ?? null,
      notes: record.notes ?? null,
      prescriptions: record.prescriptions ?? [],
      followUpAt: record.followUpAt ?? null,
    } : null,
    policy: {
      cutoffHours: cutoff,
      canCancel: active && hoursLeft > 0 && !withinCutoff,
      canReschedule: active && hoursLeft > 0 && !withinCutoff,
      withinCutoff: active && hoursLeft > 0 && withinCutoff,
    },
  });
});

// ---------------------------------------------------------------------------------------------
// PT-6 Visit records
// ---------------------------------------------------------------------------------------------

exports.records = asyncHandler(async (req, res) => {
  const items = await ConsultationRecord.find({ patientId: req.user._id, visibleToPatient: true, status: "submitted" })
    .sort({ submittedAt: -1, createdAt: -1 })
    .limit(100)
    .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "name" } })
    .populate({ path: "appointmentId", select: "startsAt clinicId serviceId", populate: [{ path: "clinicId", select: "name timezone" }, { path: "serviceId", select: "name" }] })
    .lean();
  return response(res, 200, "Visit records", {
    items: items.map((r) => ({
      id: r._id,
      appointmentId: r.appointmentId?._id ?? null,
      visitAt: r.appointmentId?.startsAt ?? r.submittedAt ?? r.createdAt,
      timezone: r.appointmentId?.clinicId?.timezone || "Asia/Colombo",
      clinic: r.appointmentId?.clinicId?.name ?? null,
      service: r.appointmentId?.serviceId?.name ?? null,
      doctor: r.doctorId?.userId?.name ?? "Doctor",
      diagnosis: r.diagnosis ?? null,
      notes: r.notes ?? null,
      prescriptions: r.prescriptions ?? [],
      followUpAt: r.followUpAt ?? null,
    })),
  });
});

// ---------------------------------------------------------------------------------------------
// PT-7 Messages and PT-8 support: clinics, conversations, request detail
// ---------------------------------------------------------------------------------------------

exports.clinics = asyncHandler(async (req, res) => {
  const [all, bookedIds] = await Promise.all([
    Clinic.find({ isActive: true }).sort({ name: 1 }).select("name city").lean(),
    Appointment.distinct("clinicId", { patientId: req.user._id }),
  ]);
  const booked = new Set(bookedIds.map(String));
  return response(res, 200, "Clinics", { items: all.map((c) => ({ id: c._id, name: c.name, city: c.city ?? null, booked: booked.has(String(c._id)) })) });
});

exports.conversations = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const list = await Conversation.find({ participants: me, type: "patient_staff" }).sort({ lastMessageAt: -1, createdAt: -1 }).limit(100).populate("clinicId", "name").lean();
  const ids = list.map((c) => c._id);
  const [last, unread] = await Promise.all([
    Message.aggregate([{ $match: { conversationId: { $in: ids } } }, { $sort: { createdAt: -1, _id: -1 } }, { $group: { _id: "$conversationId", body: { $first: "$body" }, at: { $first: "$createdAt" }, senderId: { $first: "$senderId" } } }]),
    Message.aggregate([{ $match: { conversationId: { $in: ids }, senderId: { $ne: me }, readBy: { $ne: me } } }, { $group: { _id: "$conversationId", n: { $sum: 1 } } }]),
  ]);
  const lastBy = new Map(last.map((m) => [String(m._id), m]));
  const unreadBy = new Map(unread.map((m) => [String(m._id), m.n]));
  return response(res, 200, "Conversations", {
    items: list.map((c) => {
      const m = lastBy.get(String(c._id));
      return {
        id: c._id,
        subject: c.subject ?? null,
        clinic: c.clinicId ? { id: c.clinicId._id, name: c.clinicId.name } : null,
        status: c.status,
        appointmentId: c.convertedAppointmentId ?? null,
        lastMessage: m ? { body: m.body, at: m.at, fromMe: String(m.senderId) === String(me) } : null,
        unread: unreadBy.get(String(c._id)) ?? 0,
        createdAt: c.createdAt,
      };
    }),
  });
});

/** Messages in one of my chats, with "You" / "Clinic" authors (staff names stay with the clinic). */
exports.conversationMessages = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const convo = await Conversation.findOne({ _id: req.params.id, participants: me, type: "patient_staff" }).populate("clinicId", "name").lean();
  if (!convo) throw new AppError("Conversation not found", 404);
  const messages = await Message.find({ conversationId: convo._id }).sort({ createdAt: 1, _id: 1 }).limit(500).populate("senderId", "name role").lean();
  await Message.updateMany({ conversationId: convo._id, senderId: { $ne: me }, readBy: { $ne: me } }, { $addToSet: { readBy: me } });
  return response(res, 200, "Messages", {
    id: convo._id,
    subject: convo.subject ?? null,
    status: convo.status,
    clinic: convo.clinicId ? { id: convo.clinicId._id, name: convo.clinicId.name } : null,
    items: messages.map((m) => ({
      id: m._id,
      body: m.body,
      at: m.createdAt,
      fromMe: String(m.senderId?._id) === String(me),
      author: String(m.senderId?._id) === String(me) ? "You" : m.senderId?.role === "doctor" ? m.senderId.name : `${convo.clinicId?.name ?? "Clinic"} team`,
    })),
  });
});

exports.startConversation = asyncHandler(async (req, res) => {
  const clinic = await Clinic.findOne({ _id: req.body.clinicId, isActive: true }).select("name").lean();
  if (!clinic) throw new AppError("Choose an active clinic", 404);
  if (!(await Appointment.exists({ patientId: req.user._id, clinicId: clinic._id }))) {
    throw new AppError("You can message a clinic after you've booked there. For anything else, send a support request.", 403, "NO_BOOKING_AT_CLINIC");
  }
  let appointmentId;
  if (req.body.appointmentId) {
    const a = await Appointment.exists({ _id: req.body.appointmentId, patientId: req.user._id, clinicId: clinic._id });
    if (!a) throw new AppError("Appointment not found at this clinic", 404);
    appointmentId = req.body.appointmentId;
  }
  const conversation = await Conversation.create({
    participants: [req.user._id],
    clinicId: clinic._id,
    subject: req.body.subject?.trim() || undefined,
    type: "patient_staff",
    lastMessageAt: new Date(),
    ...(appointmentId && { convertedAppointmentId: appointmentId }),
  });
  await Message.create({ conversationId: conversation._id, senderId: req.user._id, body: req.body.body.trim(), readBy: [req.user._id] });
  // The front desk answers patient chats: tell reception (in MediLink only, no SMS or email).
  const desk = await ClinicStaff.find({ clinicId: clinic._id, role: "receptionist", isActive: true }).populate("userId").lean();
  await Promise.all(desk.filter((m) => m.userId?.isActive !== false).map((m) => notifyUser(m.userId, {
    type: "chat.message",
    title: "New patient message",
    body: `${req.user.name} sent a message${conversation.subject ? `: ${conversation.subject}` : ""}.`,
    data: { conversationId: conversation._id },
  }, { external: false })));
  return response(res, 201, "Message sent", { id: conversation._id });
});

exports.ticket = asyncHandler(async (req, res) => {
  const t = await SupportTicket.findOne({ _id: req.params.id, createdBy: req.user._id }).populate("clinicId", "name").populate("messages.authorId", "name role").lean();
  if (!t) throw new AppError("Request not found", 404);
  return response(res, 200, "Request", {
    id: t._id,
    reference: t.reference ?? null,
    subject: t.subject,
    description: t.description,
    type: t.type,
    status: t.status,
    clinic: t.clinicId ? { id: t.clinicId._id, name: t.clinicId.name } : null,
    feedback: t.feedback?.rating ? { rating: t.feedback.rating, comment: t.feedback.comment ?? null } : null,
    createdAt: t.createdAt,
    resolvedAt: t.resolvedAt ?? null,
    messages: (t.messages || []).filter((m) => !m.internal).map((m) => ({
      id: m._id,
      body: m.body,
      at: m.createdAt,
      fromMe: String(m.authorId?._id) === String(req.user._id),
      author: String(m.authorId?._id) === String(req.user._id) ? "You" : `${t.clinicId?.name ?? "MediLink"} team`,
    })),
  });
});

exports.tickets = asyncHandler(async (req, res) => {
  const items = await SupportTicket.find({ createdBy: req.user._id }).sort({ updatedAt: -1 }).limit(100).populate("clinicId", "name").lean();
  return response(res, 200, "Requests", {
    items: items.map((t) => {
      const replies = (t.messages || []).filter((m) => !m.internal && String(m.authorId) !== String(req.user._id));
      return { id: t._id, reference: t.reference ?? null, subject: t.subject, type: t.type, status: t.status, clinic: t.clinicId?.name ?? null, replies: replies.length, updatedAt: t.updatedAt, createdAt: t.createdAt };
    }),
  });
});

// ---------------------------------------------------------------------------------------------
// PT-4 Payment status (PayHere return page)
// ---------------------------------------------------------------------------------------------

exports.payment = asyncHandler(async (req, res) => {
  const p = await Payment.findOne({ reference: req.params.reference, patientId: req.user._id }).lean();
  if (!p) throw new AppError("Payment not found", 404);
  const sandboxDev = process.env.NODE_ENV !== "production" && settings.get("payments.payhereMode") !== "live";
  return response(res, 200, "Payment", { id: p._id, reference: p.reference, appointmentId: p.appointmentId, amount: p.amount, currency: p.currency, status: p.status, paidAt: p.paidAt ?? null, sandboxDev });
});


// ---------------------------------------------------------------------------------------------
// Appointment QR and invoice (shown at the clinic desk, printable)
// ---------------------------------------------------------------------------------------------

const myAppointment = async (req) => {
  const a = await populateAppointment(Appointment.findOne({ _id: req.params.id, patientId: req.user._id })).lean();
  if (!a) throw new AppError("Appointment not found", 404);
  return a;
};

exports.appointmentQr = asyncHandler(async (req, res) => {
  const a = await myAppointment(req);
  return response(res, 200, "Appointment QR", await qrFor(a));
});

exports.invoice = asyncHandler(async (req, res) => {
  const a = await myAppointment(req);
  const [me, clinic, payments, qr] = await Promise.all([
    User.findById(req.user._id).select("name patientId email mobile").lean(),
    Clinic.findById(a.clinicId?._id).select("name address city phone email").lean(),
    Payment.find({ appointmentId: a._id }).sort({ createdAt: 1 }).lean(),
    qrFor(a),
  ]);
  const price = a.serviceId?.price ?? 0;
  const paid = payments.filter((p) => p.status === "paid").reduce((n, p) => n + p.amount, 0);
  return response(res, 200, "Invoice", {
    number: `INV-${(a.bookingReference || String(a._id)).slice(0, 8).toUpperCase()}`,
    issuedAt: a.createdAt,
    appointment: appointmentRow(a),
    clinic: clinic ? { name: clinic.name, address: [clinic.address, clinic.city].filter(Boolean).join(", ") || null, phone: clinic.phone ?? null, email: clinic.email ?? null } : null,
    patient: { name: me.name, patientId: me.patientId ?? null, email: me.email ?? null, mobile: me.mobile ?? null },
    lines: [{ description: a.serviceId?.name ?? "Consultation", amount: price }],
    total: price,
    paid,
    due: Math.max(0, price - paid),
    currency: "LKR",
    payments: payments.filter((p) => p.status === "paid").map((p) => ({ id: p._id, amount: p.amount, method: p.method, paidAt: p.paidAt ?? null })),
    qr,
  });
});

exports.validators = {
  find: [
    query("search").optional().isString().isLength({ max: 100 }),
    query("clinicId").optional({ values: "falsy" }).isMongoId(),
    query("specializationId").optional({ values: "falsy" }).isMongoId(),
    query("type").optional({ values: "falsy" }).isIn(["in_person", "online"]),
    query("when").optional({ values: "falsy" }).isIn(["today", "week", "any"]),
    query("language").optional({ values: "falsy" }).isString().isLength({ max: 40 }),
    query("sort").optional({ values: "falsy" }).isIn(["soonest", "rating", "fee", "name"]),
    query("page").optional().isInt({ min: 1 }),
    query("limit").optional().isInt({ min: 1, max: 50 }),
  ],
  id: [param("id").isMongoId()],
  slots: [param("id").isMongoId(), query("date").matches(DAY)],
  list: [query("view").optional().isIn(["upcoming", "past", "cancelled"]), query("page").optional().isInt({ min: 1 })],
  start: [
    body("clinicId").isMongoId().withMessage("Choose a clinic"),
    body("subject").optional().isString().trim().isLength({ max: 120 }),
    body("body").isString().trim().isLength({ min: 1, max: 5000 }).withMessage("Write your message"),
    body("appointmentId").optional({ values: "falsy" }).isMongoId(),
  ],
  reference: [param("reference").isString().isLength({ min: 1, max: 64 })],
};

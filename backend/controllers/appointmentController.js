const { body, query } = require("express-validator");
const {
  User,
  Doctor,
  Clinic,
  Service,
  TimeSlot,
  DoctorAvailability,
  Appointment,
} = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const pagination = require("../utils/pagination");
const { writeAudit } = require("../services/auditService");
const { notifyUser } = require("../services/notificationService");
const { holdSlot, bookAppointment, cancelAppointment, rescheduleAppointment } = require("../services/bookingService");

// ASSUMPTION: Date range inputs are clinic calendar dates; weekly clock times use the clinic timezone.
// ASSUMPTION: Clinics without configured opening hours are treated as open every day.
const isClinicRole = (req) => ["clinic_admin", "receptionist"].includes(req.user.role);
const clinicFilter = (req) => (isClinicRole(req) ? { clinicId: req.clinicId } : {});
const clinicDateBounds = (date, timezone = "UTC") => {
  const startDay = new Date(`${date}T00:00:00.000Z`);
  const nextDay = new Date(startDay);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  return [toDateWithMinutes(startDay, 0, timezone), toDateWithMinutes(nextDay, 0, timezone)];
};
const availableDoctorIdsForDate = async (date, clinics) => {
  const ids = new Set();
  for (const clinic of clinics) {
    const [start, end] = clinicDateBounds(date, clinic.timezone || "UTC");
    const doctorIds = await TimeSlot.distinct("doctorId", {
      clinicId: clinic._id,
      status: "available",
      startsAt: { $gte: start, $lt: end },
    });
    for (const id of doctorIds) ids.add(String(id));
  }
  return [...ids];
};
const getDoctorSlot = async (slotId, req) => {
  const filter = { _id: slotId };
  if (isClinicRole(req)) filter.clinicId = req.clinicId;
  const slot = await TimeSlot.findOne(filter);
  if (!slot) throw new AppError("Time slot not found", 404);
  return slot;
};

exports.searchDoctors = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = { isActive: true };
  const activeClinics = await Clinic.find({ isActive: true }).select("_id timezone").lean();
  filter.clinicId = { $in: activeClinics.map((clinic) => clinic._id) };
  if (req.query.clinicId) filter.clinicId = { $eq: req.query.clinicId, $in: await Clinic.distinct("_id", { isActive: true }) };
  if (req.query.specializationId) filter.specializations = req.query.specializationId;
  if (req.query.serviceId) filter.serviceIds = req.query.serviceId;
  if (req.query.consultationType) filter.consultationTypes = req.query.consultationType;
  const date = req.query.date || (req.query.availability === "true" ? new Date().toISOString().slice(0, 10) : undefined);
  if (date) {
    const clinics = req.query.clinicId
      ? activeClinics.filter((clinic) => String(clinic._id) === String(req.query.clinicId))
      : activeClinics;
    filter._id = { $in: await availableDoctorIdsForDate(date, clinics) };
  }
  if (req.query.search) {
    const userIds = await User.find({ role: "doctor", name: { $regex: req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }).distinct("_id");
    filter.userId = { $in: userIds };
  }
  const total = await Doctor.countDocuments(filter);
  const order = req.query.sortOrder === "asc" ? 1 : -1;
  const sortBy = req.query.sortBy || "createdAt";
  let doctors;
  if (sortBy === "availability") {
    doctors = await Doctor.find(filter).populate("userId", "name").populate("clinicId", "name code")
      .populate("specializations", "name").lean();
    const clinicIds = [...new Set(doctors.map((item) => String(item.clinicId)))];
    const clinics = await Clinic.find({ _id: { $in: clinicIds } }).select("_id timezone").lean();
    const slots = [];
    for (const clinic of clinics) {
      const bounds = date ? clinicDateBounds(date, clinic.timezone || "UTC") : [new Date(), undefined];
      slots.push(...await TimeSlot.find({
        clinicId: clinic._id,
        doctorId: { $in: doctors.filter((item) => String(item.clinicId) === String(clinic._id)).map((item) => item._id) },
        status: "available",
        startsAt: { $gte: bounds[0], ...(bounds[1] ? { $lt: bounds[1] } : {}) },
      }).sort({ startsAt: 1 }).select("doctorId startsAt").lean());
    }
    const firstSlot = new Map();
    for (const slot of slots) if (!firstSlot.has(String(slot.doctorId))) firstSlot.set(String(slot.doctorId), slot.startsAt);
    doctors.sort((a, b) => ((firstSlot.get(String(a._id)) || Infinity) - (firstSlot.get(String(b._id)) || Infinity)) * order);
    doctors = doctors.slice(skip, skip + limit);
  } else if (sortBy === "name") {
    const userIds = await User.find({ role: "doctor" }).sort({ name: order }).distinct("_id");
    const sortPosition = new Map(userIds.map((id, index) => [String(id), index]));
    doctors = await Doctor.find(filter).populate("userId", "name").populate("clinicId", "name code")
      .populate("specializations", "name").lean();
    doctors = doctors.sort((a, b) => (sortPosition.get(String(a.userId?._id)) ?? Number.MAX_SAFE_INTEGER)
      - (sortPosition.get(String(b.userId?._id)) ?? Number.MAX_SAFE_INTEGER)).slice(skip, skip + limit);
  } else {
    const allowedSort = ["createdAt", "consultationDurationMinutes"];
    const sort = allowedSort.includes(sortBy) ? { [sortBy]: order } : { createdAt: -1 };
    doctors = await Doctor.find(filter).sort(sort).populate("userId", "name").populate("clinicId", "name code")
      .populate("specializations", "name").skip(skip).limit(limit).lean();
  }
  return response(res, 200, "Doctors retrieved", { items: doctors, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.searchServices = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { isActive: true, clinicId: { $in: await Clinic.distinct("_id", { isActive: true }) } };
  if (req.query.clinicId) filter.clinicId = { $eq: req.query.clinicId, $in: await Clinic.distinct("_id", { isActive: true }) };
  if (req.query.search) filter.name = { $regex: req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  const [items, total] = await Promise.all([
    Service.find(filter).sort(sort).skip(skip).limit(limit).populate("clinicId", "name code").lean(),
    Service.countDocuments(filter),
  ]);
  return response(res, 200, "Services retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.doctorProfile = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ _id: req.params.id, isActive: true })
    .populate("userId", "name")
    .populate("clinicId", "name address phone timezone openingHours holidays isActive")
    .populate("specializations", "name")
    .populate("serviceIds", "name durationMinutes price")
    .lean();
  if (!doctor) throw new AppError("Doctor not found", 404);
  if (!doctor.clinicId?.isActive) throw new AppError("Doctor not found", 404);
  const bounds = req.query.date ? clinicDateBounds(req.query.date, doctor.clinicId.timezone || "UTC") : null;
  const { page, limit, skip } = pagination(req.query);
  const slotFilter = {
    doctorId: doctor._id,
    status: "available",
    startsAt: { $gte: bounds ? bounds[0] : new Date(), ...(bounds ? { $lt: bounds[1] } : {}) },
  };
  const [slots, total] = await Promise.all([
    TimeSlot.find(slotFilter).sort({ startsAt: 1 }).skip(skip).limit(limit).lean(),
    TimeSlot.countDocuments(slotFilter),
  ]);
  return response(res, 200, "Doctor profile retrieved", {
    doctor,
    freeSlots: slots,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

exports.listAvailability = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = {};
  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user._id, isActive: true }).select("_id");
    if (!doctor) throw new AppError("Doctor profile not found", 403);
    if (req.query.doctorId && String(req.query.doctorId) !== String(doctor._id)) {
      throw new AppError("Doctors can only view their own schedule", 403);
    }
    filter.doctorId = doctor._id;
  } else if (req.query.doctorId) filter.doctorId = req.query.doctorId;
  if (req.clinicId) filter.clinicId = req.clinicId;
  if (req.query.type) filter.type = req.query.type;
  if (req.query.startDate || req.query.endDate) {
    filter.$or = [
      { type: "weekly" },
      {
        type: { $in: ["leave", "block"] },
        ...(req.query.startDate ? { endAt: { $gte: new Date(req.query.startDate) } } : {}),
        ...(req.query.endDate ? { startAt: { $lte: new Date(req.query.endDate) } } : {}),
      },
    ];
  }
  const [items, total] = await Promise.all([
    DoctorAvailability.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    DoctorAvailability.countDocuments(filter),
  ]);
  return response(res, 200, "Availability retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.holdSlot = asyncHandler(async (req, res) => {
  const slot = await getDoctorSlot(req.body.slotId, req);
  const held = await holdSlot({ slotId: slot._id, userId: req.user._id, clinicId: req.clinicId });
  return response(res, 200, "Slot held temporarily", held);
});

exports.book = asyncHandler(async (req, res) => {
  const patientId = req.user.role === "patient" ? req.user._id : req.body.patientId;
  if (!patientId) throw new AppError("patientId is required for reception booking", 422);
  const clinicId = isClinicRole(req) ? req.clinicId : undefined;
  const appointment = await bookAppointment({
    slotId: req.body.slotId,
    patientId,
    bookedBy: req.user._id,
    clinicId,
    serviceId: req.body.serviceId,
    consultationType: req.body.consultationType,
    reason: req.body.reason,
    bookingSource: req.user.role === "patient" ? "online" : req.body.bookingSource || "reception",
  });
  await writeAudit(req, { action: "appointment.booked", entity: "Appointment", entityId: appointment._id, after: appointment, clinicId: appointment.clinicId });
  return response(res, 201, "Appointment booked", appointment);
});

exports.reschedule = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role === "patient") filter.patientId = req.user._id;
  if (isClinicRole(req)) filter.clinicId = req.clinicId;
  const before = await Appointment.findOne(filter);
  if (!before) throw new AppError("Appointment not found", 404);
  const appointment = await rescheduleAppointment({
    appointmentId: before._id,
    newSlotId: req.body.slotId,
    actor: req.user,
    clinicId: isClinicRole(req) ? req.clinicId : undefined,
    reason: req.body.reason,
  });
  await writeAudit(req, { action: "appointment.rescheduled", entity: "Appointment", entityId: appointment._id, before, after: appointment, clinicId: appointment.clinicId });
  return response(res, 200, "Appointment rescheduled", appointment);
});

exports.cancel = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role === "patient") filter.patientId = req.user._id;
  let doctorId;
  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user._id, isActive: true });
    if (!doctor) throw new AppError("Doctor profile not found", 403);
    filter.doctorId = doctor._id;
    doctorId = doctor._id;
  }
  if (isClinicRole(req)) filter.clinicId = req.clinicId;
  const before = await Appointment.findOne(filter);
  if (!before) throw new AppError("Appointment not found", 404);
  const appointment = await cancelAppointment({
    appointmentId: before._id,
    actor: req.user,
    reason: req.body.reason,
    clinicId: isClinicRole(req) ? req.clinicId : undefined,
    doctorId,
    enforcePolicy: req.user.role === "patient",
  });
  await writeAudit(req, { action: "appointment.cancelled", entity: "Appointment", entityId: appointment._id, before, after: appointment, clinicId: appointment.clinicId });
  return response(res, 200, "Appointment cancelled", appointment);
});

exports.changeStatus = asyncHandler(async (req, res) => {
  const permitted = ["confirmed", "arrived", "no_show", "completed", "in_progress"];
  if (!permitted.includes(req.body.status)) throw new AppError("Unsupported appointment status", 422);
  const filter = { _id: req.params.id, ...clinicFilter(req) };
  let previousStatus;
  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    if (!doctor) throw new AppError("Doctor profile not found", 403);
    filter.doctorId = doctor._id;
  }
  const before = await Appointment.findOne(filter);
  if (!before) throw new AppError("Appointment not found", 404);
  if (["cancelled", "completed", "no_show"].includes(before.status)) throw new AppError("Appointment is already closed", 409);
  const allowedTransitions = {
    pending: ["confirmed", "arrived", "no_show"],
    confirmed: ["arrived", "no_show"],
    arrived: ["in_progress", "completed", "no_show"],
    in_progress: ["completed"],
  };
  if (!allowedTransitions[before.status]?.includes(req.body.status)) {
    throw new AppError(`Cannot change appointment from ${before.status} to ${req.body.status}`, 409);
  }
  if (req.body.status === "no_show" && before.endsAt > new Date()) {
    throw new AppError("An appointment cannot be marked no-show before its scheduled end", 422);
  }
  previousStatus = before.status;
  before.status = req.body.status;
  if (req.body.status === "arrived") before.checkedInAt = new Date();
  before.statusHistory.push({ status: req.body.status, at: new Date(), by: req.user._id });
  if (["completed", "no_show"].includes(req.body.status)) before.activeSlotKey = undefined;
  await before.save();
  await writeAudit(req, { action: `appointment.${req.body.status}`, entity: "Appointment", entityId: before._id, before: { status: previousStatus }, after: before, clinicId: before.clinicId });
  return response(res, 200, `Appointment marked ${req.body.status}`, before);
});

exports.myAppointments = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { patientId: req.user._id };
  const now = new Date();
  if (req.query.group === "upcoming") filter.startsAt = { $gte: now };
  else if (req.query.group === "previous") filter.startsAt = { $lt: now };
  else if (req.query.group === "cancelled") filter.status = "cancelled";
  const [items, total] = await Promise.all([
    Appointment.find(filter).sort(sort).skip(skip).limit(limit).populate("doctorId").populate("clinicId", "name address").populate("serviceId", "name").lean(),
    Appointment.countDocuments(filter),
  ]);
  return response(res, 200, "Appointments retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.doctorAppointments = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ userId: req.user._id, isActive: true }).select("_id clinicId");
  if (!doctor) throw new AppError("Doctor profile not found", 403);
  const filter = { doctorId: doctor._id, clinicId: doctor.clinicId };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.startDate || req.query.endDate) {
    filter.startsAt = {
      ...(req.query.startDate ? { $gte: new Date(req.query.startDate) } : {}),
      ...(req.query.endDate ? { $lte: new Date(req.query.endDate) } : {}),
    };
  }
  if (req.query.patientSearch) {
    const escaped = req.query.patientSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.patientId = {
      $in: await User.find({
        role: "patient",
        $or: ["name", "patientId", "mobile"].map((field) => ({ [field]: { $regex: escaped, $options: "i" } })),
      }).distinct("_id")
    };
  }
  const { page, limit, skip, sort } = pagination(req.query);
  const [items, total] = await Promise.all([
    Appointment.find(filter).sort(sort).skip(skip).limit(limit)
      .populate("patientId", "name patientId mobile email")
      .populate("clinicId", "name address")
      .populate("serviceId", "name")
      .lean(),
    Appointment.countDocuments(filter),
  ]);
  return response(res, 200, "Doctor appointments retrieved", {
    items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

exports.clinicSchedule = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { clinicId: req.clinicId };
  if (req.query.date) {
    const start = new Date(`${req.query.date}T00:00:00.000Z`);
    const end = new Date(`${req.query.date}T23:59:59.999Z`);
    filter.startsAt = { $gte: start, $lte: end };
  }
  if (req.query.doctorId) filter.doctorId = req.query.doctorId;
  if (req.query.status) filter.status = req.query.status;
  const [items, total] = await Promise.all([
    Appointment.find(filter).sort(sort).skip(skip).limit(limit).populate("patientId", "name patientId mobile").populate("doctorId").populate("serviceId", "name").lean(),
    Appointment.countDocuments(filter),
  ]);
  return response(res, 200, "Clinic schedule retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.printSlip = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role === "patient") filter.patientId = req.user._id;
  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    if (!doctor) throw new AppError("Doctor profile not found", 403);
    filter.doctorId = doctor._id;
  }
  if (isClinicRole(req)) filter.clinicId = req.clinicId;
  const appointment = await Appointment.findOne(filter)
    .populate("patientId", "name patientId mobile")
    .populate({ path: "doctorId", populate: { path: "userId", select: "name" } })
    .populate("clinicId", "name address phone")
    .populate("serviceId", "name price")
    .lean();
  if (!appointment) throw new AppError("Appointment not found", 404);
  return response(res, 200, "Print slip data", appointment);
});

const parseTime = (time) => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time || "");
  if (!match) throw new AppError("Time must use HH:mm (24-hour) format", 422);
  return Number(match[1]) * 60 + Number(match[2]);
};
const toDateWithMinutes = (day, minutes, timezone) => {
  const year = day.getUTCFullYear();
  const month = day.getUTCMonth() + 1;
  const date = day.getUTCDate();
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const targetAsUtc = Date.UTC(year, month - 1, date, hour, minute);
  let timestamp = targetAsUtc;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(timestamp))
      .filter((part) => part.type !== "literal")
      .map(({ type, value }) => [type, Number(value)]));
    const representedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
    const difference = targetAsUtc - representedAsUtc;
    timestamp += difference;
    if (difference === 0) break;
  }
  return new Date(timestamp);
};
const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;
const clinicOpen = (clinic, day, start, end) => {
  const dayStart = new Date(day);
  dayStart.setUTCHours(0, 0, 0, 0);
  if (clinic.holidays?.some((holiday) => new Date(holiday).toISOString().slice(0, 10) === dayStart.toISOString().slice(0, 10))) return false;
  const hours = clinic.openingHours?.find((item) => Number(item.dayOfWeek) === dayStart.getUTCDay());
  if (!hours) return !clinic.openingHours?.length;
  if (hours.isClosed) return false;
  return start >= parseTime(hours.open) && end <= parseTime(hours.close);
};

exports.saveAvailability = asyncHandler(async (req, res) => {
  const doctor = req.user.role === "doctor"
    ? await Doctor.findOne({ userId: req.user._id, isActive: true })
    : await Doctor.findById(req.body.doctorId);
  if (!doctor || (req.user.role === "doctor"
    && String(req.body.doctorId).toLowerCase() !== String(doctor._id).toLowerCase())) {
    throw new AppError("Doctor not found or schedule access denied", 404);
  }
  if (isClinicRole(req) && String(doctor.clinicId) !== String(req.clinicId)) throw new AppError("Forbidden clinic scope", 403);
  if (req.body.type === "weekly") {
    const startMinute = parseTime(req.body.startTime);
    const endMinute = parseTime(req.body.endTime);
    if (endMinute <= startMinute) throw new AppError("Availability end time must be after start time", 422);
    const existing = await DoctorAvailability.find({ doctorId: doctor._id, type: "weekly", dayOfWeek: req.body.dayOfWeek, isActive: true }).lean();
    const overlap = existing.find((rule) => overlaps(startMinute, endMinute, parseTime(rule.startTime), parseTime(rule.endTime)));
    if (overlap) throw new AppError("Weekly availability overlaps an existing schedule", 409);
  } else if (new Date(req.body.endAt) <= new Date(req.body.startAt)) {
    throw new AppError("Availability end must be after start", 422);
  }
  const availability = await DoctorAvailability.create({ ...req.body, clinicId: doctor.clinicId });
  await writeAudit(req, { action: `availability.${availability.type}.created`, entity: "DoctorAvailability", entityId: availability._id, after: availability, clinicId: doctor.clinicId });
  return response(res, 201, "Availability saved", availability);
});

exports.blockDoctorTime = asyncHandler(async (req, res) => {
  const { doctorId, startAt, endAt, action, reason } = req.body;
  const doctor = await Doctor.findById(doctorId);
  if (!doctor || (isClinicRole(req) && String(doctor.clinicId) !== String(req.clinicId))) throw new AppError("Doctor not found in this clinic", 404);
  const start = new Date(startAt);
  const end = new Date(endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) throw new AppError("Invalid block time range", 422);
  const affectedAppointments = await Appointment.find({
    doctorId,
    startsAt: { $lt: end },
    endsAt: { $gt: start },
    status: { $in: ["pending", "confirmed", "arrived"] },
  }).populate("patientId", "name email mobile").lean();
  if (affectedAppointments.length && action === "reschedule_first") {
    return response(res, 409, "Reschedule affected appointments before blocking this time", { affectedAppointments });
  }
  if (action === "cancel_block") return response(res, 200, "Block cancelled; no changes made", { affectedAppointments });
  if (!["block_notify", "reschedule_first", "cancel_block"].includes(action)) throw new AppError("Invalid block action", 422);
  const block = await DoctorAvailability.create({
    doctorId,
    clinicId: doctor.clinicId,
    type: "block",
    startAt: start,
    endAt: end,
    reason,
  });
  await TimeSlot.updateMany({ doctorId, startsAt: { $lt: end }, endsAt: { $gt: start }, status: "available" }, { $set: { status: "blocked" } });
  for (const appointment of affectedAppointments) {
    await notifyUser(appointment.patientId, {
      type: "appointment.schedule_conflict",
      title: "Doctor schedule changed",
      body: `Please contact the clinic regarding your appointment at ${new Date(appointment.startsAt).toISOString()}.`,
      data: { appointmentId: appointment._id, reason },
    });
  }
  await writeAudit(req, { action: "doctor.time.blocked", entity: "DoctorAvailability", entityId: block._id, after: { block, affectedCount: affectedAppointments.length }, clinicId: doctor.clinicId });
  return response(res, 201, "Time blocked and affected patients notified", { block, affectedAppointments });
});

exports.generateSlots = asyncHandler(async (req, res) => {
  const start = new Date(`${req.body.startDate}T00:00:00.000Z`);
  const end = new Date(`${req.body.endDate}T23:59:59.999Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end || (end - start) > 31 * 86400_000) {
    throw new AppError("Invalid range; generate slots for no more than 31 days", 422);
  }
  const doctor = await Doctor.findById(req.body.doctorId);
  if (!doctor || (isClinicRole(req) && String(doctor.clinicId) !== String(req.clinicId))) throw new AppError("Doctor not found in this clinic", 404);
  const service = req.body.serviceId ? await Service.findOne({ _id: req.body.serviceId, clinicId: doctor.clinicId, isActive: true }) : null;
  if (req.body.serviceId && !service) throw new AppError("Active service not found in this clinic", 404);
  if (service && doctor.serviceIds.length && !doctor.serviceIds.some((id) => String(id) === String(service._id))) {
    throw new AppError("Service is not available for this doctor", 422);
  }
  const clinic = await Clinic.findOne({ _id: doctor.clinicId, isActive: true }).lean();
  if (!clinic) throw new AppError("Active clinic not found", 404);
  const availability = await DoctorAvailability.find({
    doctorId: doctor._id,
    isActive: true,
    $or: [{ type: "weekly" }, { type: { $in: ["leave", "block"] }, startAt: { $lte: end }, endAt: { $gte: start } }],
  }).lean();
  const duration = service?.durationMinutes || Number(req.body.durationMinutes) || doctor.consultationDurationMinutes || 30;
  const serviceId = req.body.serviceId;
  const created = [];
  for (let day = new Date(start); day <= end; day.setUTCDate(day.getUTCDate() + 1)) {
    const dow = day.getUTCDay();
    const weekly = availability.filter((item) => item.type === "weekly" && item.dayOfWeek === dow);
    for (const rule of weekly) {
      if (rule.effectiveFrom && day < new Date(rule.effectiveFrom)) continue;
      if (rule.effectiveTo && day > new Date(rule.effectiveTo)) continue;
      const startMinute = parseTime(rule.startTime);
      const endMinute = parseTime(rule.endTime);
      for (let minute = startMinute; minute + duration <= endMinute; minute += duration) {
        const timezone = clinic.timezone || "UTC";
        const slotStart = toDateWithMinutes(day, minute, timezone);
        const slotEnd = toDateWithMinutes(day, minute + duration, timezone);
        if (slotStart <= new Date() || !clinicOpen(clinic, day, minute, minute + duration)) continue;
        const blocked = availability.some((item) => ["leave", "block"].includes(item.type) && overlaps(
          slotStart.getTime(), slotEnd.getTime(), new Date(item.startAt).getTime(), new Date(item.endAt).getTime(),
        ));
        if (!blocked) created.push({ doctorId: doctor._id, clinicId: doctor.clinicId, serviceId, startsAt: slotStart, endsAt: slotEnd, status: "available" });
      }
    }
  }
  let inserted = [];
  if (created.length) {
    const result = await TimeSlot.bulkWrite(created.map((slot) => ({
      updateOne: {
        filter: { doctorId: slot.doctorId, startsAt: slot.startsAt },
        update: { $setOnInsert: slot },
        upsert: true,
      },
    })), { ordered: false });
    inserted = Array.from({ length: result.upsertedCount });
  }
  return response(res, 201, "Slots generated", { generated: inserted.length });
});

exports.availabilityConflicts = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.doctorId);
  if (!doctor || (isClinicRole(req) && String(doctor.clinicId) !== String(req.clinicId))) throw new AppError("Doctor not found in this clinic", 404);
  if (req.user.role === "doctor" && String(doctor.userId) !== String(req.user._id)) {
    throw new AppError("Doctors can only view their own schedule", 403);
  }
  const start = new Date(req.query.startDate);
  const end = new Date(req.query.endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) throw new AppError("Invalid conflict-check date range", 422);
  const [rules, appointments, clinic] = await Promise.all([
    DoctorAvailability.find({ doctorId: doctor._id, isActive: true }).lean(),
    Appointment.find({ doctorId: doctor._id, startsAt: { $lt: end }, endsAt: { $gt: start }, status: { $in: ["pending", "confirmed"] } }).lean(),
    Clinic.findById(doctor.clinicId).lean(),
  ]);
  const conflicts = [];
  for (const appointment of appointments) {
    const startAt = new Date(appointment.startsAt);
    const endAt = new Date(appointment.endsAt);
    if (rules.some((rule) => ["leave", "block"].includes(rule.type) && overlaps(
      startAt.getTime(), endAt.getTime(), new Date(rule.startAt).getTime(), new Date(rule.endAt).getTime(),
    ))) conflicts.push({ appointmentId: appointment._id, type: "leave_or_block", startsAt: startAt });
    const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: clinic.timezone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(startAt);
    const localDay = new Date(`${localDate}T00:00:00.000Z`);
    const localMinutes = Number(new Intl.DateTimeFormat("en-GB", { timeZone: clinic.timezone || "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(startAt).slice(0, 2)) * 60
      + Number(new Intl.DateTimeFormat("en-GB", { timeZone: clinic.timezone || "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(startAt).slice(3, 5));
    const duration = Math.max(1, Math.round((endAt - startAt) / 60_000));
    if (!clinicOpen(clinic, localDay, localMinutes, localMinutes + duration)) {
      conflicts.push({ appointmentId: appointment._id, type: "clinic_closed", startsAt: startAt });
    }
  }
  const orderedAppointments = [...appointments].sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  for (let index = 1; index < orderedAppointments.length; index += 1) {
    const previous = orderedAppointments[index - 1];
    const current = orderedAppointments[index];
    if (new Date(previous.endsAt) > new Date(current.startsAt)) {
      conflicts.push({ appointmentId: current._id, conflictingAppointmentId: previous._id, type: "appointment_overlap", startsAt: current.startsAt });
    }
  }
  const weeklyOverlaps = [];
  const weekly = rules.filter((item) => item.type === "weekly");
  for (let index = 0; index < weekly.length; index += 1) {
    for (let compare = index + 1; compare < weekly.length; compare += 1) {
      if (weekly[index].dayOfWeek !== weekly[compare].dayOfWeek) continue;
      if (overlaps(parseTime(weekly[index].startTime), parseTime(weekly[index].endTime), parseTime(weekly[compare].startTime), parseTime(weekly[compare].endTime))) {
        weeklyOverlaps.push({ type: "weekly_schedule_overlap", availabilityIds: [weekly[index]._id, weekly[compare]._id], dayOfWeek: weekly[index].dayOfWeek });
      }
    }
  }
  return response(res, 200, "Schedule conflicts retrieved", { conflicts, weeklyOverlaps, rules, clinicClosedDays: clinic?.holidays || [] });
});

exports.copyWeek = asyncHandler(async (req, res) => {
  const { doctorId, sourceWeek, targetWeek } = req.body;
  const doctor = await Doctor.findById(doctorId);
  if (!doctor || (isClinicRole(req) && String(doctor.clinicId) !== String(req.clinicId))) throw new AppError("Doctor not found in this clinic", 404);
  const source = new Date(sourceWeek);
  const target = new Date(targetWeek);
  const sourceEnd = new Date(source.getTime() + 7 * 86400_000);
  const targetEnd = new Date(target.getTime() + 7 * 86400_000);
  const existing = await DoctorAvailability.find({
    doctorId,
    type: "weekly",
    $and: [
      { $or: [{ effectiveFrom: { $gte: source, $lt: sourceEnd } }, { effectiveFrom: null }] },
      { $or: [{ effectiveTo: { $gte: source } }, { effectiveTo: null }] },
    ],
  }).lean();
  const destination = await DoctorAvailability.findOne({
    doctorId,
    type: "weekly",
    $and: [
      { $or: [{ effectiveFrom: { $lt: targetEnd } }, { effectiveFrom: null }] },
      { $or: [{ effectiveTo: { $gte: target } }, { effectiveTo: null }] },
    ],
  });
  if (destination) throw new AppError("Target week already has availability rules", 409);
  const copies = existing.map(({ dayOfWeek, startTime, endTime }) => ({
    doctorId,
    clinicId: doctor.clinicId,
    type: "weekly",
    dayOfWeek,
    startTime,
    endTime,
    effectiveFrom: target,
    effectiveTo: new Date(targetEnd.getTime() - 1),
  }));
  if (copies.length) await DoctorAvailability.insertMany(copies);
  return response(res, 201, "Availability week copied", { copied: copies.length });
});

exports.validators = {
  slot: [body("slotId").isMongoId()],
  book: [
    body("slotId").isMongoId(),
    body("patientId").optional().isMongoId(),
    body("serviceId").optional().isMongoId(),
    body("consultationType").optional().isIn(["in_person", "online"]),
    body("reason").optional().trim().isLength({ max: 1000 }),
    body("bookingSource").optional().isIn(["reception", "phone", "walk_in"]),
  ],
  cancel: [body("reason").trim().isLength({ min: 3, max: 1000 })],
  doctorAppointments: [
    query("status").optional().isIn(["pending", "confirmed", "arrived", "in_progress", "completed", "cancelled", "no_show", "rescheduled"]),
    query("startDate").optional().isISO8601(),
    query("endDate").optional().isISO8601(),
    query("patientSearch").optional().trim().isLength({ max: 120 }),
  ],
  reschedule: [body("slotId").isMongoId(), body("reason").optional().trim().isLength({ max: 1000 })],
  status: [body("status").isIn(["confirmed", "arrived", "no_show", "completed", "in_progress"])],
  availability: [
    body("doctorId").isMongoId(),
    body("type").isIn(["weekly", "leave", "block"]),
    body("dayOfWeek").if(body("type").equals("weekly")).isInt({ min: 0, max: 6 }).toInt(),
    body("startTime").if(body("type").equals("weekly")).matches(/^([01]\d|2[0-3]):[0-5]\d$/),
    body("endTime").if(body("type").equals("weekly")).matches(/^([01]\d|2[0-3]):[0-5]\d$/),
    body("startAt").if(body("type").isIn(["leave", "block"])).isISO8601(),
    body("endAt").if(body("type").isIn(["leave", "block"])).isISO8601(),
  ],
  block: [body("doctorId").isMongoId(), body("startAt").isISO8601(), body("endAt").isISO8601(), body("action").isIn(["block_notify", "reschedule_first", "cancel_block"]), body("reason").optional().trim()],
  generate: [
    body("doctorId").isMongoId(),
    body("startDate").matches(/^\d{4}-\d{2}-\d{2}$/),
    body("endDate").matches(/^\d{4}-\d{2}-\d{2}$/),
    body("serviceId").optional().isMongoId(),
    body("durationMinutes").optional().isInt({ min: 5, max: 240 }).toInt(),
  ],
  search: [
    query("clinicId").optional().isMongoId(),
    query("specializationId").optional().isMongoId(),
    query("serviceId").optional().isMongoId(),
    query("consultationType").optional().isIn(["in_person", "online"]),
  ],
};

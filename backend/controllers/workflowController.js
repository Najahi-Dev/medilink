const mongoose = require("mongoose");
const crypto = require("crypto");
const { body } = require("express-validator");
const {
  User,
  Doctor,
  Appointment,
  ConsultationRecord,
  Review,
  Payment,
  SupportTicket,
  Conversation,
  Message,
  Notification,
  AuditLog,
  Setting,
  Clinic,
  Service,
  ClinicStaff,
  TimeSlot,
  LoginSession,
} = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const pagination = require("../utils/pagination");
const { writeAudit } = require("../services/auditService");
const { notifyUser } = require("../services/notificationService");
const clinicSettings = require("../services/clinicSettingsService");
const { bookAppointment, cancelAppointment, rescheduleAppointment } = require("../services/bookingService");
const { doctorPaidVisibilityClause } = require("./appointmentController");
const { checkoutFields, verifyNotification, paymentStatusFor, formatAmount } = require("../services/payhereService");
const settings = require("../services/settingsService");
const { BY_KEY: SYSTEM_SETTINGS } = require("../config/systemSettings");

const clinicFilter = (req) => (req.clinicId ? { clinicId: req.clinicId } : {});
// A conversation this user may read and write: one they're in, or (clinic admins and reception) any
// patient chat at their clinic, so the front desk can answer whoever is on duty.
const conversationAccess = (req) => (["clinic_admin", "receptionist"].includes(req.user.role)
  ? { ...clinicFilter(req), $or: [{ participants: req.user._id }, { type: "patient_staff" }] }
  : { participants: req.user._id, ...clinicFilter(req) });
const csv = (records) => {
  if (!records.length) return "";
  const keys = [...new Set(records.flatMap((item) => Object.keys(item)))];
  const quote = (value) => {
    let text = String(value ?? "");
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [keys.map(quote).join(","), ...records.map((item) => keys.map((key) => quote(
    typeof item[key] === "object" ? JSON.stringify(item[key]) : item[key],
  )).join(","))].join("\r\n");
};
const sendCsv = (res, filename, records) => {
  res.setHeader("content-type", "text/csv; charset=utf-8");
  res.setHeader("content-disposition", `attachment; filename="${filename}"`);
  return res.status(200).send(csv(records));
};
const appointmentPermission = async (req, appointmentId) => {
  const filter = { _id: appointmentId, ...clinicFilter(req) };
  if (req.user.role === "patient") filter.patientId = req.user._id;
  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user._id });
    if (!doctor) throw new AppError("Doctor profile not found", 403);
    filter.doctorId = doctor._id;
  }
  const appointment = await Appointment.findOne(filter);
  if (!appointment) throw new AppError("Appointment not found", 404);
  return appointment;
};

exports.saveConsultation = asyncHandler(async (req, res) => {
  const appointment = await appointmentPermission(req, req.body.appointmentId);
  if (req.user.role !== "doctor") throw new AppError("Only the assigned doctor can document a consultation", 403);
  if (!["confirmed", "arrived", "in_progress", "completed"].includes(appointment.status)) {
    throw new AppError("Consultation notes can only be added to an active or completed visit", 409);
  }
  const doctor = await Doctor.findOne({ userId: req.user._id });
  if (String(appointment.doctorId) !== String(doctor._id)) throw new AppError("Forbidden", 403);
  const before = await ConsultationRecord.findOne({ appointmentId: appointment._id });
  const record = await ConsultationRecord.findOneAndUpdate(
    { appointmentId: appointment._id },
    {
      $set: {
        doctorId: doctor._id,
        patientId: appointment.patientId,
        diagnosis: req.body.diagnosis,
        notes: req.body.notes,
        prescriptions: req.body.prescriptions || [],
        followUpAt: req.body.followUpAt,
        status: req.body.status || "draft",
        visibleToPatient: req.body.status === "submitted" ? req.body.visibleToPatient !== false : false,
        submittedAt: req.body.status === "submitted" ? new Date() : undefined,
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
  );
  if (req.body.status === "submitted" && appointment.status !== "completed") {
    const previousStatus = appointment.status;
    appointment.status = "completed";
    appointment.activeSlotKey = undefined;
    appointment.statusHistory.push({ status: "completed", at: new Date(), by: req.user._id });
    await appointment.save();
    await writeAudit(req, { action: "appointment.completed", entity: "Appointment", entityId: appointment._id, before: { status: previousStatus }, after: appointment, clinicId: appointment.clinicId });
  }
  await writeAudit(req, { action: `consultation.${record.status}`, entity: "ConsultationRecord", entityId: record._id, before, after: record, clinicId: appointment.clinicId });
  return response(res, before ? 200 : 201, "Consultation record saved", record);
});

exports.patientRecords = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { patientId: req.user._id, visibleToPatient: true, status: "submitted" };
  const [items, total] = await Promise.all([
    ConsultationRecord.find(filter).sort(sort).skip(skip).limit(limit).populate("doctorId").populate("appointmentId", "startsAt clinicId").lean(),
    ConsultationRecord.countDocuments(filter),
  ]);
  return response(res, 200, "Consultation records retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.createReview = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findOne({ _id: req.body.appointmentId, patientId: req.user._id, status: "completed" });
  if (!appointment) throw new AppError("Only completed appointments may be reviewed", 422);
  const review = await Review.create({
    appointmentId: appointment._id,
    patientId: req.user._id,
    doctorId: appointment.doctorId,
    clinicId: appointment.clinicId,
    rating: req.body.rating,
    comment: req.body.comment,
  });
  await writeAudit(req, { action: "review.created", entity: "Review", entityId: review._id, after: review, clinicId: appointment.clinicId });
  return response(res, 201, "Review submitted", review);
});

/** Notify the assigned doctor once a paid-service appointment is settled so it enters their queue. */
const notifyDoctorOnPayment = async (appointmentId) => {
  const appointment = await Appointment.findById(appointmentId).populate("patientId", "name").lean();
  if (!appointment) return;
  const doctor = await Doctor.findById(appointment.doctorId).populate("userId");
  if (!doctor?.userId) return;
  await notifyUser(doctor.userId, {
    type: "appointment.booked",
    title: "New paid booking",
    body: `${appointment.patientId?.name ?? "A patient"} paid for ${await clinicSettings.appointmentMessage(appointment._id, "template.booked")}`,
    data: { appointmentId: appointment._id },
  });
};

exports.recordPayment = asyncHandler(async (req, res) => {
  const appointment = await appointmentPermission(req, req.body.appointmentId);
  const method = req.body.method || (req.user.role === "patient" ? "gateway" : "cash");
  if (req.user.role === "patient" && method !== "gateway") {
    throw new AppError("Patients may only submit online payments", 403);
  }
  if (method === "gateway" && !req.body.reference) throw new AppError("Gateway reference is required", 422);
  const service = appointment.serviceId ? await Service.findById(appointment.serviceId).select("price") : null;
  if (service && Number(req.body.amount) !== Number(service.price)) {
    throw new AppError("Payment amount does not match the appointment service price", 422);
  }
  const payment = await Payment.create({
    appointmentId: appointment._id,
    patientId: appointment.patientId,
    amount: req.body.amount,
    currency: req.body.currency || "LKR",
    method,
    status: method === "gateway" ? "pending" : "paid",
    reference: req.body.reference,
    paidAt: method === "gateway" ? undefined : new Date(),
  });
  await writeAudit(req, { action: "payment.created", entity: "Payment", entityId: payment._id, after: payment, clinicId: appointment.clinicId });
  if (payment.status === "paid") await notifyDoctorOnPayment(appointment._id);
  return response(res, 201, payment.status === "paid" ? "Payment recorded" : "Gateway payment pending", payment);
});

exports.gatewayCallback = asyncHandler(async (req, res) => {
  const secret = process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET;
  if (!secret) throw new AppError("Payment gateway callbacks are not configured", 503);
  if (!req.body.reference || !req.body.status) throw new AppError("Gateway reference and status are required", 422);
  if (!["success", "failed"].includes(req.body.status)) throw new AppError("Unsupported gateway status", 422);
  const received = req.get("x-gateway-signature") || "";
  const expected = crypto.createHmac("sha256", secret).update(JSON.stringify(req.body)).digest("hex");
  const receivedBuffer = Buffer.from(received, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  if (receivedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)) {
    throw new AppError("Invalid gateway signature", 401);
  }
  const payment = await Payment.findOneAndUpdate(
    { reference: req.body.reference, method: "gateway", status: "pending" },
    { $set: { status: req.body.status === "success" ? "paid" : "failed", paidAt: req.body.status === "success" ? new Date() : undefined } },
    { returnDocument: "after" },
  );
  if (!payment) throw new AppError("Pending gateway payment not found", 404);
  return response(res, 200, "Gateway callback processed", { paymentId: payment._id, status: payment.status });
});

// ---------- PayHere ----------

/** Start an online payment for the patient's own appointment; returns the PayHere form fields. */
exports.payhereCheckout = asyncHandler(async (req, res) => {
  if (!settings.get("payments.onlineEnabled")) throw new AppError("Online payments are switched off. Please pay at the clinic.", 503, "PAYMENTS_DISABLED");
  const appointment = await Appointment.findOne({ _id: req.body.appointmentId, patientId: req.user._id })
    .populate("serviceId", "name price")
    .populate("clinicId", "name address");
  if (!appointment) throw new AppError("Appointment not found", 404);
  if (["cancelled", "no_show"].includes(appointment.status)) throw new AppError("This appointment can no longer be paid", 409);
  const amount = Number(appointment.serviceId?.price);
  if (!amount || amount <= 0) throw new AppError("This appointment has no online fee to pay", 422, "NO_FEE");
  if (await Payment.exists({ appointmentId: appointment._id, status: "paid" })) {
    throw new AppError("This appointment is already paid", 409, "ALREADY_PAID");
  }

  // Reuse an open PayHere attempt so retries don't create duplicate orders.
  let payment = await Payment.findOne({ appointmentId: appointment._id, gateway: "payhere", status: "pending" });
  if (!payment) {
    payment = new Payment({
      appointmentId: appointment._id,
      patientId: appointment.patientId,
      amount,
      currency: "LKR",
      method: "gateway",
      gateway: "payhere",
      status: "pending",
    });
    payment.reference = String(payment._id);
    await payment.save();
  }
  const checkout = checkoutFields({
    orderId: payment.reference,
    amount: payment.amount,
    currency: payment.currency,
    items: appointment.serviceId?.name || "Consultation",
    patient: req.user,
    clinic: appointment.clinicId,
  });
  await writeAudit(req, { action: "payment.payhere.checkout", entity: "Payment", entityId: payment._id, after: payment, clinicId: appointment.clinicId?._id });
  return response(res, 200, "PayHere checkout ready", { paymentId: payment._id, ...checkout });
});

/** PayHere server-to-server notification (notify_url). Public, verified by md5sig. */
exports.payhereNotify = asyncHandler(async (req, res) => {
  const notification = verifyNotification(req.body);
  const payment = await Payment.findOne({ reference: notification.orderId, gateway: "payhere" });
  if (!payment) throw new AppError("Payment not found", 404, "PAYHERE_UNKNOWN_ORDER");
  if (notification.currency !== payment.currency || notification.amount !== formatAmount(payment.amount)) {
    await writeAudit(req, { action: "payment.payhere.mismatch", entity: "Payment", entityId: payment._id, after: notification, flagged: true });
    throw new AppError("Amount or currency does not match the order", 400, "PAYHERE_MISMATCH");
  }
  const nextStatus = paymentStatusFor(notification.statusCode);
  const before = payment.toObject();
  const becamePaid = payment.status !== "paid" && nextStatus === "paid";
  // A confirmed payment is final; only a chargeback (-3) may change it afterwards.
  if (payment.status !== "paid" || nextStatus === "refunded") {
    payment.status = nextStatus;
    if (nextStatus === "paid") payment.paidAt = new Date();
  }
  payment.gatewayPaymentId = notification.paymentId || payment.gatewayPaymentId;
  payment.gatewayStatusCode = notification.statusCode;
  payment.gatewayMethod = notification.method || payment.gatewayMethod;
  await payment.save();
  await writeAudit(req, { action: `payment.payhere.${payment.status}`, entity: "Payment", entityId: payment._id, before, after: payment });
  if (becamePaid) await notifyDoctorOnPayment(payment.appointmentId);
  return response(res, 200, "Notification processed", { paymentId: payment._id, status: payment.status });
});

/**
 * Local development helper for PayHere Sandbox when notify_url cannot reach localhost.
 * Strictly disabled in production and in live PayHere mode.
 */
exports.payhereConfirmSandbox = asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === "production" || settings.get("payments.payhereMode") === "live") {
    throw new AppError("Sandbox confirmation is only available in development sandbox mode", 403, "SANDBOX_ONLY");
  }
  const payment = await Payment.findOne({ reference: req.body.reference, patientId: req.user._id, gateway: "payhere" });
  if (!payment) throw new AppError("Payment not found", 404);
  if (payment.status === "paid") {
    return response(res, 200, "Payment already confirmed", { paymentId: payment._id, status: payment.status });
  }
  if (payment.status !== "pending") {
    throw new AppError("This payment cannot be confirmed", 409);
  }
  const before = payment.toObject();
  payment.status = "paid";
  payment.paidAt = new Date();
  payment.gatewayStatusCode = 2;
  payment.gatewayMethod = payment.gatewayMethod || "SANDBOX";
  await payment.save();
  await writeAudit(req, { action: "payment.payhere.sandbox_confirmed", entity: "Payment", entityId: payment._id, before, after: payment });
  await notifyDoctorOnPayment(payment.appointmentId);
  return response(res, 200, "Sandbox payment confirmed", { paymentId: payment._id, status: payment.status });
});

exports.createTicket = asyncHandler(async (req, res) => {
  if (req.clinicId && req.body.clinicId && String(req.clinicId) !== String(req.body.clinicId)) {
    throw new AppError("Forbidden clinic scope", 403);
  }
  const clinicId = req.clinicId || req.body.clinicId;
  if (clinicId && !(await Clinic.exists({ _id: clinicId, isActive: true }))) throw new AppError("Active clinic not found", 404);
  const ticket = await SupportTicket.create({
    createdBy: req.user._id,
    clinicId,
    subject: req.body.subject,
    description: req.body.description,
    ...(["complaint", "inquiry", "feedback"].includes(req.body.type) && { type: req.body.type }),
  });
  return response(res, 201, "Support ticket created", ticket);
});

exports.listTickets = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = req.user.role === "patient" ? { createdBy: req.user._id } : { ...clinicFilter(req) };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.assignedTo) filter.assignedTo = req.query.assignedTo;
  const [items, total] = await Promise.all([
    SupportTicket.find(filter).sort(sort).skip(skip).limit(limit).populate("createdBy", "name role").lean(),
    SupportTicket.countDocuments(filter),
  ]);
  if (req.user.role === "patient") {
    for (const ticket of items) ticket.messages = (ticket.messages || []).filter((message) => !message.internal);
  }
  return response(res, 200, "Support tickets retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.replyTicket = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.id, ...clinicFilter(req) };
  if (req.user.role === "patient") filter.createdBy = req.user._id;
  const ticket = await SupportTicket.findOne(filter);
  if (!ticket) throw new AppError("Support ticket not found", 404);
  const internal = req.user.role !== "patient" && req.body.internal === true;
  if (req.body.assignedTo && !["clinic_admin", "super_admin"].includes(req.user.role)) {
    throw new AppError("Only clinic admins may assign tickets", 403);
  }
  if (req.body.assignedTo && req.user.role === "clinic_admin"
    && !(await ClinicStaff.exists({ userId: req.body.assignedTo, clinicId: req.clinicId, isActive: true }))) {
    throw new AppError("Assignee must be active staff at this clinic", 422);
  }
  ticket.messages.push({ authorId: req.user._id, body: req.body.body, internal });
  if (req.body.status && req.user.role !== "patient") ticket.status = req.body.status;
  if (req.body.assignedTo && ["clinic_admin", "super_admin"].includes(req.user.role)) ticket.assignedTo = req.body.assignedTo;
  await ticket.save();
  if (!internal && String(ticket.createdBy) !== String(req.user._id)) {
    await notifyUser(await User.findById(ticket.createdBy), {
      type: "support.reply",
      title: "Support ticket updated",
      body: `There is a reply to: ${ticket.subject}`,
      data: { ticketId: ticket._id, clinicId: ticket.clinicId },
    }, { sms: false }); // replies go by browser push and email, never SMS
  }
  if (req.user.role === "patient") ticket.messages = ticket.messages.filter((message) => !message.internal);
  return response(res, 200, "Support ticket updated", ticket);
});

exports.ticketFeedback = asyncHandler(async (req, res) => {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, createdBy: req.user._id });
  if (!ticket) throw new AppError("Support ticket not found", 404);
  ticket.feedback = { rating: req.body.rating, comment: req.body.comment };
  await ticket.save();
  return response(res, 200, "Feedback saved", ticket.feedback);
});

exports.ticketFeedbackSummary = asyncHandler(async (req, res) => {
  const match = req.clinicId
    ? { clinicId: req.clinicId, "feedback.rating": { $gte: 1 } }
    : { "feedback.rating": { $gte: 1 } };
  const summary = await SupportTicket.aggregate([
    { $match: match },
    { $group: { _id: null, averageRating: { $avg: "$feedback.rating" }, total: { $sum: 1 } } },
    { $project: { _id: 0, averageRating: 1, total: 1 } },
  ]);
  return response(res, 200, "Support feedback summary", summary[0] || { averageRating: 0, total: 0 });
});

exports.createConversation = asyncHandler(async (req, res) => {
  const participants = [...new Set([String(req.user._id), ...req.body.participantIds.map(String)])];
  if (participants.length < 2) throw new AppError("At least two participants are required", 422);
  const clinicId = req.clinicId || req.body.clinicId;
  if (req.clinicId && req.body.clinicId && String(req.clinicId) !== String(req.body.clinicId)) {
    throw new AppError("Forbidden clinic scope", 403);
  }
  if (clinicId) {
    if (!(await Clinic.exists({ _id: clinicId, isActive: true }))) throw new AppError("Active clinic not found", 404);
    const [staffIds, patientIds] = await Promise.all([
      ClinicStaff.distinct("userId", { clinicId, isActive: true }),
      Appointment.distinct("patientId", { clinicId }),
    ]);
    const allowed = new Set([...staffIds, ...patientIds].map(String));
    if (req.user.role === "patient" && !allowed.has(String(req.user._id))) {
      throw new AppError("Patient must have an appointment at this clinic", 403);
    }
    if (participants.some((participant) => participant !== String(req.user._id) && !allowed.has(participant))) {
      throw new AppError("Every participant must belong to or have an appointment at this clinic", 403);
    }
  } else if (req.user.role !== "super_admin") {
    throw new AppError("clinicId is required for clinic conversations", 422);
  }
  const conversation = await Conversation.create({
    participants,
    clinicId,
    subject: req.body.subject,
    type: req.body.type || "patient_staff",
  });
  return response(res, 201, "Conversation created", conversation);
});

exports.listConversations = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { participants: req.user._id, ...clinicFilter(req) };
  const [items, total] = await Promise.all([
    Conversation.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Conversation.countDocuments(filter),
  ]);
  return response(res, 200, "Conversations retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.sendMessage = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, ...conversationAccess(req) });
  if (!conversation || conversation.status === "closed") throw new AppError("Open conversation not found", 404);
  const message = await Message.create({ conversationId: conversation._id, senderId: req.user._id, body: req.body.body });
  // Staff answering a clinic patient chat join it, so they see later replies as theirs.
  if (!conversation.participants.some((id) => String(id) === String(req.user._id))) conversation.participants.push(req.user._id);
  conversation.lastMessageAt = new Date();
  await conversation.save();
  const recipientIds = conversation.participants.filter((id) => String(id) !== String(req.user._id));
  const recipients = await User.find({ _id: { $in: recipientIds }, isActive: true });
  // In-app only: an SMS + email for every chat message would be noisy and costly.
  await Promise.all(recipients.map((user) => notifyUser(user, {
    type: "chat.message",
    title: "New message",
    body: "You have a new MediLink message.",
    data: { conversationId: conversation._id },
  }, { external: false })));
  return response(res, 201, "Message sent", message);
});

exports.listMessages = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, ...conversationAccess(req) });
  if (!conversation) throw new AppError("Conversation not found", 404);
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { conversationId: conversation._id };
  const [items, total] = await Promise.all([
    Message.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Message.countDocuments(filter),
  ]);
  await Message.updateMany({ conversationId: conversation._id, senderId: { $ne: req.user._id }, readBy: { $ne: req.user._id } }, { $addToSet: { readBy: req.user._id } });
  return response(res, 200, "Messages retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.closeConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOneAndUpdate(
    { _id: req.params.id, ...conversationAccess(req) },
    { $set: { status: "closed" } },
    { returnDocument: "after" },
  );
  if (!conversation) throw new AppError("Conversation not found", 404);
  return response(res, 200, "Conversation closed", conversation);
});

exports.createAnnouncement = asyncHandler(async (req, res) => {
  const clinicId = req.user.role === "clinic_admin" ? req.clinicId : req.body.clinicId;
  if (clinicId && !(await Clinic.exists({ _id: clinicId, isActive: true }))) throw new AppError("Active clinic not found", 404);
  const recipients = clinicId
    ? await ClinicStaff.distinct("userId", { clinicId, isActive: true })
    : await User.distinct("_id", { role: { $ne: "patient" }, isActive: true });
  const conversation = await Conversation.create({
    participants: [...new Set([String(req.user._id), ...recipients.map(String)])],
    clinicId,
    subject: req.body.subject,
    type: "announcement",
  });
  const message = await Message.create({
    conversationId: conversation._id,
    senderId: req.user._id,
    body: req.body.body,
    isAnnouncement: true,
  });
  conversation.lastMessageAt = new Date();
  await conversation.save();
  const users = await User.find({ _id: { $in: recipients }, isActive: true });
  await Promise.all(users.map((user) => notifyUser(user, {
    type: "announcement",
    title: req.body.subject,
    body: req.body.body,
    data: { conversationId: conversation._id },
  })));
  return response(res, 201, "Announcement sent", { conversation, message, recipientCount: users.length });
});

exports.convertConversationToBooking = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, ...conversationAccess(req) });
  if (!conversation) throw new AppError("Conversation not found", 404);
  const patientId = req.user.role === "patient" ? req.user._id : req.body.patientId;
  if (!patientId) throw new AppError("Patient ID required", 422);
  const appointment = await bookAppointment({
    slotId: req.body.slotId,
    patientId,
    bookedBy: req.user._id,
    clinicId: req.clinicId,
    serviceId: req.body.serviceId,
    consultationType: req.body.consultationType,
    reason: req.body.reason,
    bookingSource: ["clinic_admin", "receptionist"].includes(req.user.role) ? (req.body.bookingSource || "reception") : "online",
  });
  conversation.convertedAppointmentId = appointment._id;
  await conversation.save();
  return response(res, 201, "Conversation converted to appointment", { conversationId: conversation._id, appointment });
});

exports.unreadCounts = asyncHandler(async (req, res) => {
  const [messages, notifications] = await Promise.all([
    Message.countDocuments({ conversationId: { $in: await Conversation.distinct("_id", { participants: req.user._id }) }, senderId: { $ne: req.user._id }, readBy: { $ne: req.user._id } }),
    Notification.countDocuments({ userId: req.user._id, readAt: null }),
  ]);
  return response(res, 200, "Unread counts", { messages, notifications });
});

exports.listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = { userId: req.user._id };
  if (req.query.unread === "true") filter.readAt = null;
  const [items, total] = await Promise.all([
    Notification.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
  ]);
  return response(res, 200, "Notifications retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { readAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!notification) throw new AppError("Notification not found", 404);
  return response(res, 200, "Notification marked read", notification);
});

exports.markAllNotificationsRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany({ userId: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  return response(res, 200, "Notifications marked read", { modified: result.modifiedCount });
});

exports.getSettings = asyncHandler(async (req, res) => {
  const clinicId = req.user.role === "super_admin" ? req.query.clinicId : req.clinicId;
  const filter = clinicId ? { $or: [{ clinicId }, { clinicId: null }] } : { clinicId: null };
  const settings = await Setting.find(filter).lean();
  return response(res, 200, "Settings retrieved", settings.map((setting) => ({
    ...setting,
    value: setting.isSecret ? "********" : setting.value,
  })));
});

exports.updateSetting = asyncHandler(async (req, res) => {
  const clinicId = req.user.role === "clinic_admin" ? req.clinicId : req.body.clinicId || null;
  if (req.user.role === "clinic_admin" && req.body.isSecret) throw new AppError("Clinic admins cannot set secrets", 403);
  // System-wide catalog settings are validated and saved a whole tab at a time (PUT /settings/system/:tab).
  if (!clinicId && SYSTEM_SETTINGS.has(req.body.key)) throw new AppError("Change this on the system settings screen", 422, "USE_SYSTEM_SETTINGS");
  const filter = { key: req.body.key, clinicId };
  const before = await Setting.findOne(filter);
  const setting = await Setting.findOneAndUpdate(filter, {
    $set: { value: req.body.value, isSecret: Boolean(req.body.isSecret), updatedBy: req.user._id },
  }, { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true });
  await writeAudit(req, { action: "settings.changed", entity: "Setting", entityId: setting._id, before, after: { key: setting.key, value: setting.isSecret ? "[REDACTED]" : setting.value }, clinicId, flagged: true });
  return response(res, 200, "Setting saved", { ...setting.toObject(), value: setting.isSecret ? "********" : setting.value });
});

exports.doctorDashboard = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ userId: req.user._id });
  if (!doctor) throw new AppError("Doctor profile not found", 404);
  const paidClause = await doctorPaidVisibilityClause(doctor._id, doctor.clinicId);
  const base = { doctorId: doctor._id, ...(paidClause ? { $and: [paidClause] } : {}) };
  const [byStatus, upcoming, completed] = await Promise.all([
    Appointment.aggregate([{ $match: base }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Appointment.countDocuments({ ...base, startsAt: { $gte: new Date() }, status: { $in: ["pending", "confirmed"] } }),
    Appointment.countDocuments({ ...base, status: "completed" }),
  ]);
  return response(res, 200, "Doctor dashboard", { upcoming, completed, byStatus });
});

exports.receptionStats = asyncHandler(async (req, res) => {
  const start = req.query.date ? new Date(`${req.query.date}T00:00:00.000Z`) : new Date(new Date().setUTCHours(0, 0, 0, 0));
  const end = new Date(start.getTime() + 86400_000);
  const match = { clinicId: req.clinicId, startsAt: { $gte: start, $lt: end } };
  const [byStatus, total, arrivals] = await Promise.all([
    Appointment.aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Appointment.countDocuments(match),
    Appointment.countDocuments({ ...match, checkedInAt: { $ne: null } }),
  ]);
  return response(res, 200, "Reception daily statistics", { date: start.toISOString().slice(0, 10), total, arrivals, byStatus });
});

exports.receptionExport = asyncHandler(async (req, res) => {
  const start = req.query.date ? new Date(`${req.query.date}T00:00:00.000Z`) : new Date(new Date().setUTCHours(0, 0, 0, 0));
  const end = new Date(start.getTime() + 86400_000);
  const appointments = await Appointment.find({ clinicId: req.clinicId, startsAt: { $gte: start, $lt: end } })
    .populate("patientId", "name patientId")
    .populate({ path: "doctorId", populate: { path: "userId", select: "name" } })
    .populate("serviceId", "name")
    .lean();
  return sendCsv(res, "medilink-reception-daily.csv", appointments.map((item) => ({
    appointmentId: item._id,
    startsAt: item.startsAt,
    patient: item.patientId?.name,
    patientId: item.patientId?.patientId,
    doctor: item.doctorId?.userId?.name,
    service: item.serviceId?.name,
    status: item.status,
    arrivedAt: item.checkedInAt,
  })));
});

exports.clinicReport = asyncHandler(async (req, res) => {
  const start = req.query.startDate ? new Date(req.query.startDate) : new Date(Date.now() - 30 * 86400_000);
  const end = req.query.endDate ? new Date(req.query.endDate) : new Date();
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end || end - start > 366 * 86400_000) {
    throw new AppError("Report date range must be valid and no longer than 366 days", 422);
  }
  const clinicId = req.user.role === "super_admin" ? req.query.clinicId : req.clinicId;
  const match = { startsAt: { $gte: start, $lte: end }, ...(clinicId ? { clinicId: new mongoose.Types.ObjectId(clinicId) } : {}) };
  const clinicObjectId = clinicId ? new mongoose.Types.ObjectId(clinicId) : undefined;
  const [appointmentsOverTime, byStatus, topServices, workload, busiestDays, busiestHours, feedback, userActivity, appointmentMetrics] = await Promise.all([
    Appointment.aggregate([{ $match: match }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$startsAt" } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Appointment.aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Appointment.aggregate([{ $match: match }, { $group: { _id: "$serviceId", count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 10 }, { $lookup: { from: "services", localField: "_id", foreignField: "_id", as: "service" } }, { $unwind: { path: "$service", preserveNullAndEmptyArrays: true } }]),
    Appointment.aggregate([{ $match: match }, { $group: { _id: "$doctorId", count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $lookup: { from: "doctors", localField: "_id", foreignField: "_id", as: "doctor" } }, { $unwind: { path: "$doctor", preserveNullAndEmptyArrays: true } }]),
    Appointment.aggregate([{ $match: match }, { $group: { _id: { $dayOfWeek: "$startsAt" }, count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Appointment.aggregate([{ $match: match }, { $group: { _id: { $hour: "$startsAt" }, count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Review.aggregate([{ $match: { ...(clinicId ? { clinicId: clinicObjectId } : {}), createdAt: { $gte: start, $lte: end } } }, { $group: { _id: null, averageRating: { $avg: "$rating" }, count: { $sum: 1 } } }]),
    AuditLog.aggregate([{ $match: { ...(clinicId ? { clinicId: clinicObjectId } : {}), createdAt: { $gte: start, $lte: end } } }, { $group: { _id: "$actorRole", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Appointment.aggregate([
      { $match: match },
      { $group: {
        _id: null,
        total: { $sum: 1 },
        arrivals: { $sum: { $cond: [{ $ne: ["$checkedInAt", null] }, 1, 0] } },
        noShows: { $sum: { $cond: [{ $eq: ["$status", "no_show"] }, 1, 0] } },
        cancellations: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
        completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
      } },
      { $project: { _id: 0, total: 1, arrivals: 1, noShows: 1, cancellations: 1, completed: 1 } },
    ]),
  ]);
  const report = {
    kpis: {
      ...(appointmentMetrics[0] || { total: 0, arrivals: 0, noShows: 0, cancellations: 0, completed: 0 }),
      averageRating: feedback[0]?.averageRating || 0,
      reviewCount: feedback[0]?.count || 0,
    },
    appointmentsOverTime,
    byStatus,
    topServices,
    doctorWorkload: workload,
    busiestDays,
    busiestHours,
    feedback,
    userActivity,
  };
  if (req.query.format === "csv") {
    const records = [
      ...appointmentsOverTime.map((item) => ({ section: "appointmentsOverTime", ...item })),
      ...byStatus.map((item) => ({ section: "byStatus", ...item })),
      ...topServices.map((item) => ({ section: "topServices", name: item.service?.name, count: item.count })),
      ...workload.map((item) => ({ section: "doctorWorkload", doctorId: item._id, count: item.count })),
      ...busiestDays.map((item) => ({ section: "busiestDays", ...item })),
      ...busiestHours.map((item) => ({ section: "busiestHours", ...item })),
      ...userActivity.map((item) => ({ section: "userActivity", ...item })),
      ...Object.entries(report.kpis).map(([metric, value]) => ({ section: "kpi", metric, value })),
    ];
    return sendCsv(res, "medilink-clinic-report.csv", records);
  }
  return response(res, 200, "Clinic report", report);
});

exports.systemDashboard = asyncHandler(async (req, res) => {
  const [clinics, users, appointments, status, clinicVolume] = await Promise.all([
    Clinic.countDocuments({ isActive: true }),
    User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
    Appointment.countDocuments({ startsAt: { $gte: new Date(Date.now() - 30 * 86400_000) } }),
    Appointment.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Appointment.aggregate([{ $group: { _id: "$clinicId", count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 20 }, { $lookup: { from: "clinics", localField: "_id", foreignField: "_id", as: "clinic" } }, { $unwind: "$clinic" }]),
  ]);
  if (req.query.format === "csv") {
    return sendCsv(res, "medilink-system-report.csv", [
      ...users.map((item) => ({ section: "usersByRole", role: item._id, count: item.count })),
      ...status.map((item) => ({ section: "appointmentsByStatus", status: item._id, count: item.count })),
      ...clinicVolume.map((item) => ({ section: "clinicVolume", clinic: item.clinic.name, count: item.count })),
    ]);
  }
  return response(res, 200, "System dashboard", { clinics, users, appointmentsLast30Days: appointments, status, clinicVolume });
});

exports.deactivateClinic = asyncHandler(async (req, res) => {
  const clinic = await Clinic.findById(req.params.id);
  if (!clinic) throw new AppError("Clinic not found", 404);
  const future = await Appointment.find({ clinicId: clinic._id, startsAt: { $gt: new Date() }, status: { $in: ["pending", "confirmed", "arrived", "in_progress"] } })
    .populate("patientId", "name email mobile").lean();
  if (future.length && !["cancel", "reschedule"].includes(req.body.strategy)) {
    return response(res, 409, "Future appointments require a resolution strategy", { affectedAppointments: future });
  }
  if (req.body.strategy === "reschedule" && future.length) {
    const mappings = new Map((req.body.reschedules || []).map((item) => [String(item.appointmentId), item.slotId]));
    if (future.some((item) => !mappings.has(String(item._id)))) throw new AppError("Provide a replacement slot for every affected appointment", 422);
    for (const appointment of future) {
      const targetSlot = await TimeSlot.findById(mappings.get(String(appointment._id))).select("clinicId");
      if (!targetSlot || String(targetSlot.clinicId) === String(clinic._id)) {
        throw new AppError("Replacement slots must belong to another clinic", 422);
      }
      await rescheduleAppointment({
        appointmentId: appointment._id,
        newSlotId: mappings.get(String(appointment._id)),
        actor: req.user,
        allowDifferentDoctor: true,
      });
    }
  }
  const before = clinic.toObject();
  clinic.isActive = false;
  await clinic.save();
  await writeAudit(req, { action: "clinic.deactivated", entity: "Clinic", entityId: clinic._id, before, after: clinic, clinicId: clinic._id, flagged: true });
  if (req.body.strategy === "cancel") {
    for (const appointment of future) {
      await cancelAppointment({ appointmentId: appointment._id, actor: req.user, reason: "Clinic deactivated", clinicId: clinic._id, enforcePolicy: false });
    }
  }
  const staffIds = await ClinicStaff.distinct("userId", { clinicId: clinic._id });
  await ClinicStaff.updateMany(
    { clinicId: clinic._id, isActive: true },
    { $set: { isActive: false, disabledByClinic: true } },
  );
  await LoginSession.updateMany({ userId: { $in: staffIds }, revokedAt: null }, { $set: { revokedAt: new Date() } });
  const activeDoctors = await Doctor.find({ clinicId: clinic._id, isActive: true }).select("_id userId").lean();
  const activeDoctorIds = activeDoctors.map((doctor) => doctor._id);
  const activeDoctorUserIds = activeDoctors.map((doctor) => doctor.userId);
  await Doctor.updateMany(
    { _id: { $in: activeDoctorIds } },
    { $set: { isActive: false, disabledByClinic: true } },
  );
  await User.updateMany(
    { _id: { $in: activeDoctorUserIds }, isActive: true },
    { $set: { isActive: false, disabledByClinic: true }, $inc: { sessionVersion: 1 } },
  );
  await LoginSession.updateMany({ userId: { $in: activeDoctorUserIds }, revokedAt: null }, { $set: { revokedAt: new Date() } });
  return response(res, 200, "Clinic deactivated", { clinic, affectedAppointmentCount: future.length });
});

exports.validators = {
  appointmentId: [body("appointmentId").isMongoId()],
  consultation: [
    body("appointmentId").isMongoId(),
    body("status").optional().isIn(["draft", "submitted"]),
    body("diagnosis").optional().isString().isLength({ max: 5000 }),
    body("notes").optional().isString().isLength({ max: 10000 }),
    body("prescriptions").optional().isArray({ max: 100 }),
    body("prescriptions.*.medicine").optional().isString().isLength({ max: 200 }),
    body("prescriptions.*.dosage").optional().isString().isLength({ max: 200 }),
    body("prescriptions.*.frequency").optional().isString().isLength({ max: 200 }),
    body("prescriptions.*.duration").optional().isString().isLength({ max: 200 }),
    body("prescriptions.*.instructions").optional().isString().isLength({ max: 1000 }),
    body("followUpAt").optional({ values: "falsy" }).isISO8601().toDate(),
    body("visibleToPatient").optional().isBoolean().toBoolean(),
  ],
  review: [body("appointmentId").isMongoId(), body("rating").isInt({ min: 1, max: 5 }).toInt(), body("comment").optional().isString().isLength({ max: 2000 })],
  payment: [body("appointmentId").isMongoId(), body("amount").isFloat({ min: 0 }).toFloat(), body("method").optional().isIn(["cash", "card", "gateway"]), body("reference").optional().isString().isLength({ max: 200 })],
  gatewayCallback: [body("reference").isString().notEmpty(), body("status").isIn(["success", "failed"])],
  ticket: [body("subject").trim().isLength({ min: 3, max: 200 }), body("description").trim().isLength({ min: 3, max: 5000 }), body("clinicId").optional().isMongoId(), body("type").optional().isIn(["complaint", "inquiry", "feedback"])],
  reply: [
    body("body").trim().isLength({ min: 1, max: 10000 }),
    body("internal").optional().isBoolean(),
    body("status").optional().isIn(["open", "in_progress", "waiting", "resolved", "closed"]),
    body("assignedTo").optional().isMongoId(),
  ],
  feedback: [body("rating").isInt({ min: 1, max: 5 }).toInt(), body("comment").optional().trim()],
  conversation: [body("participantIds").isArray({ min: 1 }), body("participantIds.*").isMongoId(), body("clinicId").optional().isMongoId(), body("type").optional().isIn(["patient_staff", "admin_staff"])],
  message: [body("body").trim().isLength({ min: 1, max: 10000 })],
  convert: [
    body("slotId").isMongoId(),
    body("patientId").optional().isMongoId(),
    body("serviceId").optional().isMongoId(),
    body("consultationType").optional().isIn(["in_person", "online"]),
    body("bookingSource").optional().isIn(["reception", "phone", "walk_in"]),
    body("reason").optional().trim().isLength({ max: 1000 }),
  ],
  setting: [
    body("key").trim().isLength({ min: 1, max: 120 }),
    body("value").exists(),
    body("clinicId").optional().isMongoId(),
    body("isSecret").optional().isBoolean().toBoolean(),
  ],
  announcement: [body("subject").trim().isLength({ min: 2, max: 200 }), body("body").trim().isLength({ min: 1, max: 5000 }), body("clinicId").optional().isMongoId()],
};

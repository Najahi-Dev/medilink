const mongoose = require("mongoose");
const { randomInt, randomUUID } = require("crypto");

// ASSUMPTION: backend/models was empty in the workspace, so these schemas supply the requested model set.
const { Schema } = mongoose;
const ref = (name, required = false) => ({
  type: Schema.Types.ObjectId,
  ref: name,
  required,
});
const timestamps = { timestamps: true, strict: true };

const userSchema = new Schema(
  {
    role: {
      type: String,
      enum: ["patient", "doctor", "receptionist", "clinic_admin", "super_admin"],
      required: true,
      index: true,
    },
    clinicIds: [{ type: Schema.Types.ObjectId, ref: "Clinic" }],
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
    mobile: { type: String, trim: true }, // unique sparse index declared below
    nic: { type: String, trim: true, uppercase: true }, // unique sparse index declared below
    dateOfBirth: Date,
    patientId: { type: String, unique: true, sparse: true, index: true },
    // Patient profile (screen P3 "Complete profile"). All optional except where the handler says so.
    gender: { type: String, enum: ["female", "male", "other", "prefer_not_to_say"] },
    address: { type: String, trim: true, maxlength: 300 },
    city: { type: String, trim: true, maxlength: 100 },
    alternativeMobile: { type: String, trim: true },
    emergencyContact: {
      name: { type: String, trim: true, maxlength: 120 },
      phone: { type: String, trim: true },
    },
    preferences: {
      clinicId: { type: Schema.Types.ObjectId, ref: "Clinic" },
      language: { type: String, enum: ["english", "sinhala", "tamil"] },
      consultationType: { type: String, enum: ["in_person", "online"] },
      timeOfDay: { type: String, enum: ["morning", "afternoon", "evening", "any"] },
    },
    medicalNotes: { type: String, trim: true, maxlength: 2000 },
    // Last time the Patient ID itself was re-sent (registration "Resend ID" cooldown).
    patientIdLastSentAt: Date,
    passwordHash: { type: String, select: false },
    mustChangePassword: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    disabledByClinic: { type: Boolean, default: false },
    isProfileComplete: { type: Boolean, default: false },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: Date,
    otpHash: { type: String, select: false },
    otpExpiresAt: Date,
    otpAttempts: { type: Number, default: 0 },
    otpLastSentAt: Date,
    otpPurpose: String,
    pendingContact: String,
    pendingContactField: { type: String, enum: ["email", "mobile"] },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecret: { type: String, select: false },
    mfaPendingSecret: { type: String, select: false },
    mfaChallengeId: { type: String, select: false },
    mfaChallengeExpiresAt: { type: Date, select: false },
    backupCodeHashes: { type: [String], select: false, default: [] },
    sessionVersion: { type: Number, default: 0 },
    notificationPreferences: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: true },
      inApp: { type: Boolean, default: true },
      // Browser push to the devices this person switched it on for (Profile).
      push: { type: Boolean, default: true },
    },
    lastLoginAt: Date,
    // When the profile photo last changed (null: none). The photo itself lives in Avatar; this is
    // its cache-busting version in /auth/me.
    avatarUpdatedAt: Date,
    // Set when a super admin deletes the account: personal details are wiped (anonymised) and it
    // can never sign in again; the document stays so past visits and payments keep their owner.
    deletedAt: { type: Date, index: true },
  },
  timestamps,
);
userSchema.index({ nic: 1 }, { unique: true, sparse: true });
userSchema.index({ mobile: 1 }, { unique: true, sparse: true });
userSchema.index({ clinicIds: 1 });
userSchema.pre("save", async function generatePatientId() {
  if (this.role !== "patient" || this.patientId) return;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = String(randomInt(10_000_000, 100_000_000));
    if (!(await mongoose.model("User").exists({ patientId: candidate }))) {
      this.patientId = candidate;
      return;
    }
  }
  throw new Error("Unable to allocate a unique Patient ID");
});

const specializationSchema = new Schema(
  { name: { type: String, required: true, trim: true, unique: true }, description: String, isActive: { type: Boolean, default: true } },
  timestamps,
);
const clinicSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    address: String,
    city: { type: String, trim: true, index: true },
    phone: String,
    email: String,
    // Map pin (screen S3 "Map location").
    location: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
    },
    timezone: { type: String, default: "Asia/Colombo" },
    openingHours: { type: [Schema.Types.Mixed], default: [] },
    holidays: { type: [Date], default: [] },
    // Optional reason per closure, keyed by calendar day ("2026-12-25": "Christmas Day").
    closureNotes: { type: Map, of: String, default: {} },
    isActive: { type: Boolean, default: true, index: true },
  },
  timestamps,
);
const clinicStaffSchema = new Schema(
  {
    userId: { ...ref("User", true), index: true },
    clinicId: { ...ref("Clinic", true), index: true },
    role: { type: String, enum: ["doctor", "receptionist", "clinic_admin"], required: true },
    isActive: { type: Boolean, default: true },
    disabledByClinic: { type: Boolean, default: false },
  },
  timestamps,
);
clinicStaffSchema.index({ userId: 1, clinicId: 1 }, { unique: true });
const doctorSchema = new Schema(
  {
    userId: { ...ref("User", true), unique: true, index: true },
    clinicId: { ...ref("Clinic", true), index: true },
    specializations: [{ type: Schema.Types.ObjectId, ref: "Specialization" }],
    biography: String,
    consultationTypes: { type: [String], default: ["in_person"] },
    serviceIds: [{ type: Schema.Types.ObjectId, ref: "Service" }],
    consultationDurationMinutes: { type: Number, default: 30, min: 5 },
    // Shown on the doctor card (UI rules §4.2): credentials, experience, languages (CA-3).
    qualifications: { type: String, trim: true, maxlength: 200 },
    registrationNumber: { type: String, trim: true, maxlength: 40 },
    experienceYears: { type: Number, min: 0, max: 70 },
    languages: { type: [String], default: undefined },
    isActive: { type: Boolean, default: true, index: true },
    disabledByClinic: { type: Boolean, default: false },
  },
  timestamps,
);
const serviceSchema = new Schema(
  {
    clinicId: { ...ref("Clinic", true), index: true },
    name: { type: String, required: true, trim: true },
    description: String,
    durationMinutes: { type: Number, required: true, min: 5 },
    price: { type: Number, min: 0, default: 0 },
    // Visit types this service can be booked as (CA-2). Empty (older services) means both.
    consultationTypes: { type: [{ type: String, enum: ["in_person", "online"] }], default: undefined },
    isActive: { type: Boolean, default: true, index: true },
  },
  timestamps,
);
const doctorAvailabilitySchema = new Schema(
  {
    doctorId: { ...ref("Doctor", true), index: true },
    clinicId: { ...ref("Clinic", true), index: true },
    type: { type: String, enum: ["weekly", "leave", "block"], required: true },
    dayOfWeek: { type: Number, min: 0, max: 6 },
    startTime: String,
    endTime: String,
    startAt: Date,
    endAt: Date,
    effectiveFrom: Date,
    effectiveTo: Date,
    reason: String,
    note: String,
    isActive: { type: Boolean, default: true },
  },
  timestamps,
);
const timeSlotSchema = new Schema(
  {
    doctorId: { ...ref("Doctor", true), index: true },
    clinicId: { ...ref("Clinic", true), index: true },
    serviceId: ref("Service"),
    startsAt: { type: Date, required: true, index: true },
    endsAt: { type: Date, required: true },
    status: { type: String, enum: ["available", "held", "booked", "blocked"], default: "available", index: true },
    heldBy: ref("User"),
    holdExpiresAt: Date,
  },
  timestamps,
);
timeSlotSchema.index({ doctorId: 1, startsAt: 1 }, { unique: true });
timeSlotSchema.index({ status: 1, holdExpiresAt: 1 });
const appointmentSchema = new Schema(
  {
    patientId: { ...ref("User", true), index: true },
    doctorId: { ...ref("Doctor", true), index: true },
    clinicId: { ...ref("Clinic", true), index: true },
    serviceId: ref("Service"),
    bookingReference: { type: String, unique: true, sparse: true, default: () => randomUUID() },
    // Unguessable code in the appointment QR (<frontend>/scan/<code>), created on first use.
    scanCode: { type: String, unique: true, sparse: true },
    timeSlotId: { ...ref("TimeSlot"), unique: true, sparse: true, index: true },
    activeSlotKey: { type: Schema.Types.ObjectId }, // unique sparse index declared below
    startsAt: { type: Date, required: true, index: true },
    endsAt: Date,
    consultationType: { type: String, enum: ["in_person", "online"], default: "in_person" },
    reason: { type: String, trim: true, maxlength: 1000 },
    bookingSource: { type: String, enum: ["online", "reception", "phone", "walk_in"], default: "online" },
    status: { type: String, enum: ["pending", "confirmed", "arrived", "in_progress", "completed", "cancelled", "no_show", "rescheduled"], default: "confirmed", index: true },
    bookedBy: ref("User"),
    cancellationReason: String,
    cancellationRequestedBy: { type: String, enum: ["patient", "doctor", "clinic"] },
    rescheduleReason: { type: String, trim: true, maxlength: 1000 },
    checkedInAt: Date,
    remindersSent: { type: [String], default: [] },
    statusHistory: { type: [{ status: String, at: Date, by: ref("User"), note: String }], default: [] },
  },
  timestamps,
);
appointmentSchema.index({ activeSlotKey: 1 }, { unique: true, sparse: true });
const paymentSchema = new Schema(
  {
    appointmentId: { ...ref("Appointment", true), index: true },
    patientId: ref("User", true),
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "LKR" },
    method: { type: String, enum: ["cash", "card", "gateway"], default: "cash" },
    status: { type: String, enum: ["pending", "paid", "failed", "refunded"], default: "pending" },
    // For gateway payments: our order id sent to the gateway (PayHere `order_id`).
    reference: { type: String, index: true },
    gateway: { type: String, enum: ["payhere", "other"] },
    // PayHere's own payment id and last status_code (2 success, 0 pending, -1 cancelled, -2 failed, -3 chargeback).
    gatewayPaymentId: String,
    gatewayStatusCode: Number,
    gatewayMethod: String,
    paidAt: Date,
  },
  timestamps,
);
const consultationRecordSchema = new Schema(
  {
    appointmentId: { ...ref("Appointment", true), unique: true },
    doctorId: { ...ref("Doctor", true), index: true },
    patientId: { ...ref("User", true), index: true },
    diagnosis: String,
    notes: String,
    prescriptions: [{ medicine: String, dosage: String, frequency: String, duration: String, instructions: String }],
    followUpAt: Date,
    status: { type: String, enum: ["draft", "submitted"], default: "draft" },
    visibleToPatient: { type: Boolean, default: false },
    submittedAt: Date,
  },
  timestamps,
);
const reviewSchema = new Schema(
  {
    appointmentId: { ...ref("Appointment", true), unique: true },
    patientId: { ...ref("User", true), index: true },
    doctorId: ref("Doctor", true),
    clinicId: ref("Clinic", true),
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, maxlength: 2000 },
    isVisible: { type: Boolean, default: true },
  },
  timestamps,
);
const supportTicketSchema = new Schema(
  {
    createdBy: { ...ref("User", true), index: true },
    clinicId: ref("Clinic"),
    subject: { type: String, required: true },
    description: { type: String, required: true },
    status: { type: String, enum: ["open", "in_progress", "waiting", "resolved", "closed"], default: "open", index: true },
    assignedTo: ref("User"),
    messages: [{ authorId: ref("User"), body: String, internal: { type: Boolean, default: false }, createdAt: { type: Date, default: Date.now } }],
    feedback: { rating: Number, comment: String },
    // CA-10 (C11): what kind of request, how urgent, a short reference to quote, when it was resolved.
    type: { type: String, enum: ["complaint", "inquiry", "feedback"], default: "inquiry", index: true },
    priority: { type: String, enum: ["low", "normal", "high", "urgent"], default: "normal", index: true },
    reference: { type: String, unique: true, sparse: true },
    resolvedAt: Date,
  },
  timestamps,
);
// "T-4F7K2Q": short enough to read out on the phone; no 0/O or 1/I to confuse.
supportTicketSchema.pre("validate", function setReference() {
  if (this.reference) return;
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  this.reference = `T-${Array.from({ length: 6 }, () => letters[require("crypto").randomInt(letters.length)]).join("")}`;
});
const conversationSchema = new Schema(
  {
    participants: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], required: true },
    clinicId: ref("Clinic"),
    subject: String,
    type: { type: String, enum: ["patient_staff", "admin_staff", "announcement"], default: "patient_staff" },
    status: { type: String, enum: ["open", "closed"], default: "open" },
    lastMessageAt: Date,
    convertedAppointmentId: ref("Appointment"),
  },
  timestamps,
);
const messageSchema = new Schema(
  {
    conversationId: { ...ref("Conversation", true), index: true },
    senderId: { ...ref("User", true), index: true },
    body: { type: String, required: true, maxlength: 10000 },
    readBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
    isAnnouncement: { type: Boolean, default: false },
  },
  timestamps,
);
const notificationSchema = new Schema(
  {
    userId: { ...ref("User", true), index: true },
    type: { type: String, required: true, index: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    data: Schema.Types.Mixed,
    channels: [{ type: String, enum: ["in_app", "email", "sms", "push"] }],
    readAt: Date,
    sentAt: Date,
  },
  timestamps,
);
const auditLogSchema = new Schema(
  {
    actorId: ref("User"),
    actorRole: String,
    clinicId: ref("Clinic"),
    action: { type: String, required: true, index: true },
    entity: { type: String, required: true },
    entityId: String,
    ip: String,
    userAgent: String,
    before: Schema.Types.Mixed,
    after: Schema.Types.Mixed,
    flagged: { type: Boolean, default: false, index: true },
    createdAt: { type: Date, default: Date.now, immutable: true, index: true },
  },
  { strict: true, versionKey: false },
);
auditLogSchema.pre("save", function preventAuditMutation() {
  if (!this.isNew) throw new Error("Audit logs are immutable");
});
const settingSchema = new Schema(
  {
    key: { type: String, required: true },
    value: Schema.Types.Mixed,
    clinicId: ref("Clinic"),
    isSecret: { type: Boolean, default: false },
    updatedBy: ref("User"),
  },
  timestamps,
);
settingSchema.index({ key: 1, clinicId: 1 }, { unique: true });
const loginSessionSchema = new Schema(
  {
    userId: { ...ref("User", true), index: true },
    // Session id (the `sid` claim in access and refresh tokens).
    tokenId: { type: String, required: true, unique: true },
    // jti of the only refresh token currently valid for this session (rotated on every refresh).
    refreshJti: { type: String, select: false },
    rememberMe: { type: Boolean, default: false },
    ip: String,
    userAgent: String,
    lastUsedAt: Date,
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    revokedAt: Date,
  },
  { timestamps: true },
);

// Permissions a super admin has switched off for a role (screen S5). Anything not listed keeps the
// default from config/permissions.js, so a new permission is on for its roles until switched off.
const rolePermissionSchema = new Schema(
  {
    role: { type: String, required: true, unique: true, enum: ["clinic_admin", "doctor", "receptionist", "patient"] },
    revoked: [{ type: String }],
    updatedBy: ref("User"),
  },
  { timestamps: true },
);

// Profile photos, one per user, kept out of User so user queries stay small. The browser crops and
// resizes to 256 px before upload, so each is a few tens of KB (max 300 KB, checked on upload).
const avatarSchema = new Schema(
  {
    userId: { ...ref("User", true), unique: true },
    data: { type: Buffer, required: true },
    contentType: { type: String, enum: ["image/jpeg", "image/png", "image/webp"], required: true },
    size: { type: Number, required: true },
  },
  { timestamps: true },
);

// Browser push subscriptions: one per browser/device a person switched notifications on for.
// The endpoint is the browser vendor's push URL; p256dh and auth are the keys to encrypt for it.
const pushSubscriptionSchema = new Schema(
  {
    userId: { ...ref("User", true), index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
    userAgent: String,
    lastSuccessAt: Date,
  },
  { timestamps: true },
);

const definitions = {
  User: userSchema,
  Specialization: specializationSchema,
  Clinic: clinicSchema,
  ClinicStaff: clinicStaffSchema,
  Doctor: doctorSchema,
  Service: serviceSchema,
  DoctorAvailability: doctorAvailabilitySchema,
  TimeSlot: timeSlotSchema,
  Appointment: appointmentSchema,
  Payment: paymentSchema,
  ConsultationRecord: consultationRecordSchema,
  Review: reviewSchema,
  SupportTicket: supportTicketSchema,
  Conversation: conversationSchema,
  Message: messageSchema,
  Notification: notificationSchema,
  AuditLog: auditLogSchema,
  Setting: settingSchema,
  LoginSession: loginSessionSchema,
  RolePermission: rolePermissionSchema,
  Avatar: avatarSchema,
  PushSubscription: pushSubscriptionSchema,
};

module.exports = Object.fromEntries(
  Object.entries(definitions).map(([name, schema]) => [
    name,
    mongoose.models[name] || mongoose.model(name, schema),
  ]),
);

const express = require("express");
const { permit } = require("../middleware/permissions");
const { param, body } = require("express-validator");
const { query } = require("express-validator");
const workflow = require("../controllers/workflowController");
const { authenticate, authorize, requirePasswordChanged } = require("../middleware/auth");
const clinicScope = require("../middleware/clinicScope");
const validate = require("../middleware/validate");
const listValidators = require("../middleware/listValidators");
const router = express.Router();
const protectedRoute = [authenticate, requirePasswordChanged];
const clinicStaff = [...protectedRoute, authorize("clinic_admin", "receptionist"), clinicScope];
const clinicAdmin = [...protectedRoute, authorize("clinic_admin"), clinicScope];
const superAdmin = [...protectedRoute, authorize("super_admin")];
const scopedClinicRoles = (req, res, next) => ["doctor", "clinic_admin", "receptionist"].includes(req.user.role)
  ? clinicScope(req, res, next)
  : next();

router.post("/consultations", [...protectedRoute, authorize("doctor")], permit("consultations.write"), workflow.validators.consultation, validate, workflow.saveConsultation);
router.get("/consultations/mine", [...protectedRoute, authorize("patient")], permit("records.read"), listValidators, validate, workflow.patientRecords);
router.post("/reviews", [...protectedRoute, authorize("patient")], workflow.validators.review, validate, workflow.createReview);
router.post("/payments", [...protectedRoute, authorize("patient", "receptionist", "clinic_admin"), scopedClinicRoles], permit("payments.record"), workflow.validators.payment, validate, workflow.recordPayment);
router.post("/payments/gateway/callback", workflow.validators.gatewayCallback, validate, workflow.gatewayCallback);
// PayHere: start checkout for the patient's own appointment, and PayHere's signed server-to-server notify.
router.post("/payments/payhere/checkout", [...protectedRoute, authorize("patient")], permit("payments.record"), body("appointmentId").isMongoId(), validate, workflow.payhereCheckout);
router.post("/payments/payhere/notify", workflow.payhereNotify);
router.post("/payments/payhere/sandbox-confirm", [...protectedRoute, authorize("patient")], permit("payments.record"), body("reference").isString().isLength({ min: 1, max: 64 }), validate, workflow.payhereConfirmSandbox);

const ticketAccess = [...protectedRoute, authorize("patient", "doctor", "receptionist", "clinic_admin", "super_admin"), scopedClinicRoles];
router.post("/support/tickets", ticketAccess, workflow.validators.ticket, validate, workflow.createTicket);
router.get("/support/tickets", [...protectedRoute, authorize("patient", "receptionist", "clinic_admin", "super_admin"), scopedClinicRoles], listValidators, validate, workflow.listTickets);
router.post("/support/tickets/:id/reply", ticketAccess, param("id").isMongoId(), workflow.validators.reply, validate, workflow.replyTicket);
router.post("/support/tickets/:id/feedback", [...protectedRoute, authorize("patient")], param("id").isMongoId(), workflow.validators.feedback, validate, workflow.ticketFeedback);
router.get("/support/feedback-summary", clinicAdmin, workflow.ticketFeedbackSummary);

router.post("/conversations", [...protectedRoute, scopedClinicRoles], workflow.validators.conversation, validate, workflow.createConversation);
router.get("/conversations", [...protectedRoute, scopedClinicRoles], listValidators, validate, workflow.listConversations);
router.get("/conversations/unread-counts", [...protectedRoute, scopedClinicRoles], workflow.unreadCounts);
router.get("/conversations/:id/messages", [...protectedRoute, scopedClinicRoles], param("id").isMongoId(), listValidators, validate, workflow.listMessages);
router.post("/conversations/:id/messages", [...protectedRoute, scopedClinicRoles], param("id").isMongoId(), workflow.validators.message, validate, workflow.sendMessage);
router.post("/conversations/:id/close", [...protectedRoute, scopedClinicRoles], param("id").isMongoId(), validate, workflow.closeConversation);
router.post("/conversations/:id/convert-to-booking", [...protectedRoute, scopedClinicRoles], param("id").isMongoId(), workflow.validators.convert, validate, workflow.convertConversationToBooking);
router.post("/conversations/announcements", [...protectedRoute, authorize("clinic_admin", "super_admin")], (req, res, next) => {
  if (req.user.role === "clinic_admin") return clinicScope(req, res, next);
  return next();
}, workflow.validators.announcement, validate, workflow.createAnnouncement);

router.get("/notifications", protectedRoute, listValidators, validate, workflow.listNotifications);
router.get("/notifications/unread-count", protectedRoute, workflow.unreadCounts);
router.patch("/notifications/read-all", protectedRoute, workflow.markAllNotificationsRead);
router.patch("/notifications/:id/read", protectedRoute, param("id").isMongoId(), validate, workflow.markNotificationRead);

const settingsController = require("../controllers/settingsController");
router.get("/settings/public", settingsController.publicSettings);
router.get("/settings/system", superAdmin, permit("system.settings"), settingsController.getSystem);
router.put("/settings/system/:tab", superAdmin, permit("system.settings"), settingsController.validators.save, validate, settingsController.saveTab);
router.get("/settings/system/sms-balance", superAdmin, permit("system.settings"), settingsController.smsBalance);
router.post("/settings/system/test-sms", superAdmin, permit("system.settings"), settingsController.validators.testSms, validate, settingsController.testSms);
router.post("/settings/system/:tab/reset", superAdmin, permit("system.settings"), settingsController.validators.tab, validate, settingsController.resetTab);
router.get("/settings", [...protectedRoute, authorize("super_admin", "clinic_admin")], query("clinicId").optional().isMongoId(), validate, (req, res, next) => {
  if (req.user.role === "clinic_admin") return clinicScope(req, res, next);
  return next();
}, workflow.getSettings);
router.put("/settings", [...protectedRoute, authorize("super_admin", "clinic_admin")], (req, res, next) => {
  if (req.user.role === "clinic_admin") return clinicScope(req, res, next);
  return next();
}, workflow.validators.setting, validate, workflow.updateSetting);

const audit = require("../controllers/auditController");
const auditQuery = [
  query("area").optional().matches(/^[a-z_]+$/),
  query("role").optional().isIn(["patient", "doctor", "receptionist", "clinic_admin", "super_admin", "anonymous"]),
  query("result").optional().isIn(["success", "failure"]),
  query("action").optional().isString().isLength({ max: 120 }),
  query("entity").optional().isString().isLength({ max: 100 }),
  query("actorId").optional().isMongoId(),
  query("clinicId").optional().isMongoId(),
  query("flagged").optional().isBoolean(),
  query("offHours").optional().isBoolean(),
  query("startDate").optional().isISO8601(),
  query("endDate").optional().isISO8601(),
];
router.get("/audit-logs", superAdmin, permit("system.reports"), listValidators, auditQuery, validate, audit.list);
router.get("/audit-logs/export", superAdmin, permit("system.reports"), auditQuery, validate, audit.exportCsv);
router.get("/reports/doctor-dashboard", [...protectedRoute, authorize("doctor")], workflow.doctorDashboard);
router.get("/reports/reception-daily", clinicStaff, permit("reports.reception"), query("date").optional().matches(/^\d{4}-\d{2}-\d{2}$/), validate, workflow.receptionStats);
router.get("/reports/reception-daily/export", clinicStaff, permit("reports.reception"), query("date").optional().matches(/^\d{4}-\d{2}-\d{2}$/), validate, workflow.receptionExport);
router.get("/reports/clinic", [...protectedRoute, authorize("clinic_admin", "super_admin")], (req, res, next) => {
  if (req.user.role === "clinic_admin") return clinicScope(req, res, next);
  return next();
}, query("startDate").optional().isISO8601(), query("endDate").optional().isISO8601(), query("clinicId").optional().isMongoId(), query("format").optional().isIn(["json", "csv"]), validate, workflow.clinicReport);
const reports = require("../controllers/reportsController");
router.get("/reports/cross-clinic", superAdmin, permit("system.reports"), reports.validators, validate, reports.crossClinic);
router.get("/reports/overview", superAdmin, permit("system.reports"), require("../controllers/overviewController").overview);
router.get("/reports/system", superAdmin, permit("system.reports"), workflow.systemDashboard);
router.get("/reports/system/export", superAdmin, permit("system.reports"), (req, res, next) => {
  req.query.format = "csv";
  next();
}, workflow.systemDashboard);
module.exports = router;

const express = require("express");
const { permit } = require("../middleware/permissions");
const { param, query, body } = require("express-validator");
const appointments = require("../controllers/appointmentController");
const { authenticate, authorize, requirePasswordChanged } = require("../middleware/auth");
const clinicScope = require("../middleware/clinicScope");
const validate = require("../middleware/validate");
const listValidators = require("../middleware/listValidators");
const router = express.Router();
const protectedRoute = [authenticate, requirePasswordChanged];
const clinicStaff = [...protectedRoute, authorize("clinic_admin", "receptionist"), clinicScope];
const scheduleAdmin = [...protectedRoute, authorize("clinic_admin"), clinicScope];
const scheduleManager = [...protectedRoute, authorize("clinic_admin", "doctor"), clinicScope];
const scheduleViewer = [...protectedRoute, authorize("clinic_admin", "receptionist", "doctor"), clinicScope];
const scopedClinicRoles = (req, res, next) => ["doctor", "clinic_admin", "receptionist"].includes(req.user.role)
  ? clinicScope(req, res, next)
  : next();
const slipAccess = [...protectedRoute, authorize("patient", "doctor", "clinic_admin", "receptionist"), scopedClinicRoles];

router.get("/search/doctors", listValidators, appointments.validators.search, validate, appointments.searchDoctors);
router.get("/search/services", listValidators, query("clinicId").optional().isMongoId(), validate, appointments.searchServices);
router.get("/doctors/:id/profile", param("id").isMongoId(), listValidators, query("date").optional().matches(/^\d{4}-\d{2}-\d{2}$/), validate, appointments.doctorProfile);
router.get("/availability", scheduleViewer, listValidators, query("doctorId").optional().isMongoId(), query("type").optional().isIn(["weekly", "leave", "block"]), query("startDate").optional().isISO8601(), query("endDate").optional().isISO8601(), validate, appointments.listAvailability);
router.get("/availability/weekly/mine", scheduleViewer, validate, appointments.myWeeklyAvailability);
router.post("/slots/hold", [...protectedRoute, authorize("patient", "receptionist"), scopedClinicRoles], appointments.validators.slot, validate, appointments.holdSlot);
router.post("/appointments", [...protectedRoute, authorize("patient", "receptionist"), scopedClinicRoles], permit("appointments.book"), appointments.validators.book, validate, appointments.book);
router.post("/appointments/:id/reschedule", [...protectedRoute, authorize("patient", "receptionist", "clinic_admin"), scopedClinicRoles], permit("appointments.reschedule"), param("id").isMongoId(), appointments.validators.reschedule, validate, appointments.reschedule);
router.post("/appointments/:id/cancel", [...protectedRoute, authorize("patient", "doctor", "receptionist", "clinic_admin"), scopedClinicRoles], permit("appointments.cancel"), param("id").isMongoId(), appointments.validators.cancel, validate, appointments.cancel);
router.post("/appointments/:id/status", [...protectedRoute, authorize("clinic_admin", "receptionist", "doctor"), scopedClinicRoles], permit("appointments.status"), param("id").isMongoId(), appointments.validators.status, validate, appointments.changeStatus);
router.get("/appointments/mine", [...protectedRoute, authorize("patient")], listValidators, validate, appointments.myAppointments);
router.get("/appointments/doctor/mine", [...protectedRoute, authorize("doctor"), clinicScope], listValidators, appointments.validators.doctorAppointments, validate, appointments.doctorAppointments);
router.get("/appointments/doctor/mine/:id", [...protectedRoute, authorize("doctor"), clinicScope], param("id").isMongoId(), validate, appointments.doctorAppointmentDetail);
router.get("/appointments/schedule", clinicStaff, listValidators, validate, appointments.clinicSchedule);
router.get("/appointments/:id/print-slip", slipAccess, param("id").isMongoId(), validate, appointments.printSlip);

router.post("/availability", scheduleManager, permit("schedules.manage"), appointments.validators.availability, validate, appointments.saveAvailability);
router.put(
  "/availability/weekly/mine",
  [...protectedRoute, authorize("doctor"), clinicScope],
  permit("schedules.manage"),
  body("rules").isArray({ max: 35 }),
  body("rules.*.dayOfWeek").isInt({ min: 0, max: 6 }).toInt(),
  body("rules.*.startTime").matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body("rules.*.endTime").matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body("strategy").optional().isIn(["keep", "cancel"]),
  validate,
  appointments.saveMyWeeklyAvailability,
);
router.post(
  "/availability/time-off/mine",
  [...protectedRoute, authorize("doctor"), clinicScope],
  permit("schedules.manage"),
  body("allDay").isBoolean().toBoolean(),
  body("startDate").matches(/^\d{4}-\d{2}-\d{2}$/),
  body("endDate").matches(/^\d{4}-\d{2}-\d{2}$/),
  body("startTime").if((_value, { req }) => req.body.allDay === false || req.body.allDay === "false").matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body("endTime").if((_value, { req }) => req.body.allDay === false || req.body.allDay === "false").matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body("reason").isString().trim().isLength({ min: 1, max: 200 }),
  body("note").optional().isString().trim().isLength({ max: 160 }),
  body("action").optional().isIn(["block_notify", "block_cancel"]),
  validate,
  appointments.blockMyTime,
);
router.delete(
  "/availability/time-off/mine/:id",
  [...protectedRoute, authorize("doctor"), clinicScope],
  param("id").isMongoId(),
  permit("schedules.manage"),
  validate,
  appointments.removeMyTimeOff,
);
router.post("/availability/block", scheduleManager, permit("schedules.manage"), appointments.validators.block, validate, appointments.blockDoctorTime);
router.post("/availability/generate-slots", scheduleAdmin, permit("schedules.manage"), appointments.validators.generate, validate, appointments.generateSlots);
router.get("/availability/:doctorId/conflicts", scheduleManager, permit("schedules.manage"), param("doctorId").isMongoId(), query("startDate").isISO8601(), query("endDate").isISO8601(), validate, appointments.availabilityConflicts);
router.post("/availability/copy-week", scheduleAdmin, permit("schedules.manage"), body("doctorId").isMongoId(), body("sourceWeek").isISO8601(), body("targetWeek").isISO8601(), validate, appointments.copyWeek);

module.exports = router;

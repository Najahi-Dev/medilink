const express = require("express");
const { permit } = require("../middleware/permissions");
const { param, body, query } = require("express-validator");
const master = require("../controllers/masterController");
const { authenticate, authorize, requirePasswordChanged } = require("../middleware/auth");
const authController = require("../controllers/authController");
const clinicScope = require("../middleware/clinicScope");
const validate = require("../middleware/validate");
const listValidators = require("../middleware/listValidators");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const AppError = require("../utils/AppError");

const router = express.Router();
const deletion = require("../controllers/deletionController");
const secured = [authenticate, requirePasswordChanged];
const clinicStaff = [authenticate, requirePasswordChanged, authorize("clinic_admin", "receptionist"), clinicScope];
const clinicAdmin = [authenticate, requirePasswordChanged, authorize("clinic_admin"), clinicScope];
const admin = [authenticate, requirePasswordChanged, authorize("super_admin")];
const clinicAdminOrSuper = [...secured, authorize("clinic_admin", "super_admin"), (req, res, next) => req.user.role === "clinic_admin" ? clinicScope(req, res, next) : next()];

router.get("/clinics", listValidators, validate, master.listClinics);
// Super-admin clinic management (S3): list with admins / counts, and impact preview before deactivating.
router.get("/clinics/summary", admin, permit("clinics.manage"),
  query("page").optional().isInt({ min: 1 }).toInt(),
  query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  query("search").optional().isString().isLength({ max: 100 }),
  query("status").optional().isIn(["active", "inactive"]),
  query("city").optional().isString().isLength({ max: 100 }),
  query("sortBy").optional().isIn(["name", "code", "city", "createdAt"]),
  query("sortOrder").optional().isIn(["asc", "desc"]),
  validate, master.clinicSummary);
router.get("/clinics/:id/impact", admin, permit("clinics.manage"), param("id").isMongoId(), validate, master.clinicImpact);
router.post("/clinics", admin, permit("clinics.manage"), master.validators.clinic, validate, master.createClinic);
router.patch("/clinics/:id", admin, permit("clinics.manage"), param("id").isMongoId(), master.validators.clinic, validate, master.updateClinic);
router.delete("/clinics/:id", admin, permit("clinics.manage"), param("id").isMongoId(), master.validators.deactivation, validate, require("../controllers/workflowController").deactivateClinic);
router.patch("/clinics/:id/active", admin, permit("clinics.manage"), param("id").isMongoId(), master.validators.active, validate, master.setClinicActive);

// The signed-in staff member's own clinic (CA-0).
const clinicController = require("../controllers/clinicController");
const clinicMember = [...secured, authorize("clinic_admin", "receptionist", "doctor"), clinicScope];
router.get("/clinic", clinicMember, clinicController.myClinic);
router.get("/clinic/today", clinicStaff, clinicController.today);
// CA-1: clinic details, opening hours and closures (C8), for the clinic admin's own clinic.
const clinicHours = require("../controllers/clinicHoursController");
router.patch("/clinic", clinicAdmin, permit("clinic.profile"), clinicHours.validators.details, validate, clinicHours.updateDetails);
router.put("/clinic/hours", clinicAdmin, permit("clinic.profile"), clinicHours.validators.hours, validate, clinicHours.updateHours);
router.post("/clinic/closures", clinicAdmin, permit("clinic.profile"), clinicHours.validators.closure, validate, clinicHours.addClosure);
// CA-2: services at the clinic admin's own clinic (C7).
const clinicServices = require("../controllers/clinicServicesController");
router.get("/clinic/services", clinicAdmin, permit("services.manage"), clinicServices.validators.list, validate, clinicServices.list);
router.post("/clinic/services", clinicAdmin, permit("services.manage"), clinicServices.validators.create, validate, clinicServices.create);
router.patch("/clinic/services/:id", clinicAdmin, permit("services.manage"), clinicServices.validators.update, validate, clinicServices.update);
router.patch("/clinic/services/:id/active", clinicAdmin, permit("services.manage"), clinicServices.validators.active, validate, clinicServices.setActive);
// CA-3 doctors and CA-4 reception staff / clinic users (C4, C5, C14 users).
const clinicStaff2 = require("../controllers/clinicStaffController");
router.get("/clinic/doctors", clinicAdmin, permit("doctors.manage"), clinicStaff2.validators.list, validate, clinicStaff2.listDoctors);
router.post("/clinic/doctors", clinicAdmin, permit("staff.create"), clinicStaff2.validators.createDoctor, validate, clinicStaff2.createDoctor);
router.get("/clinic/doctors/:id", clinicAdmin, permit("doctors.manage"), clinicStaff2.validators.doctorId, validate, clinicStaff2.doctorDetail);
router.patch("/clinic/doctors/:id", clinicAdmin, permit("doctors.manage"), clinicStaff2.validators.updateDoctor, validate, clinicStaff2.updateDoctor);
router.get("/clinic/staff", clinicAdmin, clinicStaff2.validators.list, validate, clinicStaff2.listStaff);
router.post("/clinic/reception", clinicAdmin, permit("staff.create"), clinicStaff2.validators.createReceptionist, validate, clinicStaff2.createReceptionist);
router.patch("/clinic/reception/:userId", clinicAdmin, permit("staff.manage"), clinicStaff2.validators.updateReceptionist, validate, clinicStaff2.updateReceptionist);
router.patch("/clinic/reception/:userId/active", clinicAdmin, permit("staff.manage"), clinicStaff2.validators.active, validate, clinicStaff2.setReceptionistActive);
router.post("/clinic/staff/:userId/reset-password", clinicAdmin, permit("staff.manage"), clinicStaff2.validators.userId, validate, clinicStaff2.resetPassword);
router.post("/clinic/staff/:userId/sign-out", clinicAdmin, permit("staff.manage"), clinicStaff2.validators.userId, validate, clinicStaff2.signOutEverywhere);
router.delete("/clinic/closures/:date", clinicAdmin, permit("clinic.profile"), clinicHours.validators.closureDate, validate, clinicHours.removeClosure);
// CA-5: doctor schedules (C9), in clinic time.
const clinicSchedule = require("../controllers/clinicScheduleController");
router.get("/clinic/schedules", clinicAdmin, clinicSchedule.validators.week, validate, clinicSchedule.week);
router.put("/clinic/schedules/:doctorId/weekly", clinicAdmin, permit("schedules.manage"), clinicSchedule.validators.weekly, validate, clinicSchedule.saveWeekly);
router.post("/clinic/schedules/time-off", clinicAdmin, permit("schedules.manage"), clinicSchedule.validators.timeOff, validate, clinicSchedule.addTimeOff);
router.delete("/clinic/schedules/time-off/:id", clinicAdmin, permit("schedules.manage"), clinicSchedule.validators.timeOffId, validate, clinicSchedule.removeTimeOff);
// CA-7: patients (C6). Deactivate / reactivate use PATCH /patients/:id/active.
const clinicPatients = require("../controllers/clinicPatientsController");
router.get("/clinic/patients", clinicStaff, clinicPatients.validators.list, validate, clinicPatients.list);
router.get("/clinic/patients/:id", clinicStaff, clinicPatients.validators.id, validate, clinicPatients.detail);
router.patch("/clinic/patients/:id", clinicStaff, permit("patients.manage"), clinicPatients.validators.update, validate, clinicPatients.update);
// CA-8: clinic settings (C14).
const clinicSettingsController = require("../controllers/clinicSettingsController");
router.get("/clinic/settings", clinicAdmin, clinicSettingsController.get);
router.put("/clinic/settings/:section", clinicAdmin, permit("clinic.profile"), clinicSettingsController.validators.save, validate, clinicSettingsController.save);
router.post("/clinic/settings/:section/reset", clinicAdmin, permit("clinic.profile"), clinicSettingsController.validators.section, validate, clinicSettingsController.reset);
// CA-9: dashboard charts and reports (C3, C13), this clinic only.
router.get("/clinic/overview", clinicAdmin, clinicController.overview);
const reportsController = require("../controllers/reportsController");
router.get("/clinic/reports", clinicStaff, reportsController.validators, validate, reportsController.clinicReport);
// CA-10: complaints and inquiries (C11), chat list (C12). Chat messages and announcements use /conversations/*.
const clinicSupport = require("../controllers/clinicSupportController");
router.get("/clinic/tickets", clinicStaff, clinicSupport.validators.tickets, validate, clinicSupport.listTickets);
router.get("/clinic/tickets/:id", clinicStaff, clinicSupport.validators.id, validate, clinicSupport.ticketDetail);
router.patch("/clinic/tickets/:id", clinicStaff, clinicSupport.validators.update, validate, clinicSupport.updateTicket);
router.post("/clinic/tickets/:id/messages", clinicStaff, clinicSupport.validators.reply, validate, clinicSupport.replyTicket);
router.get("/clinic/conversations", clinicStaff, clinicSupport.validators.conversations, validate, clinicSupport.listConversations);
// RC: reception desk (also available to clinic admins). Day board, booking lists, next free times,
// Patient ID recovery at the desk. The clinic routes above marked clinicStaff serve reception too.
const reception = require("../controllers/receptionController");
router.get("/clinic/board", clinicStaff, reception.validators.board, validate, reception.board);
router.get("/clinic/colleagues", clinicMember, reception.colleagues);
router.get("/clinic/booking-options", clinicStaff, reception.bookingOptions);
router.get("/clinic/slots/next", clinicStaff, reception.validators.next, validate, reception.nextSlots);
router.post("/clinic/patients/:id/verify-identity", clinicStaff, permit("patients.manage"), reception.validators.identity, validate, reception.verifyIdentity);
router.post("/clinic/patients/:id/contact/send-code", clinicStaff, permit("patients.manage"), reception.validators.sendCode, validate, reception.sendContactCode);
router.post("/clinic/patients/:id/contact/verify", clinicStaff, permit("patients.manage"), reception.validators.verifyCode, validate, reception.verifyContactCode);
router.post("/clinic/patients/:id/resend-id", clinicStaff, permit("patients.manage"), reception.validators.resend, validate, reception.resendPatientId);
// CA-6: appointments (C10). Changes use POST /appointments/:id/status, /cancel and /reschedule.
const clinicAppointments = require("../controllers/clinicAppointmentsController");
router.get("/clinic/appointments", clinicStaff, clinicAppointments.validators.list, validate, clinicAppointments.list);
router.get("/clinic/appointments/export", clinicStaff, clinicAppointments.validators.list, validate, clinicAppointments.exportCsv);
router.get("/clinic/appointments/:id", clinicStaff, clinicAppointments.validators.id, validate, clinicAppointments.detail);
router.get("/clinic/slots", clinicStaff, clinicAppointments.validators.slots, validate, clinicAppointments.openSlots);

router.get("/specializations", listValidators, validate, master.listSpecializations);
router.post("/specializations", admin, permit("specializations.manage"), master.validators.specialization, validate, master.createSpecialization);
router.patch("/specializations/:id", admin, permit("specializations.manage"), param("id").isMongoId(), master.validators.specialization, validate, master.updateSpecialization);
router.patch("/specializations/:id/active", admin, permit("specializations.manage"), param("id").isMongoId(), master.validators.active, validate, master.setSpecializationActive);

router.get("/services", listValidators, validate, master.listServices);
router.post("/services", [...secured, authorize("clinic_admin", "super_admin"), (req, res, next) => req.user.role === "clinic_admin" ? clinicScope(req, res, next) : next()], permit("services.manage"), master.validators.service, validate, master.createService);
router.patch("/services/:id", clinicAdmin, permit("services.manage"), param("id").isMongoId(), master.validators.service, validate, master.updateService);
router.patch("/services/:id/active", clinicAdmin, permit("services.manage"), param("id").isMongoId(), body("isActive").isBoolean().toBoolean(), validate, master.deactivateService);

router.get("/doctors", listValidators, validate, master.listDoctors);
router.get("/doctors/:id", authenticate, requirePasswordChanged, param("id").isMongoId(), validate, require("../controllers/appointmentController").doctorProfile);
router.post("/doctors", clinicAdmin, permit("staff.create"), master.validators.staff, master.validators.doctor, validate, master.createDoctor);
router.patch("/doctors/:id", clinicAdminOrSuper, permit("doctors.manage"), param("id").isMongoId(), master.validators.doctorUpdate, validate, master.updateDoctor);
router.delete("/doctors/:id", clinicAdminOrSuper, permit("doctors.manage"), param("id").isMongoId(), master.validators.deactivation, validate, master.deactivateDoctor);
router.patch("/doctors/:id/active", clinicAdminOrSuper, permit("doctors.manage"), param("id").isMongoId(), master.validators.active, validate, (req, res, next) => {
  if (!req.body.isActive) return next(new AppError("Use DELETE /doctors/:id to deactivate and resolve future appointments", 422));
  return master.reactivateDoctor(req, res, next);
});

router.get("/staff", clinicStaff, listValidators, validate, master.listStaff);
router.post("/staff/receptionists", clinicAdmin, permit("staff.create"), master.validators.staff, validate, master.createReceptionist);
router.post("/staff/clinic-admins", admin, permit("users.manage"), master.validators.staff, body("clinicId").isMongoId(), validate, master.createClinicAdmin);
// Clinic admin accounts (S4): list with clinic + last sign-in, and reassign to another clinic.
router.get("/clinic-admins", admin, permit("users.manage"),
  query("page").optional().isInt({ min: 1 }).toInt(),
  query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  query("search").optional().isString().isLength({ max: 100 }),
  query("status").optional().isIn(["active", "inactive"]),
  query("clinicId").optional().isMongoId(),
  query("sortBy").optional().isIn(["name", "email", "lastLoginAt", "createdAt"]),
  query("sortOrder").optional().isIn(["asc", "desc"]),
  validate, master.listClinicAdmins);
router.patch("/clinic-admins/:id/clinic", admin, permit("users.manage"), param("id").isMongoId(), body("clinicId").isMongoId(), validate, master.reassignClinicAdmin);
router.patch("/staff/:id", clinicAdmin, permit("staff.create"), param("id").isMongoId(), master.validators.staffUpdate, validate, master.updateStaff);

router.get("/patients", clinicStaff, permit("patients.manage"), listValidators, validate, master.listPatients);
router.get("/patients/search", clinicStaff, permit("patients.manage"), query("search").trim().isLength({ min: 2, max: 100 }), validate, master.searchPatients);
router.post("/patients/register", clinicStaff, permit("patients.manage"), authController.validators.patientRegister, validate, authController.patientRegister);
router.get("/patients/:id", clinicStaff, permit("patients.manage"), param("id").isMongoId(), validate, master.getPatient);
router.patch("/patients/:id", clinicStaff, permit("patients.manage"), param("id").isMongoId(), master.validators.patientUpdate, validate, master.updatePatient);
router.patch("/patients/:id/active", clinicAdmin, permit("patients.deactivate"), param("id").isMongoId(), body("isActive").isBoolean().toBoolean(), validate, master.deactivatePatient);

router.get("/users", admin, permit("users.manage"),
  query("page").optional().isInt({ min: 1 }).toInt(),
  query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  query("search").optional().isString().isLength({ max: 100 }),
  query("role").optional().isIn(["patient", "doctor", "receptionist", "clinic_admin", "super_admin"]),
  query("status").optional().isIn(["active", "inactive"]),
  query("isActive").optional().isBoolean(),
  query("clinicId").optional().isMongoId(),
  query("sortBy").optional().isIn(["name", "email", "role", "lastLoginAt", "createdAt"]),
  query("sortOrder").optional().isIn(["asc", "desc"]),
  validate, master.listUsers);
router.get("/users/:id", admin, permit("users.manage"), param("id").isMongoId(), validate, master.getUserDetail);
router.patch("/users/:id/clinic", admin, permit("users.manage"), param("id").isMongoId(), body("clinicId").isMongoId(), body("strategy").optional().isIn(["cancel"]), validate, master.changeUserClinic);
router.patch("/users/:id/role", admin, permit("users.manage"), param("id").isMongoId(), master.validators.role, validate, master.changeRole);
router.post("/users/:id/reset-password", admin, permit("users.security"), param("id").isMongoId(), validate, master.resetUserPassword);
router.post("/users/:id/logout-all", admin, permit("users.security"), param("id").isMongoId(), validate, master.forceLogout);
router.patch("/users/:id/active", admin, permit("users.manage"), param("id").isMongoId(), body("isActive").isBoolean().toBoolean(), validate, master.setUserActive);

// Editable role permissions (S5). Only super admins, and only with the users.manage permission.
const permissions = require("../controllers/permissionController");
router.get("/roles/permissions", admin, permit("users.manage"), permissions.getMatrix);
router.patch("/roles/permissions", admin, permit("users.manage"), permissions.validators.update, validate, permissions.updateMatrix);

// Super admin: permanent deletion (controllers/deletionController.js). Every DELETE needs
// { confirm: "DELETE" }; each one is audited. Audit logs themselves can't be deleted.
const del = deletion.validators;
router.get("/admin-data/users/:id/delete-impact", admin, del.id, validate, deletion.userImpact);
router.delete("/admin-data/users/:id", admin, del.id, del.confirm, validate, deletion.deleteUser);
router.get("/admin-data/clinics/:id/delete-impact", admin, del.id, validate, deletion.clinicImpact);
router.delete("/admin-data/clinics/:id", admin, del.id, del.confirm, validate, deletion.deleteClinic);
router.get("/admin-data/appointments", admin, query("q").isString().isLength({ max: 40 }), validate, deletion.findAppointment);
router.delete("/admin-data/appointments/:id", admin, del.id, del.confirm, validate, deletion.deleteAppointment);
router.delete("/admin-data/appointments/:appointmentId/record", admin, del.appointmentId, del.confirm, validate, deletion.deleteRecord);
router.get("/admin-data/tickets", admin, query("q").optional().isString().isLength({ max: 60 }), validate, deletion.listTickets);
router.delete("/admin-data/tickets/:id", admin, del.id, del.confirm, validate, deletion.deleteTicket);
router.get("/admin-data/conversations", admin, deletion.listConversations);
router.delete("/admin-data/conversations/:id", admin, del.id, del.confirm, validate, deletion.deleteConversation);
router.get("/admin-data/unused", admin, deletion.listUnused);
router.delete("/admin-data/services/:id", admin, del.id, del.confirm, validate, deletion.deleteService);
router.delete("/admin-data/specializations/:id", admin, del.id, del.confirm, validate, deletion.deleteSpecialization);

module.exports = router;

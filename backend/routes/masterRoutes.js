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
router.delete("/clinic/closures/:date", clinicAdmin, permit("clinic.profile"), clinicHours.validators.closureDate, validate, clinicHours.removeClosure);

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

module.exports = router;

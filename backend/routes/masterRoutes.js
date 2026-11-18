const express = require("express");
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
router.get("/clinics/summary", admin,
  query("page").optional().isInt({ min: 1 }).toInt(),
  query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  query("search").optional().isString().isLength({ max: 100 }),
  query("status").optional().isIn(["active", "inactive"]),
  query("city").optional().isString().isLength({ max: 100 }),
  query("sortBy").optional().isIn(["name", "code", "city", "createdAt"]),
  query("sortOrder").optional().isIn(["asc", "desc"]),
  validate, master.clinicSummary);
router.get("/clinics/:id/impact", admin, param("id").isMongoId(), validate, master.clinicImpact);
router.post("/clinics", admin, master.validators.clinic, validate, master.createClinic);
router.patch("/clinics/:id", admin, param("id").isMongoId(), master.validators.clinic, validate, master.updateClinic);
router.delete("/clinics/:id", admin, param("id").isMongoId(), master.validators.deactivation, validate, require("../controllers/workflowController").deactivateClinic);
router.patch("/clinics/:id/active", admin, param("id").isMongoId(), master.validators.active, validate, master.setClinicActive);

router.get("/specializations", listValidators, validate, master.listSpecializations);
router.post("/specializations", admin, master.validators.specialization, validate, master.createSpecialization);
router.patch("/specializations/:id", admin, param("id").isMongoId(), master.validators.specialization, validate, master.updateSpecialization);
router.patch("/specializations/:id/active", admin, param("id").isMongoId(), master.validators.active, validate, master.setSpecializationActive);

router.get("/services", listValidators, validate, master.listServices);
router.post("/services", [...secured, authorize("clinic_admin", "super_admin"), (req, res, next) => req.user.role === "clinic_admin" ? clinicScope(req, res, next) : next()], master.validators.service, validate, master.createService);
router.patch("/services/:id", clinicAdmin, param("id").isMongoId(), master.validators.service, validate, master.updateService);
router.patch("/services/:id/active", clinicAdmin, param("id").isMongoId(), body("isActive").isBoolean().toBoolean(), validate, master.deactivateService);

router.get("/doctors", listValidators, validate, master.listDoctors);
router.get("/doctors/:id", authenticate, requirePasswordChanged, param("id").isMongoId(), validate, require("../controllers/appointmentController").doctorProfile);
router.post("/doctors", clinicAdmin, master.validators.staff, master.validators.doctor, validate, master.createDoctor);
router.patch("/doctors/:id", clinicAdminOrSuper, param("id").isMongoId(), master.validators.doctorUpdate, validate, master.updateDoctor);
router.delete("/doctors/:id", clinicAdminOrSuper, param("id").isMongoId(), master.validators.deactivation, validate, master.deactivateDoctor);
router.patch("/doctors/:id/active", clinicAdminOrSuper, param("id").isMongoId(), master.validators.active, validate, (req, res, next) => {
  if (!req.body.isActive) return next(new AppError("Use DELETE /doctors/:id to deactivate and resolve future appointments", 422));
  return master.reactivateDoctor(req, res, next);
});

router.get("/staff", clinicStaff, listValidators, validate, master.listStaff);
router.post("/staff/receptionists", clinicAdmin, master.validators.staff, validate, master.createReceptionist);
router.post("/staff/clinic-admins", admin, master.validators.staff, body("clinicId").isMongoId(), validate, master.createClinicAdmin);
// Clinic admin accounts (S4): list with clinic + last sign-in, and reassign to another clinic.
router.get("/clinic-admins", admin,
  query("page").optional().isInt({ min: 1 }).toInt(),
  query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  query("search").optional().isString().isLength({ max: 100 }),
  query("status").optional().isIn(["active", "inactive"]),
  query("clinicId").optional().isMongoId(),
  query("sortBy").optional().isIn(["name", "email", "lastLoginAt", "createdAt"]),
  query("sortOrder").optional().isIn(["asc", "desc"]),
  validate, master.listClinicAdmins);
router.patch("/clinic-admins/:id/clinic", admin, param("id").isMongoId(), body("clinicId").isMongoId(), validate, master.reassignClinicAdmin);
router.patch("/staff/:id", clinicAdmin, param("id").isMongoId(), master.validators.staffUpdate, validate, master.updateStaff);

router.get("/patients", clinicStaff, listValidators, validate, master.listPatients);
router.get("/patients/search", clinicStaff, query("search").trim().isLength({ min: 2, max: 100 }), validate, master.searchPatients);
router.post("/patients/register", clinicStaff, authController.validators.patientRegister, validate, authController.patientRegister);
router.get("/patients/:id", clinicStaff, param("id").isMongoId(), validate, master.getPatient);
router.patch("/patients/:id", clinicStaff, param("id").isMongoId(), master.validators.patientUpdate, validate, master.updatePatient);
router.patch("/patients/:id/active", clinicAdmin, param("id").isMongoId(), body("isActive").isBoolean().toBoolean(), validate, master.deactivatePatient);

router.get("/users", admin, listValidators, query("role").optional().isIn(["patient", "doctor", "receptionist", "clinic_admin", "super_admin"]), validate, asyncHandler(async (req, res) => {
  const User = require("../models").User;
  const pagination = require("../utils/pagination");
  const { page, limit, skip, sort } = pagination(req.query);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.isActive === "true") filter.isActive = true;
  if (req.query.isActive === "false") filter.isActive = false;
  if (req.query.search) {
    const escaped = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = ["name", "email", "mobile"].map((key) => ({ [key]: { $regex: escaped, $options: "i" } }));
  }
  const [items, total] = await Promise.all([
    User.find(filter).select("name email mobile nic patientId role isActive isProfileComplete createdAt updatedAt").sort(sort).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  return response(res, 200, "Users retrieved", { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
router.get("/users/:id", admin, param("id").isMongoId(), validate, asyncHandler(async (req, res) => {
  const { User } = require("../models");
  const user = await User.findById(req.params.id)
    .select("name email mobile nic dateOfBirth patientId role isActive isProfileComplete mustChangePassword createdAt updatedAt");
  if (!user) throw new AppError("User not found", 404);
  return response(res, 200, "User retrieved", user);
}));
router.patch("/users/:id/role", admin, param("id").isMongoId(), master.validators.role, validate, master.changeRole);
router.post("/users/:id/reset-password", admin, param("id").isMongoId(), validate, master.resetUserPassword);
router.post("/users/:id/logout-all", admin, param("id").isMongoId(), validate, master.forceLogout);
router.patch("/users/:id/active", admin, param("id").isMongoId(), body("isActive").isBoolean().toBoolean(), validate, master.setUserActive);

module.exports = router;

const { ClinicStaff, Clinic } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

module.exports = asyncHandler(async (req, _res, next) => {
  if (req.user.role === "super_admin") return next();
  if (!["doctor", "receptionist", "clinic_admin"].includes(req.user.role)) {
    return next(new AppError("Clinic staff access required", 403));
  }
  const membership = await ClinicStaff.findOne({
    userId: req.user._id,
    role: req.user.role,
    isActive: true,
  }).select("clinicId");
  if (!membership) return next(new AppError("No active clinic assignment", 403));
  if (!(await Clinic.exists({ _id: membership.clinicId, isActive: true }))) {
    return next(new AppError("Clinic assignment is inactive", 403));
  }
  req.clinicId = membership.clinicId;
  if (req.params.clinicId && String(req.params.clinicId) !== String(req.clinicId)) {
    return next(new AppError("Forbidden clinic scope", 403));
  }
  next();
});

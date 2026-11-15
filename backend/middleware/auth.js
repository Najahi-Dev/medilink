const jwt = require("jsonwebtoken");
const { User, LoginSession } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new AppError("Authentication required", 401);
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  } catch {
    throw new AppError("Invalid or expired access token", 401);
  }
  const [user, session] = await Promise.all([
    User.findById(claims.sub).select("+passwordHash"),
    LoginSession.findOne({ userId: claims.sub, tokenId: claims.jti, revokedAt: null, expiresAt: { $gt: new Date() } }),
  ]);
  if (!user || !session || !user.isActive || user.sessionVersion !== claims.sv) {
    throw new AppError("Session is no longer valid", 401);
  }
  session.lastUsedAt = new Date();
  await session.save();
  req.user = user;
  req.auth = claims;
  next();
});

const authorize = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new AppError("Forbidden", 403));
  return next();
};

const requirePasswordChanged = (req, _res, next) => {
  if (req.user.mustChangePassword) {
    return next(new AppError("Change your temporary password before continuing", 403, "PASSWORD_CHANGE_REQUIRED"));
  }
  return next();
};

module.exports = { authenticate, authorize, requirePasswordChanged };

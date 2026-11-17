const jwt = require("jsonwebtoken");
const { User, LoginSession } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

// Only write lastUsedAt occasionally so every request isn't a database write.
const LAST_USED_WRITE_INTERVAL_MS = 60_000;

const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
  } catch (error) {
    const expired = error?.name === "TokenExpiredError";
    throw new AppError(
      expired ? "Access token expired" : "Invalid access token",
      401,
      expired ? "ACCESS_TOKEN_EXPIRED" : "INVALID_TOKEN",
    );
  }
  // MFA/setup challenge tokens are signed with the same key; only real access tokens may pass.
  if (claims.typ !== "access" || !claims.sid) throw new AppError("Invalid access token", 401, "INVALID_TOKEN");

  const [user, session] = await Promise.all([
    User.findById(claims.sub),
    LoginSession.findOne({ userId: claims.sub, tokenId: claims.sid, revokedAt: null, expiresAt: { $gt: new Date() } }),
  ]);
  if (!user || !session || !user.isActive || user.sessionVersion !== claims.sv) {
    throw new AppError("Session is no longer valid", 401, "SESSION_EXPIRED");
  }
  if (!session.lastUsedAt || Date.now() - session.lastUsedAt.getTime() > LAST_USED_WRITE_INTERVAL_MS) {
    await LoginSession.updateOne({ _id: session._id }, { $set: { lastUsedAt: new Date() } });
  }
  req.user = user;
  req.auth = claims;
  next();
});

const authorize = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new AppError("Forbidden", 403, "FORBIDDEN"));
  return next();
};

const requirePasswordChanged = (req, _res, next) => {
  if (req.user.mustChangePassword) {
    return next(new AppError("Change your temporary password before continuing", 403, "PASSWORD_CHANGE_REQUIRED"));
  }
  return next();
};

module.exports = { authenticate, authorize, requirePasswordChanged };

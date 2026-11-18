const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { LoginSession, User } = require("../models");
const AppError = require("../utils/AppError");
const { writeAudit } = require("./auditService");

// Sessions = one LoginSession document per sign-in (the "session family").
//
// • Access token (short-lived, JWT_ACCESS_SECRET): { typ: "access", sub, role, sv, sid }.
//   `authenticate` checks the session `sid` is still active on every request.
// • Refresh token (long-lived, JWT_REFRESH_SECRET): { typ: "refresh", sub, sid, jti }.
//   Each refresh rotates `jti`; presenting an older jti means the token was copied, so the whole
//   session is revoked (refresh-token reuse detection).
// • Remember me picks the longer refresh lifetime.

const ACCESS_TTL = () => process.env.JWT_ACCESS_EXPIRES_IN || "15m";
const REFRESH_TTL = (rememberMe) => (rememberMe
  ? process.env.JWT_REFRESH_REMEMBER_EXPIRES_IN || "30d"
  : process.env.JWT_REFRESH_EXPIRES_IN || "7d");

const refreshSecret = () => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_REFRESH_SECRET must be set to at least 32 characters");
  if (secret === process.env.JWT_ACCESS_SECRET) throw new Error("JWT_REFRESH_SECRET must differ from JWT_ACCESS_SECRET");
  return secret;
};

const expiryOf = (token) => new Date(jwt.decode(token).exp * 1000);

const signAccessToken = (user, sid) => jwt.sign(
  { typ: "access", sub: String(user._id), role: user.role, sv: user.sessionVersion, sid },
  process.env.JWT_ACCESS_SECRET,
  { expiresIn: ACCESS_TTL(), jwtid: crypto.randomUUID() },
);

const signRefreshToken = (user, sid, jti, rememberMe) => jwt.sign(
  { typ: "refresh", sub: String(user._id), sid },
  refreshSecret(),
  { expiresIn: REFRESH_TTL(rememberMe), jwtid: jti },
);

const tokenPair = (user, sid, refreshJti, rememberMe) => {
  const accessToken = signAccessToken(user, sid);
  const refreshToken = signRefreshToken(user, sid, refreshJti, rememberMe);
  return {
    accessToken,
    accessTokenExpiresAt: expiryOf(accessToken),
    refreshToken,
    refreshTokenExpiresAt: expiryOf(refreshToken),
  };
};

/** Start a new signed-in session and return its tokens. */
const issueSession = async (user, req, { rememberMe = false } = {}) => {
  const sid = crypto.randomUUID();
  const refreshJti = crypto.randomUUID();
  const tokens = tokenPair(user, sid, refreshJti, rememberMe);
  await LoginSession.create({
    userId: user._id,
    tokenId: sid,
    refreshJti,
    rememberMe,
    ip: req.ip,
    userAgent: req.get?.("user-agent"),
    lastUsedAt: new Date(),
    expiresAt: tokens.refreshTokenExpiresAt,
  });
  return tokens;
};

const invalid = () => new AppError("Your session has ended. Please sign in again.", 401, "SESSION_EXPIRED");

/** Exchange a refresh token for a new token pair (rotation + reuse detection). */
const rotateSession = async (refreshToken, req) => {
  let claims;
  try {
    claims = jwt.verify(refreshToken, refreshSecret());
  } catch {
    throw invalid();
  }
  if (claims.typ !== "refresh" || !claims.sid || !claims.jti) throw invalid();

  const session = await LoginSession.findOne({ tokenId: claims.sid, userId: claims.sub }).select("+refreshJti");
  if (!session || session.revokedAt || session.expiresAt <= new Date()) throw invalid();

  if (session.refreshJti !== claims.jti) {
    // An older refresh token was replayed: assume it was stolen and end the whole session.
    session.revokedAt = new Date();
    await session.save();
    await writeAudit(req, {
      action: "auth.refresh.reuse_detected",
      entity: "LoginSession",
      entityId: session._id,
      flagged: true,
    });
    throw invalid();
  }

  const user = await User.findById(claims.sub);
  if (!user || !user.isActive) {
    session.revokedAt = new Date();
    await session.save();
    throw invalid();
  }

  // Compare-and-swap so two parallel refreshes with the same token can't both succeed.
  // The session's expiry slides with each rotation (it ends after a full refresh lifetime of inactivity).
  const nextJti = crypto.randomUUID();
  const tokens = tokenPair(user, session.tokenId, nextJti, session.rememberMe);
  const swapped = await LoginSession.updateOne(
    { _id: session._id, refreshJti: claims.jti, revokedAt: null },
    {
      $set: {
        refreshJti: nextJti,
        expiresAt: tokens.refreshTokenExpiresAt,
        lastUsedAt: new Date(),
        ip: req.ip,
        userAgent: req.get?.("user-agent"),
      },
    },
  );
  if (!swapped.modifiedCount) throw invalid();

  return { tokens, user };
};

module.exports = { issueSession, rotateSession, signAccessToken, refreshSecret };

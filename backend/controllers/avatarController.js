// Profile photos (every role). The browser crops and resizes the picture to a 256 px square before
// upload and sends it as a data URL; here we only accept JPEG, PNG or WebP, check the file really
// is that type (magic bytes, not just the label) and cap the size. Only the owner can read it.
const { body } = require("express-validator");
const { Avatar, User } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const response = require("../utils/response");
const { writeAudit } = require("../services/auditService");

const MAX_BYTES = 300 * 1024;
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

/** True when the bytes start like the claimed image type. */
const looksLike = (type, buf) => {
  if (type === "image/jpeg") return buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (type === "image/png") return buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (type === "image/webp") return buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP";
  return false;
};

const versionOf = (date) => date.getTime().toString(36);

exports.upload = asyncHandler(async (req, res) => {
  const match = DATA_URL.exec(req.body.image || "");
  if (!match) throw new AppError("Choose a JPG, PNG or WebP photo.", 422, "AVATAR_TYPE");
  const [, contentType, base64] = match;
  const data = Buffer.from(base64, "base64");
  if (data.length > MAX_BYTES) throw new AppError("That photo is too large. Choose a smaller one.", 413, "AVATAR_TOO_LARGE");
  if (!looksLike(contentType, data)) throw new AppError("That file isn't a valid photo. Choose a JPG, PNG or WebP image.", 422, "AVATAR_TYPE");

  const now = new Date();
  await Avatar.updateOne({ userId: req.user._id }, { $set: { data, contentType, size: data.length } }, { upsert: true });
  await User.updateOne({ _id: req.user._id }, { $set: { avatarUpdatedAt: now } });
  await writeAudit(req, { action: "user.avatar.updated", entity: "User", entityId: req.user._id, after: { contentType, size: data.length } });
  return response(res, 200, "Profile photo updated", { avatarVersion: versionOf(now) });
});

exports.get = asyncHandler(async (req, res) => {
  const avatar = await Avatar.findOne({ userId: req.user._id }).lean();
  if (!avatar) throw new AppError("No profile photo", 404, "AVATAR_NOT_FOUND");
  res.set({
    "Content-Type": avatar.contentType,
    // Private to this browser. The URL carries ?v=<version>, so a new photo is a new URL.
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff",
  });
  return res.status(200).send(Buffer.from(avatar.data.buffer ?? avatar.data));
});

exports.remove = asyncHandler(async (req, res) => {
  const { deletedCount } = await Avatar.deleteOne({ userId: req.user._id });
  await User.updateOne({ _id: req.user._id }, { $unset: { avatarUpdatedAt: "" } });
  if (deletedCount) await writeAudit(req, { action: "user.avatar.removed", entity: "User", entityId: req.user._id });
  return response(res, 200, "Profile photo removed", { avatarVersion: null });
});

exports.validators = {
  // ~400 KB of base64 for the 300 KB cap, with room for the "data:image/...;base64," prefix.
  upload: [body("image").isString().isLength({ min: 30, max: 420_000 })],
};

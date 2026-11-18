const { validationResult } = require("express-validator");

module.exports = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: "Validation failed",
      data: { errors: errors.array().map(({ path, msg, location }) => ({ field: path, message: msg, location })) },
    });
  }
  return next();
};

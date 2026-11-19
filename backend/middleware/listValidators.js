const { query } = require("express-validator");

module.exports = [
  query("page").optional().isInt({ min: 1 }).toInt(),
  query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  query("sortBy").optional().matches(/^[a-zA-Z][\w.]*$/),
  query("sortOrder").optional().isIn(["asc", "desc"]),
  query("search").optional().isString().isLength({ min: 1, max: 100 }),
  query("isActive").optional().isBoolean(),
  query("date").optional().isISO8601(),
  query("availability").optional().isBoolean(),
  query("sortBy").optional().isIn(["createdAt", "consultationDurationMinutes", "name", "availability", "price", "durationMinutes", "startsAt"]),
];

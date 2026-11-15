const cors = require("cors");
const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const routes = require("./routes");

const app = express();

app.use(helmet());
const allowedOrigins = (process.env.FRONTEND_URL || "").split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || (!allowedOrigins.length && process.env.NODE_ENV !== "production")) {
      return callback(null, true);
    }
    return callback(new Error("Origin is not allowed by CORS"));
  },
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(":method :status :response-time ms"));

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "MediLink Backend API is running",
    data: { status: "ok" },
  });
});

app.use("/api/v1", routes);

app.use((req, res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

app.use((error, req, res, next) => {
  let statusCode = Number.isInteger(error.statusCode) && error.statusCode >= 400 ? error.statusCode : 500;
  let message = statusCode === 500 ? "Internal server error" : error.message;
  let data = null;
  if (error.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Malformed JSON request body";
  } else if (error.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body is too large";
  } else if (error.code === 11000) {
    statusCode = 409;
    message = "A record with these unique values already exists";
  } else if (error.name === "ValidationError") {
    statusCode = 422;
    message = "Validation failed";
    data = { errors: Object.values(error.errors).map(({ path, message: detail }) => ({ field: path, message: detail })) };
  } else if (error.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${error.path}`;
  }

  if (statusCode === 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    success: false,
    message,
    data,
  });
});

module.exports = app;

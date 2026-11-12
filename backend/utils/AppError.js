class AppError extends Error {
  constructor(message, statusCode = 400, code) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

module.exports = AppError;

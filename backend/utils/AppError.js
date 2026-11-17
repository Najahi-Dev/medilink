class AppError extends Error {
  /**
   * @param {string} message Human-readable message for the client.
   * @param {number} statusCode HTTP status.
   * @param {string} [code] Stable machine-readable code (e.g. SLOT_TAKEN) the frontend can branch on.
   * @param {unknown} [data] Optional payload returned with the error (e.g. affected appointments).
   */
  constructor(message, statusCode = 400, code, data) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.data = data;
  }
}

module.exports = AppError;

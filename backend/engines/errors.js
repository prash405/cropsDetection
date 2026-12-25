/** Error carrying the HTTP status that the API should return. */
class EngineError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { EngineError };

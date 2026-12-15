export class AppError extends Error {
  constructor(statusCode, message, { expose = false } = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.expose = expose;
  }
}

import { AppError } from '../utils/AppError.js';

function assertBody(body, allowedFields, message) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'A JSON object is required.');
  }
  if (Object.keys(body).some((field) => !allowedFields.includes(field))) {
    throw new AppError(400, message);
  }
}

export function validateAiChat(request, _response, next) {
  try {
    assertBody(request.body, ['message'], 'Request contains unsupported AI fields.');
    if (typeof request.body.message !== 'string') {
      throw new AppError(400, 'Message is required.');
    }

    const message = request.body.message.trim();
    if (!message || message.length > 2000) {
      throw new AppError(400, 'Message must contain 1 to 2000 characters.');
    }
    request.validatedAiMessage = message;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateAiReport(request, _response, next) {
  try {
    assertBody(request.body, ['month'], 'Request contains unsupported AI fields.');
    const month = request.body.month;
    if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw new AppError(400, 'Month must use YYYY-MM format.');
    }

    const year = Number(month.slice(0, 4));
    const currentMonth = new Date().toISOString().slice(0, 7);
    if (year < 2000 || month > currentMonth) {
      throw new AppError(400, 'Choose a valid reporting month that is not in the future.');
    }
    request.validatedAiReportMonth = month;
    return next();
  } catch (error) {
    return next(error);
  }
}

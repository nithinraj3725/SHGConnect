import { AppError } from '../utils/AppError.js';

const ALLOWED_FIELDS = new Set(['from', 'to']);

function parseDate(value, fieldName) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AppError(400, `${fieldName} must use YYYY-MM-DD format.`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError(400, `${fieldName} is invalid.`);
  }
  return date;
}

export function parseDashboardDateQuery(query) {
  if (Object.keys(query).some((field) => !ALLOWED_FIELDS.has(field))) {
    throw new AppError(400, 'Unsupported dashboard filter.');
  }

  const from = query.from === undefined ? undefined : parseDate(query.from, 'From date');
  const to = query.to === undefined ? undefined : parseDate(query.to, 'To date');
  if (from && to && from > to) {
    throw new AppError(400, 'From date must not be after to date.');
  }
  return { from, to };
}

export function validateDashboardDateQuery(request, _response, next) {
  try {
    request.validatedDashboardDates = parseDashboardDateQuery(request.query);
    return next();
  } catch (error) {
    return next(error);
  }
}

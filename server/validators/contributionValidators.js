import { AppError } from '../utils/AppError.js';

const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank Transfer'];
const IDEMPOTENCY_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CREATE_FIELDS = new Set([
  'memberId',
  'amount',
  'date',
  'paymentMethod',
  'notes',
  'remarks',
]);
const LIST_FIELDS = new Set([
  'page',
  'limit',
  'memberId',
  'paymentMethod',
  'from',
  'to',
]);

function assertObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError(400, 'A JSON object is required.');
  }
}

function rejectUnknownFields(value, allowedFields, message) {
  if (Object.keys(value).some((field) => !allowedFields.has(field))) {
    throw new AppError(400, message);
  }
}

function parseIdentifier(value, fieldName) {
  if (typeof value !== 'string') {
    throw new AppError(400, `${fieldName} is required.`);
  }

  const identifier = value.trim();
  if (!identifier || identifier.length > 64 || /[\u0000-\u001f]/.test(identifier)) {
    throw new AppError(400, `${fieldName} is invalid.`);
  }
  return identifier;
}

function parseInrToPaise(value) {
  const amount = typeof value === 'number' && Number.isFinite(value)
    ? String(value)
    : value;
  if (typeof amount !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(amount)) {
    throw new AppError(400, 'Amount must be a positive INR value with at most two decimals.');
  }

  const [rupees, fraction = ''] = amount.split('.');
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise) || paise <= 0) {
    throw new AppError(400, 'Amount must be a positive INR value.');
  }
  return paise;
}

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

function parsePaymentMethod(value, { defaultValue = 'Cash' } = {}) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string') {
    throw new AppError(400, 'Payment method is invalid.');
  }

  const method = PAYMENT_METHODS.find(
    (candidate) => candidate.toLowerCase() === value.trim().toLowerCase()
  );
  if (!method) {
    throw new AppError(400, 'Payment method must be UPI, Cash, or Bank Transfer.');
  }
  return method;
}

function parseNotes(body) {
  const hasNotes = Object.hasOwn(body, 'notes');
  const hasRemarks = Object.hasOwn(body, 'remarks');
  if (hasNotes && hasRemarks && body.notes !== body.remarks) {
    throw new AppError(400, 'Provide either notes or remarks, not conflicting values.');
  }

  if (!hasNotes && !hasRemarks) return undefined;
  const value = hasNotes ? body.notes : body.remarks;
  if (typeof value !== 'string') {
    throw new AppError(400, 'Notes must be a string.');
  }

  const notes = value.trim();
  if (notes.length > 1000) {
    throw new AppError(400, 'Notes must be 1000 characters or fewer.');
  }
  return notes || undefined;
}

function parsePositiveInteger(value, defaultValue, maximum) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new AppError(400, 'Pagination values must be positive integers.');
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new AppError(400, `Pagination value must be between 1 and ${maximum}.`);
  }
  return parsed;
}

export function parseCreateContributionInput(body) {
  assertObject(body);
  rejectUnknownFields(body, CREATE_FIELDS, 'Request contains unsupported contribution fields.');

  const notes = parseNotes(body);
  return {
    memberIdentifier: parseIdentifier(body.memberId, 'Member ID'),
    amountPaise: parseInrToPaise(body.amount),
    contributionDate: parseDate(body.date, 'Contribution date'),
    paymentMethod: parsePaymentMethod(body.paymentMethod),
    ...(notes === undefined ? {} : { notes }),
  };
}

export function parseContributionListQuery(query) {
  rejectUnknownFields(query, LIST_FIELDS, 'Unsupported contribution list filter.');

  const page = parsePositiveInteger(query.page, 1, 1000000);
  const limit = parsePositiveInteger(query.limit, 20, 100);
  const memberIdentifier =
    query.memberId === undefined
      ? undefined
      : parseIdentifier(query.memberId, 'Member ID');
  const paymentMethod =
    query.paymentMethod === undefined
      ? undefined
      : parsePaymentMethod(query.paymentMethod);
  const from = query.from === undefined ? undefined : parseDate(query.from, 'From date');
  const to = query.to === undefined ? undefined : parseDate(query.to, 'To date');

  if (from && to && from > to) {
    throw new AppError(400, 'From date must not be after to date.');
  }

  return { page, limit, memberIdentifier, paymentMethod, from, to };
}

export function parseContributionIdentifier(value) {
  return parseIdentifier(value, 'Contribution ID');
}

export function parseIdempotencyKey(value) {
  if (typeof value !== 'string' || !IDEMPOTENCY_KEY_PATTERN.test(value.trim())) {
    throw new AppError(400, 'Idempotency-Key must be a valid UUID v4.');
  }
  return value.trim().toLowerCase();
}

export function validateIdempotencyKey(request, _response, next) {
  try {
    request.idempotencyKey = parseIdempotencyKey(
      request.get('Idempotency-Key')
    );
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateCreateContribution(request, _response, next) {
  try {
    request.validatedContribution = parseCreateContributionInput(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateContributionListQuery(request, _response, next) {
  try {
    request.validatedContributionList = parseContributionListQuery(request.query);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateContributionIdentifier(request, _response, next) {
  try {
    request.validatedContributionIdentifier =
      parseContributionIdentifier(request.params.id);
    return next();
  } catch (error) {
    return next(error);
  }
}

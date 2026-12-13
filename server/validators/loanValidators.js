import { AppError } from '../utils/AppError.js';

const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank Transfer'];
const EMI_FREQUENCIES = ['Weekly', 'Monthly'];
const IDEMPOTENCY_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CREATE_FIELDS = new Set([
  'memberId',
  'amount',
  'issueDate',
  'dueDate',
  'interestRate',
  'durationMonths',
  'emiFrequency',
  'purpose',
  'paymentMethod',
  'notes',
]);
const LIST_FIELDS = new Set([
  'page',
  'limit',
  'memberId',
  'status',
  'from',
  'to',
]);
const MEMBER_LIST_FIELDS = new Set(['page', 'limit']);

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

function addMonths(date, months) {
  const targetMonth = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1)
  );
  const lastDay = new Date(
    Date.UTC(targetMonth.getUTCFullYear(), targetMonth.getUTCMonth() + 1, 0)
  ).getUTCDate();
  return new Date(
    Date.UTC(
      targetMonth.getUTCFullYear(),
      targetMonth.getUTCMonth(),
      Math.min(date.getUTCDate(), lastDay)
    )
  );
}

function parseAmountToPaise(value) {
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

function parseInterestRate(value) {
  if (value === undefined) return 0;
  if (value === '') return 0;
  if (
    (typeof value !== 'number' && typeof value !== 'string') ||
    (typeof value === 'string' && !/^\d+(?:\.\d{1,2})?$/.test(value.trim()))
  ) {
    throw new AppError(400, 'Interest rate must be a number from 0 to 100.');
  }
  const rate = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    throw new AppError(400, 'Interest rate must be a number from 0 to 100.');
  }
  return rate;
}

function parseDurationMonths(value) {
  if (
    (typeof value !== 'number' && typeof value !== 'string') ||
    (typeof value === 'string' && !/^\d+$/.test(value.trim()))
  ) {
    throw new AppError(400, 'Duration must be a whole number from 1 to 120 months.');
  }
  const duration = typeof value === 'number' ? value : Number(value);
  if (!Number.isSafeInteger(duration) || duration < 1 || duration > 120) {
    throw new AppError(400, 'Duration must be a whole number from 1 to 120 months.');
  }
  return duration;
}

function parseEnum(value, allowed, defaultValue, fieldName) {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'string') {
    throw new AppError(400, `${fieldName} is invalid.`);
  }
  const match = allowed.find(
    (candidate) => candidate.toLowerCase() === value.trim().toLowerCase()
  );
  if (!match) {
    throw new AppError(400, `${fieldName} is invalid.`);
  }
  return match;
}

function parsePurpose(value) {
  if (typeof value !== 'string') {
    throw new AppError(400, 'Purpose is required.');
  }
  const purpose = value.trim();
  if (!purpose || purpose.length > 500) {
    throw new AppError(400, 'Purpose must contain 1 to 500 characters.');
  }
  return purpose;
}

function parseNotes(value) {
  if (value === undefined) return undefined;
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

export function parseCreateLoanInput(body) {
  assertObject(body);
  rejectUnknownFields(body, CREATE_FIELDS, 'Request contains unsupported loan fields.');

  const issueDate = parseDate(body.issueDate, 'Issue date');
  const durationMonths = parseDurationMonths(body.durationMonths);
  const dueDate = body.dueDate === undefined
    ? addMonths(issueDate, durationMonths)
    : parseDate(body.dueDate, 'Due date');
  if (dueDate <= issueDate) {
    throw new AppError(400, 'Due date must be after the issue date.');
  }
  const notes = parseNotes(body.notes);

  return {
    memberIdentifier: parseIdentifier(body.memberId, 'Member ID'),
    principalAmountPaise: parseAmountToPaise(body.amount),
    issueDate,
    dueDate,
    interestRate: parseInterestRate(body.interestRate),
    durationMonths,
    emiFrequency: parseEnum(
      body.emiFrequency,
      EMI_FREQUENCIES,
      'Monthly',
      'EMI frequency'
    ),
    purpose: parsePurpose(body.purpose),
    paymentMethod: parseEnum(
      body.paymentMethod,
      PAYMENT_METHODS,
      'Bank Transfer',
      'Payment method'
    ),
    ...(notes === undefined ? {} : { notes }),
  };
}

export function parseLoanListQuery(query) {
  rejectUnknownFields(query, LIST_FIELDS, 'Unsupported loan list filter.');
  const page = parsePositiveInteger(query.page, 1, 1000000);
  const limit = parsePositiveInteger(query.limit, 20, 100);
  const memberIdentifier =
    query.memberId === undefined
      ? undefined
      : parseIdentifier(query.memberId, 'Member ID');
  const status =
    query.status === undefined
      ? undefined
      : parseEnum(query.status, ['active', 'closed'], undefined, 'Loan status');
  const from = query.from === undefined ? undefined : parseDate(query.from, 'From date');
  const to = query.to === undefined ? undefined : parseDate(query.to, 'To date');
  if (from && to && from > to) {
    throw new AppError(400, 'From date must not be after to date.');
  }
  return { page, limit, memberIdentifier, status, from, to };
}

export function parseMemberLoansQuery(query) {
  rejectUnknownFields(
    query,
    MEMBER_LIST_FIELDS,
    'Unsupported member loan list filter.'
  );
  return {
    page: parsePositiveInteger(query.page, 1, 1000000),
    limit: parsePositiveInteger(query.limit, 20, 100),
  };
}

export function parseLoanIdentifier(value) {
  return parseIdentifier(value, 'Loan ID');
}

export function parseLoanIdempotencyKey(value) {
  if (typeof value !== 'string' || !IDEMPOTENCY_KEY_PATTERN.test(value.trim())) {
    throw new AppError(400, 'Idempotency-Key must be a valid UUID v4.');
  }
  return value.trim().toLowerCase();
}

export function validateCreateLoan(request, _response, next) {
  try {
    request.validatedLoan = parseCreateLoanInput(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateLoanListQuery(request, _response, next) {
  try {
    request.validatedLoanList = parseLoanListQuery(request.query);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateMemberLoansQuery(request, _response, next) {
  try {
    request.validatedMemberLoansList = parseMemberLoansQuery(request.query);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateLoanIdentifier(request, _response, next) {
  try {
    request.validatedLoanIdentifier = parseLoanIdentifier(request.params.id);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateLoanIdempotencyKey(request, _response, next) {
  try {
    request.idempotencyKey = parseLoanIdempotencyKey(
      request.get('Idempotency-Key')
    );
    return next();
  } catch (error) {
    return next(error);
  }
}

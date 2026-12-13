import { AppError } from '../utils/AppError.js';

const PAYMENT_METHODS = ['UPI', 'Cash', 'Bank Transfer'];
const IDEMPOTENCY_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CREATE_FIELDS = new Set([
  'loanId',
  'amount',
  'date',
  'paymentMethod',
  'notes',
  'remarks',
]);
const LIST_FIELDS = new Set([
  'page',
  'limit',
  'loanId',
  'memberId',
  'paymentMethod',
  'from',
  'to',
]);
const LOAN_LIST_FIELDS = new Set(['page', 'limit']);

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

function parsePaymentMethod(value) {
  if (value === undefined) return 'Cash';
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

function parseEnum(value, allowed, fieldName) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new AppError(400, `${fieldName} is invalid.`);
  }
  const match = allowed.find(
    (candidate) => candidate.toLowerCase() === value.trim().toLowerCase()
  );
  if (!match) throw new AppError(400, `${fieldName} is invalid.`);
  return match;
}

export function parseCreateRepaymentInput(body) {
  assertObject(body);
  rejectUnknownFields(
    body,
    CREATE_FIELDS,
    'Request contains unsupported repayment fields.'
  );
  const notes = parseNotes(body);
  return {
    loanIdentifier: parseIdentifier(body.loanId, 'Loan ID'),
    amountPaise: parseAmountToPaise(body.amount),
    repaymentDate: parseDate(body.date, 'Repayment date'),
    paymentMethod: parsePaymentMethod(body.paymentMethod),
    ...(notes === undefined ? {} : { notes }),
  };
}

export function parseRepaymentListQuery(query) {
  rejectUnknownFields(query, LIST_FIELDS, 'Unsupported repayment list filter.');
  const page = parsePositiveInteger(query.page, 1, 1000000);
  const limit = parsePositiveInteger(query.limit, 20, 100);
  const loanIdentifier =
    query.loanId === undefined
      ? undefined
      : parseIdentifier(query.loanId, 'Loan ID');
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
  return { page, limit, loanIdentifier, memberIdentifier, paymentMethod, from, to };
}

export function parseLoanRepaymentsQuery(query) {
  rejectUnknownFields(query, LOAN_LIST_FIELDS, 'Unsupported loan repayment filter.');
  return {
    page: parsePositiveInteger(query.page, 1, 1000000),
    limit: parsePositiveInteger(query.limit, 20, 100),
  };
}

export function parseRepaymentIdentifier(value) {
  return parseIdentifier(value, 'Repayment ID');
}

export function parseRepaymentIdempotencyKey(value) {
  if (typeof value !== 'string' || !IDEMPOTENCY_KEY_PATTERN.test(value.trim())) {
    throw new AppError(400, 'Idempotency-Key must be a valid UUID v4.');
  }
  return value.trim().toLowerCase();
}

export function validateCreateRepayment(request, _response, next) {
  try {
    request.validatedRepayment = parseCreateRepaymentInput(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateRepaymentListQuery(request, _response, next) {
  try {
    request.validatedRepaymentList = parseRepaymentListQuery(request.query);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateLoanRepaymentsQuery(request, _response, next) {
  try {
    request.validatedLoanRepaymentsList = parseLoanRepaymentsQuery(request.query);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateRepaymentIdentifier(request, _response, next) {
  try {
    request.validatedRepaymentIdentifier =
      parseRepaymentIdentifier(request.params.id);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateRepaymentIdempotencyKey(request, _response, next) {
  try {
    request.idempotencyKey = parseRepaymentIdempotencyKey(
      request.get('Idempotency-Key')
    );
    return next();
  } catch (error) {
    return next(error);
  }
}

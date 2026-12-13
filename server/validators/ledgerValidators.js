import { AppError } from '../utils/AppError.js';

const TRANSACTION_TYPES = ['contribution', 'loan', 'repayment', 'correction'];
const ALLOWED_FIELDS = new Set([
  'page',
  'limit',
  'memberId',
  'type',
  'from',
  'to',
  'search',
  'sort',
]);

function rejectUnknownFields(query) {
  if (Object.keys(query).some((field) => !ALLOWED_FIELDS.has(field))) {
    throw new AppError(400, 'Unsupported ledger filter.');
  }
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

function parseIdentifier(value) {
  if (typeof value !== 'string') {
    throw new AppError(400, 'Member ID is invalid.');
  }
  const identifier = value.trim();
  if (!identifier || identifier.length > 64 || /[\u0000-\u001f]/.test(identifier)) {
    throw new AppError(400, 'Member ID is invalid.');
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

function parseType(value) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new AppError(400, 'Ledger transaction type is invalid.');
  }
  const type = value.trim().toLowerCase();
  if (!TRANSACTION_TYPES.includes(type)) {
    throw new AppError(400, 'Ledger type must be contribution, loan, repayment, or correction.');
  }
  return type;
}

function parseSearch(value) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new AppError(400, 'Member search must be a string.');
  }
  const search = value.trim();
  if (search.length > 120) {
    throw new AppError(400, 'Member search must be 120 characters or fewer.');
  }
  return search || undefined;
}

function parseSort(value) {
  if (value === undefined) return 'desc';
  if (typeof value !== 'string') {
    throw new AppError(400, 'Ledger sort must be asc or desc.');
  }
  const sort = value.trim().toLowerCase();
  if (sort !== 'asc' && sort !== 'desc') {
    throw new AppError(400, 'Ledger sort must be asc or desc.');
  }
  return sort;
}

export function parseLedgerListQuery(query) {
  rejectUnknownFields(query);
  const from = query.from === undefined ? undefined : parseDate(query.from, 'From date');
  const to = query.to === undefined ? undefined : parseDate(query.to, 'To date');
  if (from && to && from > to) {
    throw new AppError(400, 'From date must not be after to date.');
  }

  return {
    page: parsePositiveInteger(query.page, 1, 1000000),
    limit: parsePositiveInteger(query.limit, 20, 100),
    memberIdentifier:
      query.memberId === undefined ? undefined : parseIdentifier(query.memberId),
    type: parseType(query.type),
    from,
    to,
    search: parseSearch(query.search),
    sort: parseSort(query.sort),
  };
}

export function validateLedgerListQuery(request, _response, next) {
  try {
    request.validatedLedgerList = parseLedgerListQuery(request.query);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateMemberLedgerQuery(request, _response, next) {
  try {
    if (Object.keys(request.query).length > 0) {
      throw new AppError(400, 'The member ledger does not accept query filters.');
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

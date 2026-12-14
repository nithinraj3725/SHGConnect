import { normalizePhone } from '../utils/phone.js';
import { AppError } from '../utils/AppError.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MEMBER_FIELDS = new Set([
  'fullName',
  'name',
  'phone',
  'email',
  'address',
  'joiningDate',
  'weeklyContributionAmount',
  'status',
  'role',
]);

function assertObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError(400, 'A JSON object is required.');
  }
}

function rejectUnknownFields(value, allowedFields) {
  if (Object.keys(value).some((field) => !allowedFields.has(field))) {
    throw new AppError(400, 'Request contains unsupported member fields.');
  }
}

function parseName(value) {
  if (typeof value !== 'string') {
    throw new AppError(400, 'Member full name is required.');
  }

  const name = value.trim();
  if (name.length < 2 || name.length > 120) {
    throw new AppError(400, 'Member name must be between 2 and 120 characters.');
  }
  return name;
}

function parsePhone(value) {
  if (typeof value !== 'string') {
    throw new AppError(400, 'A valid member phone number is required.');
  }

  const phone = value.trim();
  const digitCount = phone.replace(/\D/g, '').length;
  if (
    phone.length > 32 ||
    !/^[\d\s()+.-]+$/.test(phone) ||
    digitCount > 13 ||
    normalizePhone(phone).length !== 10
  ) {
    throw new AppError(400, 'Phone number must contain 10 to 13 digits.');
  }
  return phone;
}

function parseAddress(value) {
  if (typeof value !== 'string') {
    throw new AppError(400, 'Member address is required.');
  }

  const address = value.trim();
  if (!address || address.length > 500) {
    throw new AppError(400, 'Member address must be between 1 and 500 characters.');
  }
  return address;
}

function parseJoiningDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AppError(400, 'Joining date must use YYYY-MM-DD format.');
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError(400, 'Joining date is invalid.');
  }
  return date;
}

function parseInrToPaise(value) {
  const amount = typeof value === 'number' ? String(value) : value;
  if (typeof amount !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(amount)) {
    throw new AppError(400, 'Weekly contribution must be a positive INR amount with at most two decimals.');
  }

  const [rupees, fraction = ''] = amount.split('.');
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise) || paise <= 0) {
    throw new AppError(400, 'Weekly contribution must be a positive INR amount.');
  }
  return paise;
}

function parseEmail(value, { allowEmpty = false } = {}) {
  if (allowEmpty && (value === null || value === '')) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new AppError(400, 'Email address is invalid.');
  }

  const email = value.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new AppError(400, 'Email address is invalid.');
  }
  return email;
}

function parseStatus(value) {
  if (typeof value !== 'string') {
    throw new AppError(400, 'Membership status must be active or inactive.');
  }

  const status = value.trim().toLowerCase();
  if (!['active', 'inactive'].includes(status)) {
    throw new AppError(400, 'Membership status must be active or inactive.');
  }
  return status;
}

function parseGroupRole(value) {
  if (typeof value !== 'string') {
    throw new AppError(400, 'Member role must be a string.');
  }

  const role = value.trim();
  if (!role || role.length > 80) {
    throw new AppError(400, 'Member role must be between 1 and 80 characters.');
  }
  return role;
}

function readName(body, { required }) {
  const hasFullName = Object.hasOwn(body, 'fullName');
  const hasName = Object.hasOwn(body, 'name');
  if (hasFullName && hasName && body.fullName !== body.name) {
    throw new AppError(400, 'Provide either fullName or name, not conflicting values.');
  }
  if (!hasFullName && !hasName) {
    if (required) {
      throw new AppError(400, 'Member full name is required.');
    }
    return undefined;
  }
  return parseName(hasFullName ? body.fullName : body.name);
}

export function parseCreateMemberInput(body) {
  assertObject(body);
  rejectUnknownFields(body, MEMBER_FIELDS);

  return {
    name: readName(body, { required: true }),
    phone: parsePhone(body.phone),
    address: parseAddress(body.address),
    joiningDate: parseJoiningDate(body.joiningDate),
    weeklyContributionAmountPaise: parseInrToPaise(body.weeklyContributionAmount),
    status: body.status === undefined ? 'active' : parseStatus(body.status),
    groupRole: body.role === undefined ? 'Member' : parseGroupRole(body.role),
    ...(body.email === undefined || body.email === null || body.email === ''
      ? {}
      : { email: parseEmail(body.email) }),
  };
}

export function parseUpdateMemberInput(body) {
  assertObject(body);
  rejectUnknownFields(body, MEMBER_FIELDS);

  const set = {};
  const unset = {};
  const name = readName(body, { required: false });

  if (name !== undefined) set.name = name;
  if (Object.hasOwn(body, 'phone')) set.phone = parsePhone(body.phone);
  if (Object.hasOwn(body, 'address')) set.address = parseAddress(body.address);
  if (Object.hasOwn(body, 'joiningDate')) set.joiningDate = parseJoiningDate(body.joiningDate);
  if (Object.hasOwn(body, 'weeklyContributionAmount')) {
    set.weeklyContributionAmountPaise = parseInrToPaise(body.weeklyContributionAmount);
  }
  if (Object.hasOwn(body, 'status')) set.status = parseStatus(body.status);
  if (Object.hasOwn(body, 'role')) set.groupRole = parseGroupRole(body.role);
  if (Object.hasOwn(body, 'email')) {
    const email = parseEmail(body.email, { allowEmpty: true });
    if (email === null) {
      unset.email = 1;
    } else {
      set.email = email;
    }
  }

  if (Object.keys(set).length === 0 && Object.keys(unset).length === 0) {
    throw new AppError(400, 'At least one supported member field is required.');
  }

  return { set, unset };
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

export function parseMemberListQuery(query) {
  const allowedFields = new Set(['page', 'limit', 'status', 'search']);
  if (Object.keys(query).some((field) => !allowedFields.has(field))) {
    throw new AppError(400, 'Unsupported member list filter.');
  }

  let status;
  if (
    query.status !== undefined &&
    (typeof query.status !== 'string' || query.status.toLowerCase() !== 'all')
  ) {
    status = parseStatus(query.status);
  }

  let search = '';
  if (query.search !== undefined) {
    if (typeof query.search !== 'string') {
      throw new AppError(400, 'Member search must be a string.');
    }
    search = query.search.trim();
  }
  if (search.length > 120) {
    throw new AppError(400, 'Member search must be 120 characters or fewer.');
  }

  return {
    page: parsePositiveInteger(query.page, 1, 1000000),
    limit: parsePositiveInteger(query.limit, 20, 100),
    status,
    search,
  };
}

export function parseMemberIdentifier(value) {
  if (typeof value !== 'string') {
    throw new AppError(400, 'A member ID or member code is required.');
  }

  const identifier = value.trim();
  if (!identifier || identifier.length > 64 || /[\u0000-\u001f]/.test(identifier)) {
    throw new AppError(400, 'Member ID or member code is invalid.');
  }
  return identifier;
}

export function validateCreateMember(request, _response, next) {
  try {
    request.validatedMember = parseCreateMemberInput(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateUpdateMember(request, _response, next) {
  try {
    request.validatedMemberUpdate = parseUpdateMemberInput(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateMemberListQuery(request, _response, next) {
  try {
    request.validatedMemberList = parseMemberListQuery(request.query);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateMemberIdentifier(request, _response, next) {
  try {
    request.validatedMemberIdentifier = parseMemberIdentifier(request.params.id);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function parseMemberAccountInput(body) {
  assertObject(body);
  rejectUnknownFields(body, new Set(['email', 'phone', 'password']));

  const password = parseAccountPassword(body.password);

  let email;
  if (body.email !== undefined && body.email !== null && body.email !== '') {
    email = parseEmail(body.email);
  }

  let phone;
  if (body.phone !== undefined && body.phone !== null && body.phone !== '') {
    phone = parsePhone(body.phone);
  }

  return { email, phone, password };
}

function parseAccountPassword(value) {
  if (typeof value !== 'string') {
    throw new AppError(400, 'A secure password is required.');
  }
  if (
    Buffer.byteLength(value, 'utf8') < 12 ||
    Buffer.byteLength(value, 'utf8') > 72
  ) {
    throw new AppError(400, 'Password must be between 12 and 72 bytes.');
  }
  return value;
}

export function parseMemberAccountPasswordInput(body) {
  assertObject(body);
  rejectUnknownFields(body, new Set(['password']));
  return { password: parseAccountPassword(body.password) };
}

export function validateMemberAccount(request, _response, next) {
  try {
    request.validatedMemberAccount = parseMemberAccountInput(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function validateMemberAccountPassword(request, _response, next) {
  try {
    request.validatedMemberAccountPassword = parseMemberAccountPasswordInput(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

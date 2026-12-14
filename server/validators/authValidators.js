import { normalizePhone } from '../utils/phone.js';
import { AppError } from '../utils/AppError.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const registrationFields = new Set([
  'fullName',
  'email',
  'phone',
  'groupCode',
  'password',
  'confirmPassword',
]);

export function parseMemberRegistrationInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'A JSON object is required.');
  }
  if (Object.keys(body).some((field) => !registrationFields.has(field))) {
    throw new AppError(400, 'Registration contains unsupported fields.');
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  if (fullName.length < 2 || fullName.length > 120) {
    throw new AppError(400, 'Full name must be between 2 and 120 characters.');
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !emailPattern.test(email)) {
    throw new AppError(400, 'Enter a valid email address.');
  }

  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const phoneDigitCount = phone.replace(/\D/g, '').length;
  if (
    phone.length > 32 ||
    !/^[\d\s()+.-]+$/.test(phone) ||
    phoneDigitCount > 13 ||
    normalizePhone(phone).length !== 10
  ) {
    throw new AppError(400, 'Phone number must contain 10 to 13 digits.');
  }

  const groupCode = typeof body.groupCode === 'string'
    ? body.groupCode.trim().toUpperCase()
    : '';
  if (!/^[A-Z0-9_-]{3,64}$/.test(groupCode)) {
    throw new AppError(400, 'Enter a valid group registration code.');
  }

  const { password, confirmPassword } = body;
  if (
    typeof password !== 'string' ||
    Buffer.byteLength(password, 'utf8') < 12 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new AppError(400, 'Password must be between 12 and 72 bytes.');
  }
  if (password !== confirmPassword) {
    throw new AppError(400, 'Password confirmation does not match.');
  }

  return { name: fullName, email, phone, groupCode, password };
}

export function validateMemberRegistrationInput(request, _response, next) {
  try {
    request.validatedMemberRegistration = parseMemberRegistrationInput(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

export function parseRegistrationCodeInput(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !Object.hasOwn(body, 'registrationCode')
  ) {
    throw new AppError(400, 'Provide a registrationCode.');
  }
  const registrationCode = typeof body.registrationCode === 'string'
    ? body.registrationCode.trim().toUpperCase()
    : '';
  if (!/^[A-Z0-9_-]{3,64}$/.test(registrationCode)) {
    throw new AppError(400, 'Registration code must be 3 to 64 letters, numbers, hyphens, or underscores.');
  }
  return registrationCode;
}

export function validateRegistrationCodeInput(request, _response, next) {
  try {
    request.validatedRegistrationCode = parseRegistrationCodeInput(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

function parseEmail(value) {
  const email = value.trim();
  if (!email || email.length > 254 || !emailPattern.test(email)) {
    throw new AppError(400, 'Enter a valid email address or phone number.');
  }
  return { email: email.toLowerCase() };
}

function parsePhone(value) {
  if (!/^[\d\s()+.-]+$/.test(value)) {
    throw new AppError(400, 'Enter a valid email address or phone number.');
  }

  const digits = normalizePhone(value);
  const originalDigitCount = value.replace(/\D/g, '').length;
  if (digits.length !== 10 || originalDigitCount > 13) {
    throw new AppError(400, 'Enter a valid email address or phone number.');
  }
  return { phoneNormalized: digits };
}

export function validateLoginInput(request, _response, next) {
  const body = request.body || {};
  const { password } = body;
  const identifierFields = ['identifier', 'email', 'phone']
    .filter((field) => Object.hasOwn(body, field));

  if (identifierFields.length !== 1) {
    return next(new AppError(400, 'Provide exactly one email address or phone number.'));
  }

  const identifierField = identifierFields[0];
  const identifier = body[identifierField];
  const cleanIdentifier =
    typeof identifier === 'string' ? identifier.trim() : '';

  if (!cleanIdentifier || cleanIdentifier.length > 254) {
    return next(new AppError(400, 'Enter a valid email address or phone number.'));
  }

  let lookup;
  if (identifierField === 'email') {
    lookup = parseEmail(cleanIdentifier);
  } else if (identifierField === 'phone') {
    lookup = parsePhone(cleanIdentifier);
  } else if (emailPattern.test(cleanIdentifier)) {
    lookup = parseEmail(cleanIdentifier);
  } else {
    lookup = parsePhone(cleanIdentifier);
  }

  if (
    typeof password !== 'string' ||
    password.length === 0 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return next(new AppError(400, 'Enter a valid password.'));
  }

  request.validatedLogin = { lookup, password };
  return next();
}

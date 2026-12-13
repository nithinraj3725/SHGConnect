import { normalizePhone } from '../utils/phone.js';
import { AppError } from '../utils/AppError.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLoginInput(request, _response, next) {
  const { identifier, password } = request.body || {};
  const cleanIdentifier =
    typeof identifier === 'string' ? identifier.trim() : '';

  if (!cleanIdentifier || cleanIdentifier.length > 254) {
    return next(new AppError(400, 'Enter a valid email address or phone number.'));
  }

  let lookup;
  if (emailPattern.test(cleanIdentifier)) {
    lookup = { email: cleanIdentifier.toLowerCase() };
  } else {
    if (!/^[\d\s()+.-]+$/.test(cleanIdentifier)) {
      return next(new AppError(400, 'Enter a valid email address or phone number.'));
    }

    const digits = normalizePhone(cleanIdentifier);
    const originalDigitCount = cleanIdentifier.replace(/\D/g, '').length;
    if (digits.length !== 10 || originalDigitCount > 13) {
      return next(new AppError(400, 'Enter a valid email address or phone number.'));
    }
    lookup = { phoneNormalized: digits };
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

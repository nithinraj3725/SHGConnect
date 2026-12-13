import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const stateChangingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function csrfProtection(request, _response, next) {
  if (!stateChangingMethods.has(request.method)) {
    return next();
  }

  const origin = request.get('origin');
  if (!origin || !config.clientOrigins.includes(origin)) {
    return next(new AppError(403, 'Request origin is not allowed.'));
  }

  return next();
}

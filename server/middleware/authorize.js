import { AppError } from '../utils/AppError.js';

export function requireRole(role) {
  return function authorizeRole(request, _response, next) {
    if (!request.user) {
      return next(new AppError(401, 'Authentication required.'));
    }

    if (request.user.role !== role) {
      return next(new AppError(403, 'You do not have permission to access this resource.'));
    }

    return next();
  };
}

export const requireAdmin = requireRole('admin');
export const requireMember = requireRole('member');

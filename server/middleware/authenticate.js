import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export async function authenticate(request, _response, next) {
  const token = request.cookies?.[config.authCookieName];
  if (!token) {
    throw new AppError(401, 'Authentication required.');
  }

  let claims;
  try {
    claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'Authentication required.');
  }

  if (!claims || typeof claims !== 'object' || typeof claims.sub !== 'string') {
    throw new AppError(401, 'Authentication required.');
  }

  const user = await User.findById(claims.sub);
  if (!user || !user.isActive) {
    throw new AppError(401, 'Authentication required.');
  }

  request.user = user;
  return next();
}

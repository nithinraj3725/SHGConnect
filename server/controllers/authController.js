import { config } from '../config/env.js';
import { authenticateCredentials, toPublicUser } from '../services/authService.js';

const cookieOptions = {
  httpOnly: true,
  secure: config.environment === 'production',
  sameSite: 'lax',
  path: '/',
};

export async function login(request, response) {
  const result = await authenticateCredentials(request.validatedLogin);

  response.cookie(config.authCookieName, result.token, {
    ...cookieOptions,
    maxAge: config.jwtExpirySeconds * 1000,
  });

  response.status(200).json({
    status: 'success',
    user: result.user,
  });
}

export function logout(_request, response) {
  response.clearCookie(config.authCookieName, cookieOptions);
  response.status(200).json({
    status: 'success',
    message: 'Signed out successfully.',
  });
}

export function getCurrentUser(request, response) {
  response.status(200).json({
    status: 'success',
    user: toPublicUser(request.user),
  });
}

import { config } from '../config/env.js';
import { authenticateCredentials, toPublicUser } from '../services/authService.js';
import { registerMember as registerMemberRecord } from '../services/memberService.js';

const cookieOptions = {
  httpOnly: true,
  secure: config.environment === 'production',
  sameSite: config.environment === 'production' ? 'none' : 'lax',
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

export async function registerMember(request, response) {
  const result = await registerMemberRecord(request.validatedMemberRegistration);
  response.status(201).json({
    status: 'success',
    message: 'Your member account has been created. You can now sign in.',
    member: result.member,
    user: toPublicUser(result.user),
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

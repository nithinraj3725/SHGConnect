import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  getCurrentUser,
  login,
  logout,
  registerMember,
} from '../controllers/authController.js';
import { config } from '../config/env.js';
import { authenticate } from '../middleware/authenticate.js';
import { AppError } from '../utils/AppError.js';
import {
  validateLoginInput,
  validateMemberRegistrationInput,
} from '../validators/authValidators.js';

const router = Router();

const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(_request, response) {
    response.status(429).json({
      status: 'error',
      message: 'Too many sign-in attempts. Try again later.',
    });
  },
});

const registrationRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(_request, response) {
    response.status(429).json({
      status: 'error',
      message: 'Too many registration attempts. Try again later.',
    });
  },
});

function requireSignedOut(request, _response, next) {
  if (request.cookies?.[config.authCookieName]) {
    return next(new AppError(403, 'Sign out before creating another member account.'));
  }
  return next();
}

router.post('/login', loginRateLimit, validateLoginInput, login);
router.post(
  '/register',
  requireSignedOut,
  registrationRateLimit,
  validateMemberRegistrationInput,
  registerMember
);
router.post('/logout', logout);
router.get('/me', authenticate, getCurrentUser);

export default router;

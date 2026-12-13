import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  getCurrentUser,
  login,
  logout,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateLoginInput } from '../validators/authValidators.js';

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

router.post('/login', loginRateLimit, validateLoginInput, login);
router.post('/logout', logout);
router.get('/me', authenticate, getCurrentUser);

export default router;

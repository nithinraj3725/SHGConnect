import { Router } from 'express';
import { updateGroupRegistrationCode } from '../controllers/groupController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/authorize.js';
import { validateRegistrationCodeInput } from '../validators/authValidators.js';

const router = Router();

router.patch(
  '/registration-code',
  authenticate,
  requireAdmin,
  validateRegistrationCodeInput,
  updateGroupRegistrationCode
);

export default router;

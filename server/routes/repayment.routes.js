import { Router } from 'express';
import {
  createRepayment,
  getRepayment,
  listRepayments,
} from '../controllers/repaymentController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/authorize.js';
import {
  validateCreateRepayment,
  validateRepaymentIdempotencyKey,
  validateRepaymentIdentifier,
  validateRepaymentListQuery,
} from '../validators/repaymentValidators.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  requireAdmin,
  validateRepaymentIdempotencyKey,
  validateCreateRepayment,
  createRepayment
);
router.get('/', validateRepaymentListQuery, listRepayments);
router.get('/:id', validateRepaymentIdentifier, getRepayment);

export default router;

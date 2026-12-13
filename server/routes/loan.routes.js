import { Router } from 'express';
import {
  createLoan,
  getLoan,
  listLoans,
} from '../controllers/loanController.js';
import { listLoanRepayments } from '../controllers/repaymentController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/authorize.js';
import {
  validateCreateLoan,
  validateLoanIdempotencyKey,
  validateLoanIdentifier,
  validateLoanListQuery,
} from '../validators/loanValidators.js';
import { validateLoanRepaymentsQuery } from '../validators/repaymentValidators.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  requireAdmin,
  validateLoanIdempotencyKey,
  validateCreateLoan,
  createLoan
);
router.get('/', requireAdmin, validateLoanListQuery, listLoans);
router.get(
  '/:id/repayments',
  validateLoanIdentifier,
  validateLoanRepaymentsQuery,
  listLoanRepayments
);
router.get('/:id', requireAdmin, validateLoanIdentifier, getLoan);

export default router;

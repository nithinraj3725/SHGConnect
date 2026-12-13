import { Router } from 'express';
import {
  createLoan,
  getLoan,
  listLoans,
} from '../controllers/loanController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/authorize.js';
import {
  validateCreateLoan,
  validateLoanIdempotencyKey,
  validateLoanIdentifier,
  validateLoanListQuery,
} from '../validators/loanValidators.js';

const router = Router();

router.use(authenticate, requireAdmin);

router.post(
  '/',
  validateLoanIdempotencyKey,
  validateCreateLoan,
  createLoan
);
router.get('/', validateLoanListQuery, listLoans);
router.get('/:id', validateLoanIdentifier, getLoan);

export default router;

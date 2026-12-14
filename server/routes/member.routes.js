import { Router } from 'express';
import {
  createMember,
  createMemberAccount,
  getMember,
  getMemberLedger,
  getMemberStatement,
  listMembers,
  resetMemberAccountPassword,
  updateMember,
} from '../controllers/memberController.js';
import { listMemberLoans } from '../controllers/loanController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/authorize.js';
import {
  validateCreateMember,
  validateMemberAccount,
  validateMemberAccountPassword,
  validateMemberIdentifier,
  validateMemberListQuery,
  validateUpdateMember,
} from '../validators/memberValidators.js';
import { validateMemberLoansQuery } from '../validators/loanValidators.js';
import { validateMemberLedgerQuery } from '../validators/ledgerValidators.js';

const router = Router();

router.use(authenticate);

router.post('/', requireAdmin, validateCreateMember, createMember);
router.post(
  '/:id/account',
  requireAdmin,
  validateMemberIdentifier,
  validateMemberAccount,
  createMemberAccount
);
router.patch(
  '/:id/account/password',
  requireAdmin,
  validateMemberIdentifier,
  validateMemberAccountPassword,
  resetMemberAccountPassword
);
router.get('/', requireAdmin, validateMemberListQuery, listMembers);
router.get(
  '/:id/ledger',
  validateMemberLedgerQuery,
  validateMemberIdentifier,
  getMemberLedger
);
router.get('/:id/statement', validateMemberIdentifier, getMemberStatement);
router.get(
  '/:id/loans',
  validateMemberIdentifier,
  validateMemberLoansQuery,
  listMemberLoans
);
router.get('/:id', validateMemberIdentifier, getMember);
router.patch('/:id', requireAdmin, validateMemberIdentifier, validateUpdateMember, updateMember);

export default router;

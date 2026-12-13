import { Router } from 'express';
import {
  createMember,
  getMember,
  getMemberStatement,
  listMembers,
  updateMember,
} from '../controllers/memberController.js';
import { listMemberLoans } from '../controllers/loanController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/authorize.js';
import {
  validateCreateMember,
  validateMemberIdentifier,
  validateMemberListQuery,
  validateUpdateMember,
} from '../validators/memberValidators.js';
import { validateMemberLoansQuery } from '../validators/loanValidators.js';

const router = Router();

router.use(authenticate);

router.post('/', requireAdmin, validateCreateMember, createMember);
router.get('/', requireAdmin, validateMemberListQuery, listMembers);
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

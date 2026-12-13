import { Router } from 'express';
import {
  createMember,
  getMember,
  getMemberStatement,
  listMembers,
  updateMember,
} from '../controllers/memberController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/authorize.js';
import {
  validateCreateMember,
  validateMemberIdentifier,
  validateMemberListQuery,
  validateUpdateMember,
} from '../validators/memberValidators.js';

const router = Router();

router.use(authenticate);

router.post('/', requireAdmin, validateCreateMember, createMember);
router.get('/', requireAdmin, validateMemberListQuery, listMembers);
router.get('/:id/statement', validateMemberIdentifier, getMemberStatement);
router.get('/:id', validateMemberIdentifier, getMember);
router.patch('/:id', requireAdmin, validateMemberIdentifier, validateUpdateMember, updateMember);

export default router;

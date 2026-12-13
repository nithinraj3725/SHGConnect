import { Router } from 'express';
import {
  createContribution,
  getContribution,
  listContributions,
} from '../controllers/contributionController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/authorize.js';
import {
  validateContributionIdentifier,
  validateContributionListQuery,
  validateCreateContribution,
  validateIdempotencyKey,
} from '../validators/contributionValidators.js';

const router = Router();

router.use(authenticate, requireAdmin);

router.post(
  '/',
  validateIdempotencyKey,
  validateCreateContribution,
  createContribution
);
router.get('/', validateContributionListQuery, listContributions);
router.get('/:id', validateContributionIdentifier, getContribution);

export default router;

import { Router } from 'express';
import {
  getAdminDashboard,
  getMemberDashboard,
} from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin, requireMember } from '../middleware/authorize.js';
import { validateDashboardDateQuery } from '../validators/dashboardValidators.js';

const router = Router();

router.get(
  '/admin',
  authenticate,
  requireAdmin,
  validateDashboardDateQuery,
  getAdminDashboard
);
router.get(
  '/member',
  authenticate,
  requireMember,
  validateDashboardDateQuery,
  getMemberDashboard
);

export default router;

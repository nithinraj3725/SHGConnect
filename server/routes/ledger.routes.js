import { Router } from 'express';
import { listGroupLedger } from '../controllers/ledgerController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/authorize.js';
import { validateLedgerListQuery } from '../validators/ledgerValidators.js';

const router = Router();

router.use(authenticate, requireAdmin);
router.get('/', validateLedgerListQuery, listGroupLedger);

export default router;

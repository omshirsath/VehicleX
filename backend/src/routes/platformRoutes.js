import { Router } from 'express';
import { platformController } from '../controllers/platformController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';
import { validateBody } from '../middlewares/validate.js';
import { PERMISSIONS } from '../constants/roles.js';
import { validateCreateGarage, validateSubscriptionUpdate } from '../validators/schemas.js';

const router = Router();

router.get('/garages', platformController.listGarages);
router.post(
  '/garages',
  authenticate(),
  authorize(PERMISSIONS.PLATFORM_GARAGE_MANAGE),
  validateBody(validateCreateGarage),
  platformController.createGarage
);
router.patch(
  '/garages/:garageId/subscription',
  authenticate(),
  authorize(PERMISSIONS.PLATFORM_SUBSCRIPTION_MANAGE),
  validateBody(validateSubscriptionUpdate),
  platformController.updateSubscription
);
router.get(
  '/dashboard',
  authenticate(),
  authorize(PERMISSIONS.PLATFORM_DASHBOARD_READ),
  platformController.getDashboard
);
router.get(
  '/audit-logs',
  authenticate(),
  authorize(PERMISSIONS.PLATFORM_AUDIT_READ),
  platformController.getAuditLogs
);

export default router;

import { Router } from 'express';
import { PERMISSIONS } from '../constants/roles.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';
import { resolveTenantContext } from '../middlewares/tenantContext.js';
import { bookingController } from '../controllers/bookingController.js';
import authRoutes from './authRoutes.js';
import platformRoutes from './platformRoutes.js';
import customerRoutes from './customerRoutes.js';
import vehicleRoutes from './vehicleRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import realtimeRoutes from './realtimeRoutes.js';
import garageRoutes from './garageRoutes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/platform', platformRoutes);
router.use('/customers', customerRoutes);
router.use('/vehicles', vehicleRoutes);
router.use('/notifications', notificationRoutes);
router.use('/realtime', realtimeRoutes);

router.get(
  '/bookings/me',
  authenticate(),
  authorize(PERMISSIONS.BOOKING_READ),
  bookingController.listMineAcrossGarages
);

router.use('/garages/:garageId', authenticate(), resolveTenantContext, garageRoutes);

export default router;

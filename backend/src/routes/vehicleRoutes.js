import { Router } from 'express';
import { vehicleController } from '../controllers/vehicleController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';
import { validateBody } from '../middlewares/validate.js';
import { PERMISSIONS } from '../constants/roles.js';
import { validateCreateVehicle, validateUpdateVehicle } from '../validators/schemas.js';

const router = Router();

router.use(authenticate());
router.get('/', authorize(PERMISSIONS.VEHICLE_READ), vehicleController.listMine);
router.post(
  '/',
  authorize(PERMISSIONS.VEHICLE_WRITE),
  validateBody(validateCreateVehicle),
  vehicleController.create
);
router.patch('/:vehicleId', authorize(PERMISSIONS.VEHICLE_WRITE), validateBody(validateUpdateVehicle), vehicleController.update);
router.patch('/:vehicleId/default', authorize(PERMISSIONS.VEHICLE_WRITE), vehicleController.setDefault);
router.get('/:vehicleId/history', authorize(PERMISSIONS.VEHICLE_HISTORY_READ), vehicleController.getHistory);

export default router;

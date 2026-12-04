import { Router } from 'express';
import { customerController } from '../controllers/customerController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authorize } from '../middlewares/authorize.js';
import { PERMISSIONS } from '../constants/roles.js';

const router = Router();

router.use(authenticate());
router.get('/me', authorize(PERMISSIONS.CUSTOMER_SELF_READ), customerController.getMe);
router.patch('/me', authorize(PERMISSIONS.CUSTOMER_SELF_UPDATE), customerController.updateMe);

export default router;

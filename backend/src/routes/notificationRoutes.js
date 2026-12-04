import { Router } from 'express';
import { notificationController } from '../controllers/notificationController.js';
import { authenticate } from '../middlewares/authenticate.js';

const router = Router();

router.use(authenticate());
router.get('/', notificationController.listMine);
router.post('/read-all', notificationController.markAllRead);

export default router;

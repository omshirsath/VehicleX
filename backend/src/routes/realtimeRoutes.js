import { Router } from 'express';
import { realtimeController } from '../controllers/realtimeController.js';
import { authenticate } from '../middlewares/authenticate.js';

const router = Router();

router.get('/stream', authenticate({ allowQueryToken: true }), realtimeController.stream);

export default router;

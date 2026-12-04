import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { authenticate } from '../middlewares/authenticate.js';
import { authRateLimiter } from '../middlewares/rateLimiter.js';
import { validateBody } from '../middlewares/validate.js';
import {
  validateAcceptInvite,
  validateForgotPassword,
  validateLogin,
  validateRegister,
  validateResetPassword,
  validateVerifyOtp,
} from '../validators/schemas.js';

const router = Router();

router.post('/register', authRateLimiter, validateBody(validateRegister), authController.register);
router.post('/verify-otp', authRateLimiter, validateBody(validateVerifyOtp), authController.verifyOtp);
router.post('/resend-otp', authRateLimiter, authController.resendOtp);
router.post('/login', authRateLimiter, validateBody(validateLogin), authController.login);
router.post('/refresh', authRateLimiter, authController.refresh);
router.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(validateForgotPassword),
  authController.forgotPassword
);
router.post(
  '/reset-password',
  authRateLimiter,
  validateBody(validateResetPassword),
  authController.resetPassword
);
router.post(
  '/accept-invite',
  authRateLimiter,
  validateBody(validateAcceptInvite),
  authController.acceptInvite
);
router.post('/logout', authenticate(), authController.logout);
router.get('/me', authenticate(), authController.me);

export default router;

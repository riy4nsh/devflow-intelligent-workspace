import { Router } from 'express';
import { loginSchema, registerSchema } from '@devflow/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { createAuthRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import {
  loginController,
  logoutAllController,
  logoutController,
  meController,
  refreshController,
  registerController,
} from './authController.js';

export function createAuthRouter(): Router {
  const router = Router();
  const authRateLimiter = createAuthRateLimiter();

  router.post('/register', authRateLimiter, validateBody(registerSchema), registerController);
  router.post('/login', authRateLimiter, validateBody(loginSchema), loginController);
  router.post('/refresh', authRateLimiter, refreshController);
  router.post('/logout', logoutController);
  router.post('/logout-all', authenticate, logoutAllController);
  router.get('/me', authenticate, meController);

  return router;
}

import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { getStorageDriver } from './config/database.js';
import { requestIdMiddleware } from './middlewares/requestId.js';
import { helmetMiddleware, sanitizeInputMiddleware } from './middlewares/securityHeaders.js';
import { apiRateLimiter } from './middlewares/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import apiRoutes from './routes/index.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestIdMiddleware);
  app.use(helmetMiddleware);
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes(origin) || env.corsOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(new Error('CORS origin not allowed'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(sanitizeInputMiddleware);

  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: 'vsms-backend',
        entryMode: env.entryMode,
        storageDriver: getStorageDriver(),
        uptimeSeconds: Math.round(process.uptime()),
      },
    });
  });

  app.use('/api/v1', apiRateLimiter, apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

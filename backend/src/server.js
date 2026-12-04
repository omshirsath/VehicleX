import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { connectRedis, disconnectRedis } from './integrations/redisAdapter.js';
import { startOutboxWorker, stopOutboxWorker, runOutboxCycle } from './jobs/outboxWorker.js';
import { createApp } from './app.js';

async function bootstrap() {
  await connectDatabase({ seed: env.seedDemoData });
  await connectRedis();

  let server = null;
  if (env.entryMode === 'all' || env.entryMode === 'api' || env.entryMode === 'realtime') {
    const app = createApp();
    server = app.listen(env.port, () => {
      logger.info('VSMS HTTP server listening', {
        port: env.port,
        entryMode: env.entryMode,
        storageDriver: env.storageDriver,
      });
    });
  }

  if (env.entryMode === 'all' || env.entryMode === 'worker') {
    await runOutboxCycle().catch(() => {});
    startOutboxWorker(3000);
  }

  const shutdown = async (signal) => {
    logger.info('Shutdown signal received', { signal });
    stopOutboxWorker();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectRedis();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Fatal startup error', { error: err?.message || String(err), stack: err?.stack });
  process.exit(1);
});

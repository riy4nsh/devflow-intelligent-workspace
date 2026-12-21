import { connectDatabase, disconnectDatabase } from './config/database.js';
import { getEnv } from './config/env.js';
import { createApp } from './app.js';
import { logger } from './utils/logger.js';

async function bootstrap(): Promise<void> {
  const env = getEnv();
  await connectDatabase(env.MONGODB_URI, env.MONGODB_DB_NAME);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info('DevFlow API server started', {
      port: env.PORT,
      environment: env.NODE_ENV,
      appUrl: env.APP_URL,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info('Shutting down API server', { signal });
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start DevFlow API server', {
    error: err instanceof Error ? err.message : 'Unknown startup error',
  });
  process.exit(1);
});

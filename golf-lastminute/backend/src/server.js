const app = require('./app');
const config = require('./config');
const logger = require('./utils/logger');
const prisma = require('./config/prisma');
const { getRedisClient } = require('./config/redis');

async function startServer() {
  // Test DB connection
  try {
    await prisma.$connect();
    logger.info('Database connected');
  } catch (err) {
    logger.error('Database connection failed', { error: err.message });
    process.exit(1);
  }

  // Connect Redis (optional – graceful degradation)
  try {
    const redis = getRedisClient();
    await redis.connect();
  } catch (err) {
    logger.warn('Redis connection failed (non-fatal)', { error: err.message });
  }

  const server = app.listen(config.port, () => {
    logger.info(`🚀 Server running on port ${config.port} [${config.nodeEnv}]`);
  });

  // ── Graceful shutdown ──────────────────────────────────────────────────
  const shutdown = async (signal) => {
    logger.info(`${signal} received – shutting down gracefully`);
    server.close(async () => {
      await prisma.$disconnect();
      logger.info('Server closed');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000); // force exit after 10s
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Rejection', { reason: String(reason) });
  });
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught Exception', { error: err.message, stack: err.stack });
    process.exit(1);
  });
}

startServer();
